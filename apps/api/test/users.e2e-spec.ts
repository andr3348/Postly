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
  });

  afterEach(async () => {
    await prisma.client.user.deleteMany({
      where: { email: { in: [adminEmail, marketingEmail, createdEmail] } },
    });
    await app.close();
  });

  it('requires a session and restricts listing/creating to ADMIN', async () => {
    await request(app.getHttpServer()).get('/api/users').expect(401);

    const marketing = request.agent(app.getHttpServer());
    await seedUserAndLogin(marketing, app, {
      email: marketingEmail,
      name: 'Marketing',
    });

    await marketing.get('/api/users').expect(403);
    await marketing
      .post('/api/users')
      .send({
        email: createdEmail,
        name: 'No permitido',
        password: 'secreto-123',
        role: 'MARKETING',
      })
      .expect(403);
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
      })
      .expect(201);
    expect(created.body.user).toMatchObject({
      email: createdEmail,
      name: 'Nuevo marketing',
      role: 'MARKETING',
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

    await admin
      .post('/api/users')
      .send({
        email: createdEmail,
        name: 'Duplicado',
        password: 'secreto-123',
        role: 'MARKETING',
      })
      .expect(409);
  });
});
