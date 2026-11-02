import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from './../src/app.module.js';
import { PrismaService } from './../src/shared/prisma/prisma.service.js';
import { setupApp } from './../src/setup-app.js';
import { seedUserAndLogin } from './helpers/auth.js';
import { MEDIA_STORAGE } from './../src/modules/generation/domain/ports/media-storage.port.js';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z4xQAAAAASUVORK5CYII=',
  'base64',
);

describe('Uploads (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let email: string;
  let brandId: string | undefined;
  const uploadFromStream = vi.fn(
    async (input: { key: string; body: AsyncIterable<Uint8Array> }) => {
      for await (const _chunk of input.body) {
        // Consumir como R2.
      }
      return `https://cdn.test/${input.key}`;
    },
  );

  beforeEach(async () => {
    email = `e2e-upload-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}@postly.test`;
    uploadFromStream.mockClear();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(MEDIA_STORAGE)
      .useValue({
        assertConfigured: vi.fn(),
        uploadFromUrl: vi.fn(),
        uploadFromStream,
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

  async function createBrand(): Promise<ReturnType<typeof request.agent>> {
    const agent = request.agent(app.getHttpServer());
    await seedUserAndLogin(agent, app, { email, name: 'E2E Uploads', role: 'ADMIN' });
    const response = await agent
      .post('/api/brands')
      .send({ name: 'Marca Uploads' })
      .expect(201);
    brandId = response.body.brand.id as string;
    return agent;
  }

  it('uploads a brand logo to R2 and stores the returned URL', async () => {
    const agent = await createBrand();

    const uploaded = await agent
      .post(`/api/uploads?kind=brand-logo&brandId=${brandId}`)
      .attach('file', PNG, { filename: 'logo.png', contentType: 'image/png' })
      .expect(201);

    expect(uploaded.body).toMatchObject({
      contentType: 'image/png',
      mediaType: 'IMAGE',
    });
    expect(uploaded.body.url).toMatch(
      new RegExp(`^https://cdn\\.test/brands/${brandId}/logo/`),
    );
    expect(uploadFromStream).toHaveBeenCalledTimes(1);

    const updated = await agent
      .patch(`/api/brands/${brandId}`)
      .send({ logoUrl: uploaded.body.url })
      .expect(200);
    expect(updated.body.brand.logoUrl).toBe(uploaded.body.url);

    const brands = await agent.get('/api/brands').expect(200);
    expect(
      (brands.body.brands as Array<{ id: string; logoUrl: string | null }>).find(
        (brand) => brand.id === brandId,
      )?.logoUrl,
    ).toBe(uploaded.body.url);
  });

  it('uploads manual publication media', async () => {
    const agent = await createBrand();

    const uploaded = await agent
      .post(`/api/uploads?kind=publication-media&brandId=${brandId}`)
      .attach('file', PNG, { filename: 'post.png', contentType: 'image/png' })
      .expect(201);

    expect(uploaded.body).toMatchObject({
      contentType: 'image/png',
      mediaType: 'IMAGE',
    });
    expect(uploaded.body.key).toContain(`brands/${brandId}/publications/`);
    expect(uploadFromStream).toHaveBeenCalledTimes(1);
  });

  it('requires a session and rejects non-media files', async () => {
    await request(app.getHttpServer())
      .post('/api/uploads?kind=brand-logo')
      .attach('file', PNG, { filename: 'logo.png', contentType: 'image/png' })
      .expect(401);

    const agent = await createBrand();
    const rejected = await agent
      .post(`/api/uploads?kind=brand-logo&brandId=${brandId}`)
      .attach('file', Buffer.from('no soy una imagen'), {
        filename: 'notes.txt',
        contentType: 'text/plain',
      })
      .expect(400);
    expect(rejected.body.message).toContain('reconocer');
    expect(uploadFromStream).not.toHaveBeenCalled();
  });
});
