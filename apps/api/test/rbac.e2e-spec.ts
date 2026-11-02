import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from './../src/app.module.js';
import { PrismaService } from './../src/shared/prisma/prisma.service.js';
import { setupApp } from './../src/setup-app.js';
import { seedUserAndLogin } from './helpers/auth.js';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z4xQAAAAASUVORK5CYII=',
  'base64',
);

describe('RBAC + brand membership (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminEmail: string;
  let marketingEmail: string;
  let createdEmail: string;
  let secondCreatedEmail: string;
  let brandA: string;
  let brandB: string;
  let extraBrandId: string | undefined;

  beforeEach(async () => {
    const tag = `${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
    adminEmail = `e2e-rbac-admin-${tag}@postly.test`;
    marketingEmail = `e2e-rbac-marketing-${tag}@postly.test`;
    createdEmail = `e2e-rbac-created-${tag}@postly.test`;
    secondCreatedEmail = `e2e-rbac-created-2-${tag}@postly.test`;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    setupApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    const first = await prisma.client.brand.create({
      data: { name: `Marca A ${tag}`, defaultHashtags: [] },
    });
    const second = await prisma.client.brand.create({
      data: { name: `Marca B ${tag}`, defaultHashtags: [] },
    });
    brandA = first.id;
    brandB = second.id;
  });

  afterEach(async () => {
    const emails = {
      in: [adminEmail, marketingEmail, createdEmail, secondCreatedEmail],
    };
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
      where: {
        id: {
          in: [
            brandA,
            brandB,
            ...(extraBrandId === undefined ? [] : [extraBrandId]),
          ],
        },
      },
    });
    await app.close();
  });

  async function loginAs(
    email: string,
    name: string,
    role: 'ADMIN' | 'MARKETING',
    brandId: string | null,
  ): Promise<ReturnType<typeof request.agent>> {
    const agent = request.agent(app.getHttpServer());
    await seedUserAndLogin(agent, app, { email, name, role, brandId });
    return agent;
  }

  it('scopes MARKETING to its brand and blocks cross-brand resources', async () => {
    const admin = await loginAs(adminEmail, 'Admin RBAC', 'ADMIN', null);
    const marketing = await loginAs(
      marketingEmail,
      'Marketing RBAC',
      'MARKETING',
      brandA,
    );

    // Solo ve su marca; no puede consultar ni mutar la otra.
    const visible = await marketing.get('/api/brands').expect(200);
    expect(
      (visible.body.brands as Array<{ id: string }>).map((brand) => brand.id),
    ).toEqual([brandA]);
    await marketing.get(`/api/brands/${brandB}`).expect(403);
    await marketing.post('/api/brands').send({ name: 'Intrusa' }).expect(403);
    await marketing
      .patch(`/api/brands/${brandA}`)
      .send({ name: 'Renombrada' })
      .expect(403);
    await marketing.delete(`/api/brands/${brandA}`).expect(403);

    // Cuentas: lectura de su marca, mutaciones solo ADMIN y sin cruzar marcas.
    await marketing.get(`/api/brands/${brandA}/accounts`).expect(200);
    await marketing.get(`/api/brands/${brandB}/accounts`).expect(403);
    await marketing
      .post(`/api/brands/${brandA}/accounts`)
      .send({
        platform: 'LINKEDIN',
        accountName: 'Cuenta intrusa',
        externalAccountId: '123',
        accessToken: 'fake-token',
      })
      .expect(403);
    await marketing
      .get(`/api/brands/${brandA}/accounts/meta/oauth/start`)
      .expect(403);

    // Publicaciones, analytics, uploads y generación no aceptan otra marca.
    await marketing
      .post('/api/publications')
      .send({
        brandId: brandB,
        copy: 'Intrusa',
        mediaUrl: 'https://postly.test/x.jpg',
      })
      .expect(403);
    await marketing
      .get(`/api/publications?brandId=${brandB}`)
      .expect(403);
    await marketing.get('/api/publications').expect(200);
    await marketing
      .get(`/api/analytics/summary?brandId=${brandB}`)
      .expect(403);
    await marketing
      .post('/api/analytics/insights')
      .send({ brandId: brandB })
      .expect(403);
    await marketing
      .post(`/api/uploads?kind=publication-media&brandId=${brandB}`)
      .attach('file', PNG, { filename: 'x.png', contentType: 'image/png' })
      .expect(403);
    await marketing
      .post('/api/v1/generations/text')
      .send({ brandId: brandB, mode: 'IDEAS', prompt: 'Intrusa' })
      .expect(403);

    // El ADMIN global sí puede ver y crear marcas.
    const all = await admin.get('/api/brands').expect(200);
    expect(
      (all.body.brands as Array<{ id: string }>).map((brand) => brand.id),
    ).toEqual(expect.arrayContaining([brandA, brandB]));

    // Tampoco puede leer por id una publicación de otra marca.
    const foreign = await admin
      .post('/api/publications')
      .send({
        brandId: brandB,
        copy: 'Publicación de B',
        mediaUrl: 'https://postly.test/b.jpg',
      })
      .expect(201);
    await marketing
      .get(`/api/publications/${foreign.body.id}`)
      .expect(403);
    const extra = await admin
      .post('/api/brands')
      .send({ name: 'Marca C' })
      .expect(201);
    extraBrandId = extra.body.brand.id as string;
  });

  it('keeps ADMIN global and only assigns a brand to MARKETING', async () => {
    const admin = await loginAs(adminEmail, 'Admin global', 'ADMIN', null);

    // Aunque el cliente envíe brandId, un ADMIN nace global.
    const createdAdmin = await admin
      .post('/api/users')
      .send({
        email: createdEmail,
        name: 'Admin creado',
        password: 'secreto-123',
        role: 'ADMIN',
        brandId: brandA,
      })
      .expect(201);
    expect(createdAdmin.body.user.brandId).toBeNull();

    const createdMarketing = await admin
      .post('/api/users')
      .send({
        email: secondCreatedEmail,
        name: 'Marketing creado',
        password: 'secreto-123',
        role: 'MARKETING',
        brandId: brandA,
      })
      .expect(201);
    expect(createdMarketing.body.user.brandId).toBe(brandA);
    const marketingId = createdMarketing.body.user.id as string;

    // Promover a ADMIN limpia la marca y no permite volver a asignarla.
    const promoted = await admin
      .patch(`/api/users/${marketingId}`)
      .send({ role: 'ADMIN' })
      .expect(200);
    expect(promoted.body.user).toMatchObject({
      role: 'ADMIN',
      brandId: null,
    });
    await admin
      .patch(`/api/users/${marketingId}`)
      .send({ brandId: brandA })
      .expect(403);

    // Degradar a MARKETING exige una marca.
    await admin
      .patch(`/api/users/${marketingId}`)
      .send({ role: 'MARKETING' })
      .expect(403);
    const demoted = await admin
      .patch(`/api/users/${marketingId}`)
      .send({ role: 'MARKETING', brandId: brandB })
      .expect(200);
    expect(demoted.body.user).toMatchObject({
      role: 'MARKETING',
      brandId: brandB,
    });
  });
});
