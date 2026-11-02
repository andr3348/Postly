import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from './../src/app.module.js';
import { PrismaService } from './../src/shared/prisma/prisma.service.js';
import { setupApp } from './../src/setup-app.js';
import { seedUserAndLogin } from './helpers/auth.js';

/**
 * Gestión de cuentas del dashboard: solo ADMIN lista y crea. El alta no
 * inicia sesión como el usuario nuevo: la creación y el login son pasos
 * separados.
 */
describe('Users (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminEmail: string;
  let marketingEmail: string;
  let createdEmail: string;
  let brandId: string;

  beforeEach(async () => {
    const suffix = `${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
    adminEmail = `e2e-admin-${suffix}@postly.test`;
    marketingEmail = `e2e-marketing-${suffix}@postly.test`;
    createdEmail = `e2e-created-${suffix}@postly.test`;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    setupApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    const brand = await prisma.client.brand.create({
      data: { name: `Marca Users ${suffix}`, defaultHashtags: [] },
    });
    brandId = brand.id;
  });

  afterEach(async () => {
    const emails = { in: [adminEmail, marketingEmail, createdEmail] };
    const users = await prisma.client.user.findMany({
      where: { email: emails },
      select: { id: true },
    });
    const ids = users.map((user) => user.id);
    // UserAuditLog usa RESTRICT sobre el usuario afectado: se limpia antes.
    await prisma.client.userAuditLog.deleteMany({
      where: {
        OR: [{ targetUserId: { in: ids } }, { actorUserId: { in: ids } }],
      },
    });
    await prisma.client.user.deleteMany({ where: { email: emails } });
    await prisma.client.brand.deleteMany({ where: { id: brandId } });
    await app.close();
  });

  it('requires a session and restricts listing/creating to ADMIN', async () => {
    await request(app.getHttpServer()).get('/api/users').expect(401);

    const marketing = request.agent(app.getHttpServer());
    await seedUserAndLogin(marketing, app, {
      email: marketingEmail,
      name: 'Marketing',
      brandId,
    });

    await marketing.get('/api/users').expect(403);
    await marketing
      .post('/api/users')
      .send({
        email: createdEmail,
        name: 'No permitido',
        password: 'secreto-123',
        role: 'MARKETING',
        brandId,
      })
      .expect(403);
    await marketing.post('/api/users/any-id/deactivate').send({}).expect(403);
    await marketing.post('/api/users/any-id/reactivate').expect(403);
    await marketing.get('/api/users/any-id/audit').expect(403);
  });

  it('lists and creates users as ADMIN without logging in as the new user', async () => {
    const admin = request.agent(app.getHttpServer());
    await seedUserAndLogin(admin, app, {
      email: adminEmail,
      name: 'Admin',
      role: 'ADMIN',
    });

    const listed = await admin.get('/api/users').expect(200);
    expect(Array.isArray(listed.body.users)).toBe(true);
    expect(
      listed.body.users.some((user: { email: string }) => user.email === adminEmail),
    ).toBe(true);
    expect(listed.body.users[0]).not.toHaveProperty('passwordHash');

    const created = await admin
      .post('/api/users')
      .send({
        email: createdEmail,
        name: 'Nuevo marketing',
        password: 'secreto-123',
        role: 'MARKETING',
        brandId,
      })
      .expect(201);
    expect(created.body.user).toMatchObject({
      email: createdEmail,
      name: 'Nuevo marketing',
      role: 'MARKETING',
      brandId,
    });
    expect(created.body.user).not.toHaveProperty('passwordHash');

    // La sesión del admin no cambia: sigue siendo el mismo usuario.
    const me = await admin.get('/api/auth/me').expect(200);
    expect(me.body.email).toBe(adminEmail);

    // El usuario creado puede iniciar sesión después.
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: createdEmail, password: 'secreto-123' })
      .expect(200);

    const edited = await admin
      .patch(`/api/users/${created.body.user.id}`)
      .send({
        name: 'Marketing editado',
        role: 'ADMIN',
        password: 'nueva-clave-123',
      })
      .expect(200);
    expect(edited.body.user).toMatchObject({
      name: 'Marketing editado',
      role: 'ADMIN',
      brandId: null,
    });
    // Un ADMIN es global: no se le puede asignar una marca.
    await admin
      .patch(`/api/users/${created.body.user.id}`)
      .send({ brandId })
      .expect(403);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: createdEmail, password: 'nueva-clave-123' })
      .expect(200);

    await admin
      .post('/api/users')
      .send({
        email: createdEmail,
        name: 'Duplicado',
        password: 'secreto-123',
        role: 'MARKETING',
        brandId,
      })
      .expect(409);
  });

  it('deactivates and reactivates a user, auditing who did it', async () => {
    const admin = request.agent(app.getHttpServer());
    const adminUser = await seedUserAndLogin(admin, app, {
      email: adminEmail,
      name: 'Admin',
      role: 'ADMIN',
    });
    const created = await admin
      .post('/api/users')
      .send({
        email: createdEmail,
        name: 'Marketing temporal',
        password: 'secreto-123',
        role: 'MARKETING',
        brandId,
      })
      .expect(201);
    const targetId = created.body.user.id as string;

    const target = request.agent(app.getHttpServer());
    await target
      .post('/api/auth/login')
      .send({ email: createdEmail, password: 'secreto-123' })
      .expect(200);

    const deactivated = await admin
      .post(`/api/users/${targetId}/deactivate`)
      .send({ reason: 'Baja temporal' })
      .expect(200);
    expect(deactivated.body.user).toMatchObject({
      id: targetId,
      isActive: false,
      deactivatedById: adminUser.id,
    });

    // La sesión existente y cualquier login/refresh posterior quedan cortados.
    await target.get('/api/auth/me').expect(401);
    await target.post('/api/auth/refresh').expect(401);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: createdEmail, password: 'secreto-123' })
      .expect(401);

    const listed = await admin.get('/api/users').expect(200);
    expect(
      listed.body.users.find((user: { id: string }) => user.id === targetId),
    ).toMatchObject({ isActive: false });

    const audit = await admin.get(`/api/users/${targetId}/audit`).expect(200);
    expect(audit.body.events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          action: 'DEACTIVATED',
          actorUserId: adminUser.id,
          reason: 'Baja temporal',
        }),
        expect.objectContaining({ action: 'CREATED', actorUserId: adminUser.id }),
      ]),
    );

    // No se puede reutilizar el correo mientras la cuenta siga existiendo.
    await admin
      .post('/api/users')
      .send({
        email: createdEmail,
        name: 'Duplicado',
        password: 'secreto-123',
        role: 'MARKETING',
        brandId,
      })
      .expect(409);

    const reactivated = await admin
      .post(`/api/users/${targetId}/reactivate`)
      .expect(200);
    expect(reactivated.body.user).toMatchObject({
      id: targetId,
      isActive: true,
      deactivatedAt: null,
      deactivatedById: null,
    });

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: createdEmail, password: 'secreto-123' })
      .expect(200);

    const afterReactivate = await admin
      .get(`/api/users/${targetId}/audit`)
      .expect(200);
    expect(afterReactivate.body.events[0]).toMatchObject({
      action: 'REACTIVATED',
      actorUserId: adminUser.id,
    });
  });

  it('does not allow an admin to deactivate their own account', async () => {
    const admin = request.agent(app.getHttpServer());
    const adminUser = await seedUserAndLogin(admin, app, {
      email: adminEmail,
      name: 'Admin',
      role: 'ADMIN',
    });

    await admin
      .post(`/api/users/${adminUser.id}/deactivate`)
      .send({})
      .expect(403);
  });
});
