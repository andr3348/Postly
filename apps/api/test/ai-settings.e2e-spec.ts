import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from './../src/app.module.js';
import { PrismaService } from './../src/shared/prisma/prisma.service.js';
import { setupApp } from './../src/setup-app.js';
import { seedUserAndLogin } from './helpers/auth.js';
import {
  FAL_VERIFIER,
  GEMINI_VERIFIER,
  R2_VERIFIER,
} from './../src/modules/ai-settings/domain/ports/ai-provider-verifier.js';

describe('AI settings per brand (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminEmail: string;
  let marketingEmail: string;
  let brandA: string;
  let brandB: string;

  const geminiVerify = vi.fn().mockResolvedValue({
    detail: 'gemini-3.8-flash',
  });
  const falVerify = vi.fn().mockResolvedValue({ detail: null });
  const r2Verify = vi.fn().mockResolvedValue({ detail: 'bucket' });

  beforeEach(async () => {
    vi.clearAllMocks();
    const tag = `${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
    adminEmail = `e2e-ai-admin-${tag}@postly.test`;
    marketingEmail = `e2e-ai-marketing-${tag}@postly.test`;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(GEMINI_VERIFIER)
      .useValue({ verify: geminiVerify })
      .overrideProvider(FAL_VERIFIER)
      .useValue({ verify: falVerify })
      .overrideProvider(R2_VERIFIER)
      .useValue({ verify: r2Verify })
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    setupApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    const first = await prisma.client.brand.create({
      data: { name: `IA A ${tag}`, defaultHashtags: [] },
    });
    const second = await prisma.client.brand.create({
      data: { name: `IA B ${tag}`, defaultHashtags: [] },
    });
    brandA = first.id;
    brandB = second.id;
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    const emails = { in: [adminEmail, marketingEmail] };
    const users = await prisma.client.user.findMany({
      where: { email: emails },
      select: { id: true },
    });
    const ids = users.map((user) => user.id);
    await prisma.client.userAuditLog.deleteMany({
      where: {
        OR: [{ targetUserId: { in: ids } }, { actorUserId: { in: ids } }],
      },
    });
    await prisma.client.user.deleteMany({ where: { email: emails } });
    await prisma.client.brand.deleteMany({
      where: { id: { in: [brandA, brandB] } },
    });
    await app.close();
  });

  async function loginAs(
    email: string,
    role: 'ADMIN' | 'MARKETING',
    brandId: string | null,
  ) {
    const agent = request.agent(app.getHttpServer());
    await seedUserAndLogin(agent, app, {
      email,
      name: 'E2E IA',
      role,
      brandId,
    });
    return agent;
  }

  it('guarda la configuración cifrada y nunca devuelve secretos', async () => {
    const admin = await loginAs(adminEmail, 'ADMIN', null);

    const empty = await admin
      .get(`/api/brands/${brandA}/ai-settings`)
      .expect(200);
    expect(empty.body.settings).toMatchObject({
      brandId: brandA,
      hasGeminiApiKey: false,
      hasFalKey: false,
      hasR2SecretAccessKey: false,
    });

    const saved = await admin
      .put(`/api/brands/${brandA}/ai-settings`)
      .send({
        geminiApiKey: 'gemini-secret',
        geminiTextModel: 'gemini-3.8-flash',
        falKey: 'fal-secret',
        r2AccessKeyId: 'access-id',
        r2SecretAccessKey: 'r2-secret',
        r2Bucket: 'postly-media',
        r2PublicBaseUrl: 'https://pub.example.com',
        r2AccountId: 'account-1',
      })
      .expect(200);

    expect(saved.body.settings).toMatchObject({
      brandId: brandA,
      geminiTextModel: 'gemini-3.8-flash',
      hasGeminiApiKey: true,
      hasFalKey: true,
      hasR2SecretAccessKey: true,
    });
    expect(saved.body.settings).not.toHaveProperty('geminiApiKey');
    expect(saved.body.settings).not.toHaveProperty('falKey');
    expect(saved.body.settings).not.toHaveProperty('r2SecretAccessKey');
    expect(JSON.stringify(saved.body)).not.toContain('gemini-secret');
    expect(JSON.stringify(saved.body)).not.toContain('r2-secret');

    const row = await prisma.client.brandAiSettings.findUnique({
      where: { brandId: brandA },
    });
    expect(row?.geminiApiKey).not.toBe('gemini-secret');
    expect(row?.falKey).not.toBe('fal-secret');
    expect(row?.r2SecretAccessKey).not.toBe('r2-secret');
    expect(row?.geminiApiKey?.split(':')).toHaveLength(3);
  });

  it('reserva toda la configuración a ADMIN', async () => {
    const admin = await loginAs(adminEmail, 'ADMIN', null);
    const marketing = await loginAs(marketingEmail, 'MARKETING', brandA);

    await admin
      .put(`/api/brands/${brandA}/ai-settings`)
      .send({ falKey: 'fal-secret' })
      .expect(200);

    await marketing.get(`/api/brands/${brandA}/ai-settings`).expect(403);
    await marketing.get(`/api/brands/${brandB}/ai-settings`).expect(403);
    await marketing
      .put(`/api/brands/${brandA}/ai-settings`)
      .send({ geminiApiKey: 'otra' })
      .expect(403);
    await marketing
      .post(`/api/brands/${brandA}/ai-settings/verify`)
      .send({ provider: 'GEMINI', geminiApiKey: 'otra' })
      .expect(403);

    const adminRead = await admin
      .get(`/api/brands/${brandB}/ai-settings`)
      .expect(200);
    expect(adminRead.body.settings.hasFalKey).toBe(false);
  });

  it('rechaza endpoints R2 no HTTPS o privados', async () => {
    const admin = await loginAs(adminEmail, 'ADMIN', null);

    await admin
      .put(`/api/brands/${brandA}/ai-settings`)
      .send({ r2Endpoint: 'http://127.0.0.1:9000' })
      .expect(400);
    await admin
      .put(`/api/brands/${brandA}/ai-settings`)
      .send({ r2Endpoint: 'https://169.254.169.254' })
      .expect(400);
    await admin
      .put(`/api/brands/${brandA}/ai-settings`)
      .send({
        r2PublicBaseUrl: 'https://account-1.r2.cloudflarestorage.com',
      })
      .expect(400);

    expect(
      await prisma.client.brandAiSettings.findUnique({
        where: { brandId: brandA },
      }),
    ).toBeNull();
  });

  it('prueba credenciales sin persistirlas y valida la configuración efectiva', async () => {
    const admin = await loginAs(adminEmail, 'ADMIN', null);

    await admin
      .post(`/api/brands/${brandA}/ai-settings/verify`)
      .send({
        provider: 'GEMINI',
        geminiApiKey: 'typed-key',
        geminiTextModel: 'gemini-3.8-flash',
      })
      .expect(200)
      .expect({
        valid: true,
        provider: 'GEMINI',
        detail: 'gemini-3.8-flash',
      });

    expect(geminiVerify).toHaveBeenCalledWith({
      apiKey: 'typed-key',
      model: 'gemini-3.8-flash',
    });
    expect(
      await prisma.client.brandAiSettings.findUnique({
        where: { brandId: brandA },
      }),
    ).toBeNull();

    await admin
      .post(`/api/brands/${brandA}/ai-settings/verify`)
      .send({ provider: 'FAL', falKey: 'typed-fal' })
      .expect(200);
    expect(falVerify).toHaveBeenCalledWith({ apiKey: 'typed-fal' });
  });

  it('la generación usa la clave y el modelo guardados en la marca', async () => {
    const admin = await loginAs(adminEmail, 'ADMIN', null);

    await admin
      .put(`/api/brands/${brandA}/ai-settings`)
      .send({
        geminiApiKey: 'brand-gemini-key',
        geminiTextModel: 'gemini-brand-model',
      })
      .expect(200);

    const idea = {
      title: 'Idea de marca',
      angle: 'Ángulo',
      textPlan: 'Mensaje y CTA',
      mediaPlan: 'Foto del producto',
      mediaSource: 'REAL',
      mediaRationale: 'Autenticidad',
      objective: 'Dar a conocer la marca',
      suggestedFormat: 'FEED',
    };
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: JSON.stringify({ ideas: [idea] }) }],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    await admin
      .post('/api/v1/generations/text')
      .send({ brandId: brandA, mode: 'IDEAS', prompt: 'ideas para la marca' })
      .expect(200);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('gemini-brand-model:generateContent');
    expect(init.headers).toMatchObject({
      'x-goog-api-key': 'brand-gemini-key',
    });
  });
});
