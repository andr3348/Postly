import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from './../src/app.module.js';
import { PrismaService } from './../src/shared/prisma/prisma.service.js';
import { setupApp } from './../src/setup-app.js';
import { seedUserAndLogin } from './helpers/auth.js';

describe('Brand visual identity (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let email: string;
  let brandId: string | undefined;

  beforeEach(async () => {
    email = `e2e-brand-visual-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}@postly.test`;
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
    if (brandId !== undefined) {
      await prisma.client.brand.deleteMany({ where: { id: brandId } });
    }
    await prisma.client.user.deleteMany({ where: { email } });
    await app.close();
  });

  it('creates, updates and clears the brand visual identity', async () => {
    const agent = request.agent(app.getHttpServer());
    await seedUserAndLogin(agent, app, {
      email,
      name: 'E2E Brand Visual',
      role: 'ADMIN',
    });

    const created = await agent
      .post('/api/brands')
      .send({
        name: 'Marca Visual',
        brandColors: ['#1E1E1C', '#E4DAC8'],
        visualStyle: 'Fotografía natural con luz suave y espacio para copy.',
      })
      .expect(201);

    brandId = created.body.brand.id as string;
    expect(created.body.brand).toMatchObject({
      brandColors: ['#1E1E1C', '#E4DAC8'],
      visualStyle: 'Fotografía natural con luz suave y espacio para copy.',
    });

    const updated = await agent
      .patch(`/api/brands/${brandId}`)
      .send({
        brandColors: ['#2F6BFF'],
        visualStyle: 'Ilustración editorial.',
      })
      .expect(200);

    expect(updated.body.brand).toMatchObject({
      brandColors: ['#2F6BFF'],
      visualStyle: 'Ilustración editorial.',
    });

    const cleared = await agent
      .patch(`/api/brands/${brandId}`)
      .send({ brandColors: [], visualStyle: null })
      .expect(200);

    expect(cleared.body.brand).toMatchObject({
      brandColors: [],
      visualStyle: null,
    });

    const stored = await prisma.client.brand.findUnique({
      where: { id: brandId },
      select: { brandColors: true, visualStyle: true },
    });
    expect(stored).toEqual({ brandColors: [], visualStyle: null });
  });

  it('rejects invalid brand colors', async () => {
    const agent = request.agent(app.getHttpServer());
    await seedUserAndLogin(agent, app, {
      email,
      name: 'E2E Brand Visual',
      role: 'ADMIN',
    });

    await agent
      .post('/api/brands')
      .send({ name: 'Marca Inválida', brandColors: ['azul'] })
      .expect(400);
  });
});
