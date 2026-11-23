import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from './../src/app.module.js';
import { DISPATCH_NOTIFIER } from './../src/modules/publications/domain/ports/dispatch-notifier.port.js';
import { PrismaService } from './../src/shared/prisma/prisma.service.js';
import { setupApp } from './../src/setup-app.js';
import { seedUserAndLogin } from './helpers/auth.js';
import { createBrandFixture } from './helpers/brands.js';

/**
 * Bitácora de publicaciones: eventos inmutables en cada transición y
 * consulta exclusiva para ADMIN, tanto por publicación como global.
 */
describe('Publication audit (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let email: string;
  let brandId: string;
  let publicationId: string;

  beforeEach(async () => {
    email = `e2e-audit-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}@postly.test`;
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DISPATCH_NOTIFIER)
      .useValue({ notify: async () => {} })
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

  it('records CREATED/SUBMITTED/APPROVED and exposes them to ADMIN only', async () => {
    const agent = request.agent(app.getHttpServer());
    await seedUserAndLogin(agent, app, { email, name: 'E2E Audit' });
    brandId = await createBrandFixture(prisma, 'Marca Auditoría');

    const created = await agent
      .post('/api/publications')
      .send({
        brandId,
        originalPrompt: 'Post auditado',
        title: 'Título auditado',
        copy: 'Copy auditado',
        mediaUrl: 'https://postly.test/audit.jpg',
      })
      .expect(201);
    publicationId = created.body.id as string;

    // MARKETING no puede consultar la bitácora.
    await agent.get(`/api/publications/${publicationId}/audit`).expect(403);
    await agent.get('/api/publications/audit').expect(403);

    await agent
      .post(`/api/publications/${publicationId}/targets`)
      .send({ platform: 'LINKEDIN' })
      .expect(201);
    await agent.post(`/api/publications/${publicationId}/submit`).expect(200);

    // Promover a ADMIN y renovar el JWT (el rol viaja en la cookie).
    await prisma.client.user.update({ where: { email }, data: { role: 'ADMIN' } });
    await agent.post('/api/auth/login').send({ email, password: 'secreto-123' }).expect(200);

    const beforeApprove = await agent
      .get(`/api/publications/${publicationId}/audit`)
      .expect(200);
    expect(beforeApprove.body.map((event: { action: string }) => event.action)).toEqual([
      'CREATED',
      'SUBMITTED',
    ]);
    expect(beforeApprove.body[0]).toMatchObject({
      publicationId,
      publicationTitle: 'Título auditado',
      brandName: 'Marca Auditoría',
      action: 'CREATED',
      fromStatus: null,
      toStatus: 'DRAFT',
      actorUserId: expect.any(String),
      actorName: 'E2E Audit',
    });
    expect(beforeApprove.body[1]).toMatchObject({
      action: 'SUBMITTED',
      fromStatus: 'DRAFT',
      toStatus: 'PENDING_APPROVAL',
    });

    await agent
      .post(`/api/publications/${publicationId}/approve`)
      .send({ scheduledAt: new Date(Date.now() + 86_400_000).toISOString() })
      .expect(200);

    const afterApprove = await agent
      .get(`/api/publications/${publicationId}/audit`)
      .expect(200);
    expect(afterApprove.body.map((event: { action: string }) => event.action)).toEqual([
      'CREATED',
      'SUBMITTED',
      'APPROVED',
    ]);
    expect(afterApprove.body[2]).toMatchObject({
      action: 'APPROVED',
      fromStatus: 'PENDING_APPROVAL',
      toStatus: 'SCHEDULED',
      actorUserId: expect.any(String),
    });

    const onlyApproved = await agent
      .get(`/api/publications/${publicationId}/audit?action=APPROVED`)
      .expect(200);
    expect(onlyApproved.body).toHaveLength(1);
    const onlyScheduled = await agent
      .get(`/api/publications/${publicationId}/audit?status=SCHEDULED`)
      .expect(200);
    expect(onlyScheduled.body).toHaveLength(1);

    // Vista global: solo ADMIN y acotada a su marca cuando corresponde.
    const recent = await agent.get('/api/publications/audit?limit=10').expect(200);
    expect(recent.body.some((event: { publicationId: string }) => event.publicationId === publicationId)).toBe(
      true,
    );

    // 404 en una publicación inexistente.
    await agent.get('/api/publications/missing/audit').expect(404);

    // La bitácora persiste con actor y no se expone escritura.
    const stored = await prisma.client.publicationAuditEvent.findMany({
      where: { publicationId },
      orderBy: { createdAt: 'asc' },
    });
    expect(stored).toHaveLength(3);
    expect(stored[0]?.actorUserId).not.toBeNull();
  });
});
