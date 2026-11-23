import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from './../src/app.module.js';
import { LLM_TEXT_GENERATOR } from './../src/modules/generation/domain/ports/llm-text-generator.port.js';
import { PrismaService } from './../src/shared/prisma/prisma.service.js';
import { setupApp } from './../src/setup-app.js';
import { OUT_OF_SCOPE_REFUSAL_ES } from './../src/shared/ai-prompt-guardrails.js';
import { seedUserAndLogin } from './helpers/auth.js';

const INSIGHT = {
  headline: 'Facebook lidera la interacción',
  summary:
    'Facebook concentra más interacciones que el resto de canales. Conviene priorizar allí el próximo contenido.',
  recommendations: [
    'Publica la próxima pieza primero en Facebook.',
    'Revisa el copy de los canales con menor engagement.',
    'Repite el formato con mejor tasa de interacción.',
  ],
};

/**
 * Agregados de solo lectura: solo cuenta el último snapshot por destino
 * y jamás divide por cero. Los Insights IA se generan con un LLM stub.
 */
describe('Analytics (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let email: string;
  let brandId: string;
  let publicationId: string;
  const generateInsight = vi.fn();

  beforeEach(async () => {
    email = `e2e-an-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}@postly.test`;
    generateInsight.mockReset();
    generateInsight.mockResolvedValue({
      model: 'stub-model',
      tokensUsed: 15,
      text: JSON.stringify(INSIGHT),
    });

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(LLM_TEXT_GENERATOR)
      .useValue({ generate: generateInsight })
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    setupApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterEach(async () => {
    if (publicationId !== undefined) {
      await prisma.client.publication.deleteMany({ where: { id: publicationId } });
    }
    if (brandId !== undefined) {
      await prisma.client.brand.deleteMany({ where: { id: brandId } });
    }
    await prisma.client.user.deleteMany({ where: { email } });
    await app.close();
  });

  it('aggregates latest snapshots and guards division by zero', async () => {
    const agent = request.agent(app.getHttpServer());

    await seedUserAndLogin(agent, app, { email, name: 'E2E Analytics', role: 'ADMIN' });

    const brand = await agent.post('/api/brands').send({ name: 'Marca Analytics' }).expect(201);
    brandId = brand.body.brand.id as string;

    const created = await agent
      .post('/api/publications')
      .send({
        brandId,
        originalPrompt: 'Post analytics',
        copy: 'Copy analytics',
        mediaUrl: 'https://postly.test/an.jpg',
      })
      .expect(201);
    publicationId = created.body.id as string;

    await agent
      .post(`/api/publications/${publicationId}/targets`)
      .send({ platform: 'LINKEDIN' })
      .expect(201);
    await prisma.client.publicationTarget.updateMany({
      where: { publicationId },
      data: { status: 'SUCCESS' },
    });

    // Dos snapshots: solo el último cuenta (200, no 300).
    await agent
      .post(`/api/publications/${publicationId}/targets/LINKEDIN/metrics`)
      .send({ impressions: 100, likes: 5 })
      .expect(201);
    await agent
      .post(`/api/publications/${publicationId}/targets/LINKEDIN/metrics`)
      .send({ impressions: 200, likes: 20 })
      .expect(201);

    const summary = await agent
      .get(`/api/analytics/summary?brandId=${brandId}`)
      .expect(200);
    expect(summary.body).toMatchObject({
      totalPublications: 1,
      totalImpressions: 200,
      engagementRate: 10,
    });
    expect(summary.body.byPlatform).toHaveLength(1);

    await request(app.getHttpServer()).get('/api/analytics/summary').expect(401);
  });

  it('caches the AI insight and regenerates it only when metrics change', async () => {
    const agent = request.agent(app.getHttpServer());

    await seedUserAndLogin(agent, app, { email, name: 'E2E Insights', role: 'ADMIN' });

    const brand = await agent
      .post('/api/brands')
      .send({ name: 'Marca Insights' })
      .expect(201);
    brandId = brand.body.brand.id as string;

    const created = await agent
      .post('/api/publications')
      .send({
        brandId,
        copy: 'Copy insights',
        mediaUrl: 'https://postly.test/insight.jpg',
      })
      .expect(201);
    publicationId = created.body.id as string;

    await agent
      .post(`/api/publications/${publicationId}/targets`)
      .send({ platform: 'LINKEDIN' })
      .expect(201);
    await prisma.client.publicationTarget.updateMany({
      where: { publicationId },
      data: { status: 'SUCCESS' },
    });
    await agent
      .post(`/api/publications/${publicationId}/targets/LINKEDIN/metrics`)
      .send({ impressions: 100, likes: 5 })
      .expect(201);

    const first = await agent
      .post('/api/analytics/insights')
      .send({ brandId })
      .expect(200);
    expect(first.body).toMatchObject({
      insight: INSIGHT,
      model: 'stub-model',
      cached: false,
      stale: false,
    });
    expect(generateInsight).toHaveBeenCalledTimes(1);
    expect(generateInsight.mock.calls[0]?.[0]).toMatchObject({ mode: 'INSIGHTS' });

    const cached = await agent
      .post('/api/analytics/insights')
      .send({ brandId })
      .expect(200);
    expect(cached.body).toMatchObject({ cached: true, stale: false });
    expect(generateInsight).toHaveBeenCalledTimes(1);

    // Simula que pasó la ventana de refresco y que Collect Metrics trajo
    // métricas nuevas: el hash cambia y el insight debe regenerarse.
    await prisma.client.analyticsInsight.update({
      where: { brandId },
      data: { generatedAt: new Date(Date.now() - 7 * 60 * 60_000) },
    });
    await agent
      .post(`/api/publications/${publicationId}/targets/LINKEDIN/metrics`)
      .send({ impressions: 300, likes: 30 })
      .expect(201);

    const regenerated = await agent
      .post('/api/analytics/insights')
      .send({ brandId })
      .expect(200);
    expect(regenerated.body).toMatchObject({ cached: false, stale: false });
    expect(generateInsight).toHaveBeenCalledTimes(2);
  });

  it('returns an out-of-scope refusal as 422 and does not cache it', async () => {
    const agent = request.agent(app.getHttpServer());

    await seedUserAndLogin(agent, app, {
      email,
      name: 'E2E Insights Refusal',
      role: 'ADMIN',
    });

    const brand = await agent
      .post('/api/brands')
      .send({ name: 'Marca Insights Refusal' })
      .expect(201);
    brandId = brand.body.brand.id as string;

    const created = await agent
      .post('/api/publications')
      .send({
        brandId,
        copy: 'Copy insights refusal',
        mediaUrl: 'https://postly.test/refusal.jpg',
      })
      .expect(201);
    publicationId = created.body.id as string;

    await agent
      .post(`/api/publications/${publicationId}/targets`)
      .send({ platform: 'LINKEDIN' })
      .expect(201);
    await prisma.client.publicationTarget.updateMany({
      where: { publicationId },
      data: { status: 'SUCCESS' },
    });
    await agent
      .post(`/api/publications/${publicationId}/targets/LINKEDIN/metrics`)
      .send({ impressions: 100, likes: 5 })
      .expect(201);

    generateInsight.mockResolvedValueOnce({
      model: 'stub-model',
      tokensUsed: 1,
      text: JSON.stringify({
        refusal: 'Solo puedo ayudarte con contenido de marketing.',
      }),
    });

    const response = await agent
      .post('/api/analytics/insights')
      .send({ brandId })
      .expect(422);

    expect(response.body).toMatchObject({
      statusCode: 422,
      code: 'AI_OUT_OF_SCOPE',
      provider: 'GEMINI',
      model: 'stub-model',
      message: OUT_OF_SCOPE_REFUSAL_ES,
      retryable: false,
    });

    const stored = await prisma.client.analyticsInsight.findUnique({
      where: { brandId },
    });
    expect(stored).toBeNull();
  });

  it('requires a session and rejects brands without metrics', async () => {
    const agent = request.agent(app.getHttpServer());

    await seedUserAndLogin(agent, app, { email, name: 'E2E Insights Empty', role: 'ADMIN' });

    const brand = await agent
      .post('/api/brands')
      .send({ name: 'Marca sin métricas' })
      .expect(201);
    brandId = brand.body.brand.id as string;

    await request(app.getHttpServer())
      .post('/api/analytics/insights')
      .send({ brandId })
      .expect(401);

    const empty = await agent
      .post('/api/analytics/insights')
      .send({ brandId })
      .expect(422);
    expect(empty.body.message).toContain('Aún no hay métricas');
    expect(generateInsight).not.toHaveBeenCalled();
  });
});
