import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from './../src/app.module.js';
import { PrismaService } from './../src/shared/prisma/prisma.service.js';
import { setupApp } from './../src/setup-app.js';
import { seedUserAndLogin } from './helpers/auth.js';

describe('RBAC brands and connected accounts (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminEmail: string;
  let marketingEmail: string;
  let brandId: string;

  beforeEach(async () => {
    const tag = `${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
    adminEmail = `e2e-rbac-admin-${tag}@postly.test`;
    marketingEmail = `e2e-rbac-marketing-${tag}@postly.test`;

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
    if (brandId !== undefined && brandId !== '') {
      await prisma.client.brand.deleteMany({ where: { id: brandId } });
    }
    await prisma.client.user.deleteMany({
      where: { email: { in: [adminEmail, marketingEmail] } },
    });
    await app.close();
  });

  async function loginAs(
    email: string,
    name: string,
    role: 'ADMIN' | 'MARKETING',
  ): Promise<ReturnType<typeof request.agent>> {
    const agent = request.agent(app.getHttpServer());
    await seedUserAndLogin(agent, app, { email, name, role });
    return agent;
  }

  it('keeps brand and account mutations ADMIN-only, reads open to MARKETING', async () => {
    const admin = await loginAs(adminEmail, 'Admin RBAC', 'ADMIN');
    const marketing = await loginAs(
      marketingEmail,
      'Marketing RBAC',
      'MARKETING',
    );

    const created = await admin
      .post('/api/brands')
      .send({ name: 'Marca RBAC' })
      .expect(201);
    brandId = created.body.brand.id as string;

    // Lectura permitida para ambos roles.
    await marketing.get('/api/brands').expect(200);
    await marketing.get(`/api/brands/${brandId}`).expect(200);
    await marketing.get(`/api/brands/${brandId}/accounts`).expect(200);

    // Marketing no puede crear, editar ni borrar marcas.
    await marketing.post('/api/brands').send({ name: 'Intrusa' }).expect(403);
    await marketing
      .patch(`/api/brands/${brandId}`)
      .send({ name: 'Renombrada' })
      .expect(403);
    await marketing.delete(`/api/brands/${brandId}`).expect(403);

    // Marketing tampoco puede conectar, verificar ni desvincular cuentas.
    await marketing
      .post(`/api/brands/${brandId}/accounts`)
      .send({
        platform: 'LINKEDIN',
        accountName: 'Cuenta intrusa',
        externalAccountId: '123',
        accessToken: 'fake-token',
      })
      .expect(403);
    await marketing
      .post(`/api/brands/${brandId}/accounts/verify`)
      .send({
        platform: 'LINKEDIN',
        externalAccountId: '123',
        accessToken: 'fake-token',
      })
      .expect(403);
    await marketing
      .post(`/api/brands/${brandId}/accounts/instagram/from-facebook`)
      .expect(403);
    await marketing
      .delete(`/api/brands/${brandId}/accounts/LINKEDIN`)
      .expect(403);
    await marketing
      .get(`/api/brands/${brandId}/accounts/meta/oauth/start`)
      .expect(403);
    await marketing
      .get(`/api/brands/${brandId}/accounts/linkedin/oauth/start`)
      .expect(403);

    // El ADMIN sí puede editar y borrar la marca.
    const updated = await admin
      .patch(`/api/brands/${brandId}`)
      .send({ name: 'Marca RBAC Editada' })
      .expect(200);
    expect(updated.body.brand.name).toBe('Marca RBAC Editada');
    await admin.delete(`/api/brands/${brandId}`).expect(204);
    brandId = '';
  });
});
