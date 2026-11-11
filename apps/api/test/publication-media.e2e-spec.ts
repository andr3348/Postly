import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from './../src/app.module.js';
import { PrismaService } from './../src/shared/prisma/prisma.service.js';
import { setupApp } from './../src/setup-app.js';
import { seedUserAndLogin } from './helpers/auth.js';

/**
 * Galería de medios: solo publicaciones con `modelMedia`, acotadas por marca,
 * ordenadas de más reciente a más antigua y con paginación por offset.
 */
describe('Publication media library (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let email: string;
  let brandIds: string[];

  beforeEach(async () => {
    email = `e2e-media-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}@postly.test`;
    brandIds = [];
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    setupApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterEach(async () => {
    if (brandIds.length > 0) {
      await prisma.client.brand.deleteMany({ where: { id: { in: brandIds } } });
    }
    await prisma.client.user.deleteMany({ where: { email } });
    await app.close();
  });

  it('lists only fal media for the brand, newest first, with filters and pagination', async () => {
    const agent = request.agent(app.getHttpServer());

    const registered = await seedUserAndLogin(agent, app, {
      email,
      name: 'E2E Media',
      role: 'ADMIN',
    });
    const userId = registered.id;

    const brand = await agent
      .post('/api/brands')
      .send({ name: 'Marca Media' })
      .expect(201);
    const brandId = brand.body.brand.id as string;
    brandIds.push(brandId);

    const otherBrand = await agent
      .post('/api/brands')
      .send({ name: 'Marca Media Ajena' })
      .expect(201);
    const otherBrandId = otherBrand.body.brand.id as string;
    brandIds.push(otherBrandId);

    const newer = new Date('2026-10-03T12:00:00.000Z');
    const middle = new Date('2026-10-02T12:00:00.000Z');
    const older = new Date('2026-10-01T12:00:00.000Z');

    const imageNew = await prisma.client.publication.create({
      data: {
        brandId,
        userId,
        originalPrompt: 'Imagen fal nueva',
        title: 'Imagen nueva',
        copy: 'Copy imagen nueva',
        mediaUrl: 'https://media.test/brands/brand-1/new.png',
        mediaType: 'IMAGE',
        modelText: 'fal-ai/flux/schnell',
        modelMedia: 'fal-ai/flux/schnell',
        status: 'DRAFT',
        createdAt: newer,
      },
    });
    const video = await prisma.client.publication.create({
      data: {
        brandId,
        userId,
        originalPrompt: 'Video fal',
        title: 'Video',
        copy: 'Copy video',
        mediaUrl: 'https://media.test/brands/brand-1/video.mp4',
        mediaType: 'VIDEO',
        modelText: 'fal-ai/kling-video/v3/turbo/standard/text-to-video',
        modelMedia: 'fal-ai/kling-video/v3/turbo/standard/text-to-video',
        status: 'PUBLISHED',
        createdAt: middle,
      },
    });
    const imageOld = await prisma.client.publication.create({
      data: {
        brandId,
        userId,
        originalPrompt: 'Imagen fal antigua',
        title: null,
        copy: 'Copy imagen antigua',
        mediaUrl: 'https://media.test/brands/brand-1/old.png',
        mediaType: 'IMAGE',
        modelText: 'fal-ai/flux/schnell',
        modelMedia: 'fal-ai/flux/schnell',
        status: 'FAILED',
        createdAt: older,
      },
    });

    // Ruido que la galería no debe devolver: manual más nuevo y otra marca.
    await prisma.client.publication.create({
      data: {
        brandId,
        userId,
        originalPrompt: 'Publicación manual',
        title: 'Manual',
        copy: 'Copy manual',
        mediaUrl: 'https://media.test/brands/brand-1/manual.png',
        mediaType: 'IMAGE',
        status: 'DRAFT',
        createdAt: new Date('2026-10-04T12:00:00.000Z'),
      },
    });
    await prisma.client.publication.create({
      data: {
        brandId: otherBrandId,
        userId,
        originalPrompt: 'Imagen de otra marca',
        title: 'Otra marca',
        copy: 'Copy otra marca',
        mediaUrl: 'https://media.test/brands/brand-2/other.png',
        mediaType: 'IMAGE',
        modelText: 'fal-ai/flux/schnell',
        modelMedia: 'fal-ai/flux/schnell',
        status: 'DRAFT',
        createdAt: new Date('2026-10-05T12:00:00.000Z'),
      },
    });

    const url = `/api/publications/media?brandId=${brandId}`;

    await request(app.getHttpServer()).get(url).expect(401);

    const list = await agent.get(url).expect(200);
    expect(list.body).toEqual({
      items: [
        {
          publicationId: imageNew.id,
          title: 'Imagen nueva',
          mediaUrl: 'https://media.test/brands/brand-1/new.png',
          mediaType: 'IMAGE',
          modelMedia: 'fal-ai/flux/schnell',
          status: 'DRAFT',
          createdAt: newer.toISOString(),
        },
        {
          publicationId: video.id,
          title: 'Video',
          mediaUrl: 'https://media.test/brands/brand-1/video.mp4',
          mediaType: 'VIDEO',
          modelMedia: 'fal-ai/kling-video/v3/turbo/standard/text-to-video',
          status: 'PUBLISHED',
          createdAt: middle.toISOString(),
        },
        {
          publicationId: imageOld.id,
          title: null,
          mediaUrl: 'https://media.test/brands/brand-1/old.png',
          mediaType: 'IMAGE',
          modelMedia: 'fal-ai/flux/schnell',
          status: 'FAILED',
          createdAt: older.toISOString(),
        },
      ],
      page: 1,
      hasMore: false,
    });

    const videos = await agent.get(`${url}&mediaType=VIDEO`).expect(200);
    expect(videos.body).toEqual({
      items: [
        {
          publicationId: video.id,
          title: 'Video',
          mediaUrl: 'https://media.test/brands/brand-1/video.mp4',
          mediaType: 'VIDEO',
          modelMedia: 'fal-ai/kling-video/v3/turbo/standard/text-to-video',
          status: 'PUBLISHED',
          createdAt: middle.toISOString(),
        },
      ],
      page: 1,
      hasMore: false,
    });

    const firstPage = await agent.get(`${url}&page=1&limit=2`).expect(200);
    expect(firstPage.body.page).toBe(1);
    expect(firstPage.body.hasMore).toBe(true);
    expect(
      firstPage.body.items.map((item: { publicationId: string }) => item.publicationId),
    ).toEqual([imageNew.id, video.id]);

    const secondPage = await agent.get(`${url}&page=2&limit=2`).expect(200);
    expect(secondPage.body.page).toBe(2);
    expect(secondPage.body.hasMore).toBe(false);
    expect(
      secondPage.body.items.map((item: { publicationId: string }) => item.publicationId),
    ).toEqual([imageOld.id]);

    const beyond = await agent.get(`${url}&page=3&limit=2`).expect(200);
    expect(beyond.body).toEqual({ items: [], page: 3, hasMore: false });

    // Validación Zod: marca obligatoria, página/limit acotados y mediaType válido.
    await agent.get('/api/publications/media').expect(400);
    await agent.get(`${url}&mediaType=AUDIO`).expect(400);
    await agent.get(`${url}&page=0`).expect(400);
    await agent.get(`${url}&limit=0`).expect(400);
    await agent.get(`${url}&limit=101`).expect(400);
  });

  it('clears modelMedia when AI media is replaced by a manual upload', async () => {
    const agent = request.agent(app.getHttpServer());

    const registered = await seedUserAndLogin(agent, app, {
      email,
      name: 'E2E Media Manual',
      role: 'ADMIN',
    });

    const brand = await agent
      .post('/api/brands')
      .send({ name: 'Marca Media Manual' })
      .expect(201);
    const brandId = brand.body.brand.id as string;
    brandIds.push(brandId);

    const publication = await prisma.client.publication.create({
      data: {
        brandId,
        userId: registered.id,
        originalPrompt: 'Media generada por IA',
        title: 'Media IA',
        copy: 'Copy IA',
        mediaUrl: 'https://media.test/brands/brand-1/ai.png',
        mediaType: 'IMAGE',
        modelText: 'gemini-3.8-flash',
        modelMedia: 'fal-ai/flux/schnell',
        status: 'DRAFT',
      },
    });

    const patched = await agent
      .patch(`/api/publications/${publication.id}`)
      .send({
        mediaUrl: 'https://media.test/brands/brand-1/manual.png',
        modelMedia: null,
      })
      .expect(200);

    expect(patched.body).toMatchObject({
      modelMedia: null,
      mediaUrl: 'https://media.test/brands/brand-1/manual.png',
    });

    const list = await agent
      .get(`/api/publications/media?brandId=${brandId}`)
      .expect(200);
    expect(list.body.items).toEqual([]);

    const stored = await prisma.client.publication.findUnique({
      where: { id: publication.id },
      select: { modelMedia: true, mediaUrl: true },
    });
    expect(stored).toEqual({
      modelMedia: null,
      mediaUrl: 'https://media.test/brands/brand-1/manual.png',
    });
  });
});
