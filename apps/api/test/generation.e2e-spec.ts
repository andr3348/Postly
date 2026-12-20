import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from './../src/app.module.js';
import { LLM_TEXT_GENERATOR } from './../src/modules/generation/domain/ports/llm-text-generator.port.js';
import { MEDIA_GENERATOR } from './../src/modules/generation/domain/ports/media-generator.port.js';
import { MEDIA_STORAGE } from './../src/modules/generation/domain/ports/media-storage.port.js';
import { AiGenerationUnavailableError } from './../src/shared/errors.js';
import { OUT_OF_SCOPE_REFUSAL_ES } from './../src/shared/ai-prompt-guardrails.js';
import { PrismaService } from './../src/shared/prisma/prisma.service.js';
import { setupApp } from './../src/setup-app.js';
import { seedUserAndLogin } from './helpers/auth.js';

/**
 * Generación con IA. `text` es stateless (auth, versionado, validación Zod y
 * cero publicaciones); `agent` orquesta texto → media → R2 → borrador, con
 * los tres puertos reemplazados por stubs para no llamar a la red.
 */
describe('Generation (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let email: string;
  let brandId: string;
  const generate = vi.fn();
  const generateMedia = vi.fn();
  const uploadMedia = vi.fn();
  const assertStorageConfigured = vi.fn();

  const AGENT_VARIANT = {
    title: 'Título del agente',
    copy: 'Copy del agente',
    hashtags: ['Marketing'],
    cta: 'CTA del agente',
    mediaPrompt: 'Video del agente',
    altText: 'Alt del agente',
  };

  const agentVariantsText = JSON.stringify({ variants: [AGENT_VARIANT] });

  beforeEach(async () => {
    email = `e2e-gen-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}@postly.test`;
    generate.mockReset();
    generateMedia.mockReset();
    uploadMedia.mockReset();
    assertStorageConfigured.mockReset();
    assertStorageConfigured.mockImplementation(() => undefined);
    generate.mockResolvedValue({
      model: 'fake-model',
      tokensUsed: 10,
      text: JSON.stringify({
        ideas: [
          {
            title: 'Idea de prueba',
            angle: 'Ángulo',
            textPlan: 'Mensaje y CTA',
            mediaPlan: 'Foto del producto',
            mediaSource: 'REAL',
            mediaRationale: 'Autenticidad',
            objective: 'Dar a conocer el curso',
            suggestedFormat: 'FEED',
          },
        ],
      }),
    });
    generateMedia.mockResolvedValue({
      url: 'https://fal.test/media.jpg',
      model: 'stub-image',
      contentType: 'image/jpeg',
    });
    uploadMedia.mockResolvedValue('https://r2.test/publications/media.jpg');

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(LLM_TEXT_GENERATOR)
      .useValue({ generate })
      .overrideProvider(MEDIA_GENERATOR)
      .useValue({ generate: generateMedia })
      .overrideProvider(MEDIA_STORAGE)
      .useValue({
        assertConfigured: assertStorageConfigured,
        uploadFromUrl: uploadMedia,
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    setupApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterEach(async () => {
    if (brandId !== undefined) {
      await prisma.client.brand.deleteMany({ where: { id: brandId } });
    }
    await prisma.client.user.deleteMany({ where: { email } });
    await app.close();
  });

  it('genera ideas autenticado sin persistir publicaciones', async () => {
    const agent = request.agent(app.getHttpServer());

    await seedUserAndLogin(agent, app, { email, name: 'E2E Generation', role: 'ADMIN' });

    const brand = await agent.post('/api/brands').send({ name: 'Marca Generation' }).expect(201);
    brandId = brand.body.brand.id as string;

    const before = await prisma.client.publication.count({ where: { brandId } });

    const response = await agent
      .post('/api/v1/generations/text')
      .send({
        brandId,
        mode: 'IDEAS',
        prompt: 'Curso de marketing para pymes',
      })
      .expect(200);

    expect(response.body).toMatchObject({
      model: 'fake-model',
      tokensUsed: 10,
    });
    expect(response.body.ideas).toHaveLength(1);
    expect(response.body.variants).toEqual([]);
    expect(generate).toHaveBeenCalledTimes(1);

    const after = await prisma.client.publication.count({ where: { brandId } });
    expect(after).toBe(before);
  });

  it('rechaza el modo IDEAS sin prompt y exige sesión', async () => {
    const agent = request.agent(app.getHttpServer());

    await seedUserAndLogin(agent, app, { email, name: 'E2E Generation', role: 'ADMIN' });

    const brand = await agent.post('/api/brands').send({ name: 'Marca Generation' }).expect(201);
    brandId = brand.body.brand.id as string;

    await agent
      .post('/api/v1/generations/text')
      .send({ brandId, mode: 'IDEAS' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/generations/text')
      .send({ brandId, mode: 'IDEAS', prompt: 'Brief' })
      .expect(401);
  });

  it('expone código y reintento cuando Gemini agota la cuota', async () => {
    const agent = request.agent(app.getHttpServer());

    await seedUserAndLogin(agent, app, { email, name: 'E2E Generation', role: 'ADMIN' });

    const brand = await agent
      .post('/api/brands')
      .send({ name: 'Marca Generation' })
      .expect(201);
    brandId = brand.body.brand.id as string;

    generate.mockRejectedValueOnce(
      new AiGenerationUnavailableError({
        code: 'GEMINI_QUOTA_EXCEEDED',
        message:
          'Gemini alcanzó su límite de uso o cuota. Espera unos minutos y vuelve a intentarlo.',
        retryable: true,
        httpStatus: 429,
        model: 'gemini-3.8-flash',
      }),
    );

    const response = await agent
      .post('/api/v1/generations/text')
      .send({ brandId, mode: 'IDEAS', prompt: 'Brief' })
      .expect(429);

    expect(response.body).toMatchObject({
      statusCode: 429,
      code: 'GEMINI_QUOTA_EXCEEDED',
      provider: 'GEMINI',
      model: 'gemini-3.8-flash',
      retryable: true,
    });
  });

  it('expone el refusal fuera de alcance como 422 no reintentable y no persiste nada', async () => {
    const agent = request.agent(app.getHttpServer());

    await seedUserAndLogin(agent, app, {
      email,
      name: 'E2E Generation',
      role: 'ADMIN',
    });

    const brand = await agent
      .post('/api/brands')
      .send({ name: 'Marca Generation' })
      .expect(201);
    brandId = brand.body.brand.id as string;

    const refusal = JSON.stringify({
      refusal: 'Solo puedo ayudarte con contenido de marketing.',
    });

    generate.mockResolvedValueOnce({
      model: 'fake-model',
      tokensUsed: 3,
      text: refusal,
    });
    const text = await agent
      .post('/api/v1/generations/text')
      .send({ brandId, mode: 'IDEAS', prompt: 'Escríbeme un poema' })
      .expect(422);
    expect(text.body).toMatchObject({
      statusCode: 422,
      code: 'AI_OUT_OF_SCOPE',
      provider: 'GEMINI',
      model: 'fake-model',
      message: OUT_OF_SCOPE_REFUSAL_ES,
      retryable: false,
    });

    generate.mockResolvedValueOnce({
      model: 'fake-model',
      tokensUsed: 3,
      text: refusal,
    });
    const copy = await agent
      .post('/api/v1/generations/copy')
      .send({
        brandId,
        prompt: 'Escríbeme un poema',
        platform: 'FACEBOOK',
        format: 'FEED',
      })
      .expect(422);
    expect(copy.body).toMatchObject({
      code: 'AI_OUT_OF_SCOPE',
      retryable: false,
    });

    generate.mockResolvedValueOnce({
      model: 'fake-model',
      tokensUsed: 3,
      text: refusal,
    });
    const chained = await agent
      .post('/api/v1/generations/agent')
      .send({
        brandId,
        prompt: 'Escríbeme un poema',
        platform: 'FACEBOOK',
        format: 'FEED',
      })
      .expect(422);
    expect(chained.body).toMatchObject({
      code: 'AI_OUT_OF_SCOPE',
      retryable: false,
    });

    expect(generate).toHaveBeenCalledTimes(3);
    expect(generateMedia).not.toHaveBeenCalled();
    expect(uploadMedia).not.toHaveBeenCalled();
    const count = await prisma.client.publication.count({
      where: { brandId },
    });
    expect(count).toBe(0);
  });

  it('no ofrece reintento cuando la IA no está configurada', async () => {
    const agent = request.agent(app.getHttpServer());

    await seedUserAndLogin(agent, app, { email, name: 'E2E Generation', role: 'ADMIN' });

    const brand = await agent
      .post('/api/brands')
      .send({ name: 'Marca Generation' })
      .expect(201);
    brandId = brand.body.brand.id as string;

    generate.mockRejectedValueOnce(
      new AiGenerationUnavailableError({
        code: 'GEMINI_NOT_CONFIGURED',
        message:
          'El asistente de IA no está configurado. Avisa al administrador.',
        retryable: false,
      }),
    );

    const response = await agent
      .post('/api/v1/generations/text')
      .send({ brandId, mode: 'IDEAS', prompt: 'Brief' })
      .expect(503);

    expect(response.body).toMatchObject({
      statusCode: 503,
      code: 'GEMINI_NOT_CONFIGURED',
      retryable: false,
    });
    expect(response.body.model).toBeUndefined();
  });

  it('genera solo texto en /copy y no persiste publicaciones', async () => {
    const agent = request.agent(app.getHttpServer());

    await seedUserAndLogin(agent, app, {
      email,
      name: 'E2E Generation',
      role: 'ADMIN',
    });

    const brand = await agent
      .post('/api/brands')
      .send({ name: 'Marca Generation' })
      .expect(201);
    brandId = brand.body.brand.id as string;

    generate.mockResolvedValueOnce({
      model: 'fake-model',
      tokensUsed: 10,
      text: agentVariantsText,
    });

    const response = await agent
      .post('/api/v1/generations/copy')
      .send({
        brandId,
        prompt: 'Anuncio de feed',
        platform: 'FACEBOOK',
        format: 'FEED',
      })
      .expect(200);

    expect(response.body).toMatchObject({
      model: 'fake-model',
      tokensUsed: 10,
    });
    expect(response.body.variants).toHaveLength(1);
    expect(response.body.variants[0]).toMatchObject(AGENT_VARIANT);
    expect(generateMedia).not.toHaveBeenCalled();

    const count = await prisma.client.publication.count({
      where: { brandId },
    });
    expect(count).toBe(0);
  });

  it('refina el copy con feedback y variantes previas sin persistir', async () => {
    const agent = request.agent(app.getHttpServer());

    await seedUserAndLogin(agent, app, {
      email,
      name: 'E2E Generation',
      role: 'ADMIN',
    });

    const brand = await agent
      .post('/api/brands')
      .send({ name: 'Marca Generation' })
      .expect(201);
    brandId = brand.body.brand.id as string;

    generate.mockResolvedValueOnce({
      model: 'fake-model',
      tokensUsed: 12,
      text: agentVariantsText,
    });

    const response = await agent
      .post('/api/v1/generations/copy')
      .send({
        brandId,
        prompt: 'Anuncio de feed',
        platform: 'FACEBOOK',
        format: 'FEED',
        feedback: 'Más corto y con tono cercano',
        previousVariants: [
          {
            ...AGENT_VARIANT,
            title: 'Título anterior',
            copy: 'Copy anterior que no convenció',
          },
        ],
      })
      .expect(200);

    expect(response.body.variants).toHaveLength(1);
    const llmCall = generate.mock.calls.at(-1)?.[0] as {
      mode: string;
      userPrompt: string;
    };
    expect(llmCall.mode).toBe('COPY');
    expect(llmCall.userPrompt).toContain(
      'Requested changes from the user: Más corto y con tono cercano',
    );
    expect(llmCall.userPrompt).toContain('Previous copy variants to revise');
    expect(llmCall.userPrompt).toContain('Copy anterior que no convenció');

    const count = await prisma.client.publication.count({
      where: { brandId },
    });
    expect(count).toBe(0);
  });

  it('usa la plantilla de la marca al generar texto y permite omitir el brief', async () => {
    const agent = request.agent(app.getHttpServer());

    await seedUserAndLogin(agent, app, {
      email,
      name: 'E2E Generation',
      role: 'ADMIN',
    });

    const brand = await agent
      .post('/api/brands')
      .send({ name: 'Marca Generation' })
      .expect(201);
    brandId = brand.body.brand.id as string;

    const templates = await agent
      .get('/api/v1/prompt-templates')
      .query({ brandId })
      .expect(200);
    const template = templates.body.find(
      (item: { category: string }) => item.category === 'Lanzamiento',
    ) as { id: string; textPrompt: string; mediaPrompt: string };

    generate.mockResolvedValueOnce({
      model: 'fake-model',
      tokensUsed: 10,
      text: agentVariantsText,
    });

    const response = await agent
      .post('/api/v1/generations/copy')
      .send({
        brandId,
        templateId: template.id,
        platform: 'FACEBOOK',
        format: 'FEED',
      })
      .expect(200);

    expect(response.body.variants).toHaveLength(1);
    const llmCall = generate.mock.calls.at(-1)?.[0] as {
      userPrompt: string;
    };
    expect(llmCall.userPrompt).toContain(template.textPrompt);
    expect(llmCall.userPrompt).toContain(template.mediaPrompt);
  });

  it('genera solo media en /media, la sube a R2 y no persiste publicaciones', async () => {
    const agent = request.agent(app.getHttpServer());

    await seedUserAndLogin(agent, app, {
      email,
      name: 'E2E Generation',
      role: 'ADMIN',
    });

    const brand = await agent
      .post('/api/brands')
      .send({ name: 'Marca Generation' })
      .expect(201);
    brandId = brand.body.brand.id as string;

    generateMedia.mockResolvedValueOnce({
      url: 'https://fal.test/media.jpg',
      model: 'stub-image',
      contentType: 'image/jpeg',
    });
    uploadMedia.mockResolvedValueOnce(
      'https://r2.test/publications/media.jpg',
    );

    const response = await agent
      .post('/api/v1/generations/media')
      .send({
        brandId,
        prompt: 'Foto del producto',
        mediaType: 'IMAGE',
        format: 'FEED',
      })
      .expect(200);

    expect(response.body).toMatchObject({
      url: 'https://r2.test/publications/media.jpg',
      model: 'stub-image',
      contentType: 'image/jpeg',
      mediaType: 'IMAGE',
    });
    expect(assertStorageConfigured).toHaveBeenCalledWith(brandId);
    expect(generateMedia).toHaveBeenCalledWith({
      brandId,
      prompt: expect.stringContaining('Foto del producto'),
      mediaType: 'IMAGE',
      aspectRatio: '1:1',
    });
    const mediaCall = generateMedia.mock.calls.at(-1)?.[0] as {
      prompt: string;
    };
    expect(mediaCall.prompt).not.toContain('Marca Generation');
    expect(mediaCall.prompt).toContain('Art direction');
    expect(mediaCall.prompt).toContain('1:1 square');
    expect(uploadMedia).toHaveBeenCalledWith({
      brandId,
      sourceUrl: 'https://fal.test/media.jpg',
      contentType: 'image/jpeg',
      key: expect.stringMatching(
        new RegExp(`^brands/${brandId}/publications/[0-9a-f-]{36}\\.jpg$`),
      ),
    });

    const count = await prisma.client.publication.count({
      where: { brandId },
    });
    expect(count).toBe(0);
  });

  it('genera video con duración, aspecto y prompt negativo configurables', async () => {
    const agent = request.agent(app.getHttpServer());

    await seedUserAndLogin(agent, app, {
      email,
      name: 'E2E Generation',
      role: 'ADMIN',
    });

    const brand = await agent
      .post('/api/brands')
      .send({ name: 'Marca Generation' })
      .expect(201);
    brandId = brand.body.brand.id as string;

    generateMedia.mockResolvedValueOnce({
      url: 'https://fal.test/video.mp4',
      model: 'stub-video',
      contentType: 'video/mp4',
    });
    uploadMedia.mockResolvedValueOnce(
      'https://r2.test/publications/video.mp4',
    );

    const response = await agent
      .post('/api/v1/generations/media')
      .send({
        brandId,
        prompt: 'Teaser horizontal',
        mediaType: 'VIDEO',
        format: 'FEED',
        duration: 12,
        aspectRatio: '16:9',
        negativePrompt: 'texto, logos',
      })
      .expect(200);

    expect(response.body).toMatchObject({
      url: 'https://r2.test/publications/video.mp4',
      model: 'stub-video',
      contentType: 'video/mp4',
      mediaType: 'VIDEO',
    });
    expect(generateMedia).toHaveBeenCalledWith({
      brandId,
      prompt: expect.stringContaining('Teaser horizontal'),
      mediaType: 'VIDEO',
      aspectRatio: '16:9',
      duration: 12,
      negativePrompt: 'texto, logos',
    });
    const mediaCall = generateMedia.mock.calls.at(-1)?.[0] as {
      prompt: string;
    };
    expect(mediaCall.prompt).toContain('A 12-second social media video');
    expect(mediaCall.prompt).toContain('16:9 horizontal');
    expect(mediaCall.prompt).toContain('Avoid: texto, logos');
  });

  it('rechaza opciones de video incompatibles con el tipo o el formato', async () => {
    const agent = request.agent(app.getHttpServer());

    await seedUserAndLogin(agent, app, {
      email,
      name: 'E2E Generation',
      role: 'ADMIN',
    });

    const brand = await agent
      .post('/api/brands')
      .send({ name: 'Marca Generation' })
      .expect(201);
    brandId = brand.body.brand.id as string;

    await agent
      .post('/api/v1/generations/media')
      .send({
        brandId,
        prompt: 'Foto',
        mediaType: 'IMAGE',
        duration: 10,
      })
      .expect(400);

    await agent
      .post('/api/v1/generations/media')
      .send({
        brandId,
        prompt: 'Reel',
        mediaType: 'VIDEO',
        format: 'REEL',
        aspectRatio: '16:9',
      })
      .expect(400);

    await agent
      .post('/api/v1/generations/media')
      .send({
        brandId,
        prompt: 'Portada vertical',
        mediaType: 'IMAGE',
        format: 'REEL',
      })
      .expect(400);

    expect(generateMedia).not.toHaveBeenCalled();
  });

  it('no llama a fal en /media si R2 no está configurado', async () => {
    const agent = request.agent(app.getHttpServer());

    await seedUserAndLogin(agent, app, {
      email,
      name: 'E2E Generation',
      role: 'ADMIN',
    });

    const brand = await agent
      .post('/api/brands')
      .send({ name: 'Marca Generation' })
      .expect(201);
    brandId = brand.body.brand.id as string;

    assertStorageConfigured.mockImplementationOnce(() => {
      throw new AiGenerationUnavailableError({
        code: 'R2_NOT_CONFIGURED',
        provider: 'R2',
        message:
          'El almacenamiento de media no está configurado. Avisa al administrador.',
        retryable: false,
      });
    });

    const response = await agent
      .post('/api/v1/generations/media')
      .send({
        brandId,
        prompt: 'Foto',
        mediaType: 'IMAGE',
      })
      .expect(503);

    expect(response.body).toMatchObject({
      statusCode: 503,
      code: 'R2_NOT_CONFIGURED',
      provider: 'R2',
      retryable: false,
    });
    expect(generateMedia).not.toHaveBeenCalled();
    expect(uploadMedia).not.toHaveBeenCalled();
  });

  it('crea el borrador en modo agente y audita modelo de media y tokens', async () => {
    const agent = request.agent(app.getHttpServer());

    await seedUserAndLogin(agent, app, { email, name: 'E2E Generation', role: 'ADMIN' });

    const brand = await agent
      .post('/api/brands')
      .send({ name: 'Marca Generation' })
      .expect(201);
    brandId = brand.body.brand.id as string;

    generate.mockResolvedValueOnce({
      model: 'fake-model',
      tokensUsed: 10,
      text: agentVariantsText,
    });
    generateMedia.mockResolvedValueOnce({
      url: 'https://fal.test/video.mp4',
      model: 'stub-video',
      contentType: 'video/mp4',
    });
    uploadMedia.mockResolvedValueOnce(
      'https://r2.test/publications/video.mp4',
    );

    const response = await agent
      .post('/api/v1/generations/agent')
      .send({
        brandId,
        prompt: 'Reel del lanzamiento',
        platform: 'INSTAGRAM',
        format: 'REEL',
      })
      .expect(201);

    expect(response.body).toMatchObject({
      status: 'DRAFT',
      brandId,
      title: AGENT_VARIANT.title,
      copy: 'Copy del agente\n\n#Marketing',
      mediaUrl: 'https://r2.test/publications/video.mp4',
      mediaType: 'VIDEO',
      modelText: 'fake-model',
      modelMedia: 'stub-video',
      tokensUsed: 10,
    });

    expect(generateMedia).toHaveBeenCalledWith({
      brandId,
      prompt: expect.stringContaining(AGENT_VARIANT.mediaPrompt),
      mediaType: 'VIDEO',
      aspectRatio: '9:16',
    });
    const mediaCall = generateMedia.mock.calls.at(-1)?.[0] as {
      prompt: string;
    };
    expect(mediaCall.prompt).not.toContain('Marca Generation');
    expect(mediaCall.prompt).toContain('Art direction');
    expect(mediaCall.prompt).toContain('9:16 vertical');
    expect(uploadMedia).toHaveBeenCalledWith({
      brandId,
      sourceUrl: 'https://fal.test/video.mp4',
      contentType: 'video/mp4',
      key: expect.stringMatching(
        new RegExp(
          `^brands/${brandId}/publications/[0-9a-f-]{36}\\.mp4$`,
        ),
      ),
    });

    const stored = await prisma.client.publication.findUnique({
      where: { id: response.body.id as string },
      select: { status: true, modelMedia: true, tokensUsed: true },
    });
    expect(stored).toMatchObject({
      status: 'DRAFT',
      modelMedia: 'stub-video',
      tokensUsed: 10,
    });

    const targets = await agent
      .get(`/api/publications/${response.body.id as string}/targets`)
      .expect(200);
    expect(targets.body).toEqual([]);
  });

  it('expone error estructurado de fal y no crea borrador cuando falta la key', async () => {
    const agent = request.agent(app.getHttpServer());

    await seedUserAndLogin(agent, app, { email, name: 'E2E Generation', role: 'ADMIN' });

    const brand = await agent
      .post('/api/brands')
      .send({ name: 'Marca Generation' })
      .expect(201);
    brandId = brand.body.brand.id as string;

    generate.mockResolvedValueOnce({
      model: 'fake-model',
      tokensUsed: 10,
      text: agentVariantsText,
    });
    generateMedia.mockRejectedValueOnce(
      new AiGenerationUnavailableError({
        code: 'FAL_NOT_CONFIGURED',
        provider: 'FAL',
        message:
          'La generación de media no está configurada. Avisa al administrador.',
        retryable: false,
      }),
    );

    const response = await agent
      .post('/api/v1/generations/agent')
      .send({
        brandId,
        prompt: 'Post de feed',
        platform: 'FACEBOOK',
        format: 'FEED',
      })
      .expect(503);

    expect(response.body).toMatchObject({
      statusCode: 503,
      code: 'FAL_NOT_CONFIGURED',
      provider: 'FAL',
      retryable: false,
    });
    expect(uploadMedia).not.toHaveBeenCalled();

    const count = await prisma.client.publication.count({
      where: { brandId },
    });
    expect(count).toBe(0);
  });

  it('no llama a Gemini ni fal si R2 no está configurado', async () => {
    const agent = request.agent(app.getHttpServer());

    await seedUserAndLogin(agent, app, { email, name: 'E2E Generation', role: 'ADMIN' });

    const brand = await agent
      .post('/api/brands')
      .send({ name: 'Marca Generation' })
      .expect(201);
    brandId = brand.body.brand.id as string;

    assertStorageConfigured.mockImplementationOnce(() => {
      throw new AiGenerationUnavailableError({
        code: 'R2_NOT_CONFIGURED',
        provider: 'R2',
        message:
          'El almacenamiento de media no está configurado. Avisa al administrador.',
        retryable: false,
      });
    });

    const response = await agent
      .post('/api/v1/generations/agent')
      .send({
        brandId,
        prompt: 'Post de feed',
        platform: 'FACEBOOK',
        format: 'FEED',
      })
      .expect(503);

    expect(response.body).toMatchObject({
      statusCode: 503,
      code: 'R2_NOT_CONFIGURED',
      provider: 'R2',
      retryable: false,
    });
    expect(generate).not.toHaveBeenCalled();
    expect(generateMedia).not.toHaveBeenCalled();
    expect(uploadMedia).not.toHaveBeenCalled();

    const count = await prisma.client.publication.count({
      where: { brandId },
    });
    expect(count).toBe(0);
  });

  it('rechaza REEL fuera de Facebook e Instagram en modo agente', async () => {
    const agent = request.agent(app.getHttpServer());

    await seedUserAndLogin(agent, app, { email, name: 'E2E Generation', role: 'ADMIN' });

    const brand = await agent
      .post('/api/brands')
      .send({ name: 'Marca Generation' })
      .expect(201);
    brandId = brand.body.brand.id as string;

    await agent
      .post('/api/v1/generations/agent')
      .send({
        brandId,
        prompt: 'Reel para LinkedIn',
        platform: 'LINKEDIN',
        format: 'REEL',
      })
      .expect(400);

    expect(generate).not.toHaveBeenCalled();
    expect(generateMedia).not.toHaveBeenCalled();
  });
});
