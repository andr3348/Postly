import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from './../src/app.module.js';
import { PrismaService } from './../src/shared/prisma/prisma.service.js';
import { setupApp } from './../src/setup-app.js';
import { seedUserAndLogin } from './helpers/auth.js';

/**
 * Plantillas de prompt por marca: defaults al crear marca, CRUD y aislamiento
 * entre marcas para usuarios con acceso limitado.
 */
describe('Prompt templates (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const createdBrandIds: string[] = [];
  const emails: string[] = [];

  beforeEach(async () => {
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
    if (createdBrandIds.length > 0) {
      await prisma.client.brand.deleteMany({
        where: { id: { in: createdBrandIds } },
      });
    }
    await prisma.client.user.deleteMany({ where: { email: { in: emails } } });
    createdBrandIds.length = 0;
    emails.length = 0;
    await app.close();
  });

  function newEmail(prefix: string): string {
    const email = `e2e-prompt-${prefix}-${Date.now()}-${Math.floor(
      Math.random() * 1_000_000,
    )}@postly.test`;
    emails.push(email);
    return email;
  }

  async function createBrand(
    agent: ReturnType<typeof request.agent>,
    name: string,
  ): Promise<string> {
    const response = await agent
      .post('/api/brands')
      .send({ name })
      .expect(201);
    const brandId = response.body.brand.id as string;
    createdBrandIds.push(brandId);
    return brandId;
  }

  it('crea 5 plantillas base al dar de alta una marca', async () => {
    const agent = request.agent(app.getHttpServer());
    const email = newEmail('defaults');
    await seedUserAndLogin(agent, app, {
      email,
      name: 'E2E Prompts',
      role: 'ADMIN',
    });

    const brandId = await createBrand(agent, 'Marca Prompts');

    const response = await agent
      .get('/api/v1/prompt-templates')
      .query({ brandId })
      .expect(200);

    expect(response.body).toHaveLength(5);
    expect(response.body.map((item: { category: string }) => item.category)).toEqual([
      'Lanzamiento',
      'Promoción',
      'Educativo',
      'Testimonio',
      'Evento',
    ]);
    expect(response.body[0]).toMatchObject({
      brandId,
      name: 'Lanzamiento de producto o servicio',
      isActive: true,
    });
  });

  it('permite crear, editar y eliminar plantillas', async () => {
    const agent = request.agent(app.getHttpServer());
    const email = newEmail('crud');
    await seedUserAndLogin(agent, app, {
      email,
      name: 'E2E Prompts',
      role: 'ADMIN',
    });

    const brandId = await createBrand(agent, 'Marca CRUD');

    const created = await agent
      .post('/api/v1/prompt-templates')
      .send({
        brandId,
        name: 'Campaña de invierno',
        category: 'Promoción',
        textPrompt: 'Comunica la campaña con un beneficio claro.',
        mediaPrompt: 'Producto en un ambiente invernal.',
        defaultFormat: 'FEED',
        defaultMediaType: 'IMAGE',
      })
      .expect(201);

    expect(created.body).toMatchObject({
      brandId,
      name: 'Campaña de invierno',
      isActive: true,
    });

    const updated = await agent
      .patch(`/api/v1/prompt-templates/${created.body.id as string}`)
      .send({
        name: 'Campaña de invierno 2026',
        isActive: false,
        description: null,
        defaultPlatform: null,
        defaultFormat: null,
        defaultMediaType: null,
      })
      .expect(200);

    expect(updated.body).toMatchObject({
      name: 'Campaña de invierno 2026',
      isActive: false,
      description: null,
      defaultPlatform: null,
      defaultFormat: null,
      defaultMediaType: null,
    });

    await agent
      .delete(`/api/v1/prompt-templates/${created.body.id as string}`)
      .expect(204);

    const list = await agent
      .get('/api/v1/prompt-templates')
      .query({ brandId })
      .expect(200);
    expect(
      list.body.some(
        (item: { id: string }) => item.id === created.body.id,
      ),
    ).toBe(false);
  });

  it('guarda promptTemplateId en la publicación creada', async () => {
    const agent = request.agent(app.getHttpServer());
    const email = newEmail('publication');
    await seedUserAndLogin(agent, app, {
      email,
      name: 'E2E Prompts',
      role: 'ADMIN',
    });

    const brandId = await createBrand(agent, 'Marca Publicación');
    const templates = await agent
      .get('/api/v1/prompt-templates')
      .query({ brandId })
      .expect(200);
    const templateId = templates.body[0].id as string;

    const created = await agent
      .post('/api/publications')
      .send({
        brandId,
        copy: 'Copy con plantilla',
        mediaUrl: 'https://postly.test/template.jpg',
        promptTemplateId: templateId,
      })
      .expect(201);

    expect(created.body.promptTemplateId).toBe(templateId);

    const stored = await prisma.client.publication.findUnique({
      where: { id: created.body.id as string },
      select: { promptTemplateId: true },
    });
    expect(stored?.promptTemplateId).toBe(templateId);
  });

  it('rechaza plantillas inactivas o de otra marca al generar', async () => {
    const agent = request.agent(app.getHttpServer());
    const email = newEmail('generation');
    await seedUserAndLogin(agent, app, {
      email,
      name: 'E2E Prompts',
      role: 'ADMIN',
    });

    const brandA = await createBrand(agent, 'Marca Prompts A');
    const brandB = await createBrand(agent, 'Marca Prompts B');

    const templatesA = await agent
      .get('/api/v1/prompt-templates')
      .query({ brandId: brandA })
      .expect(200);
    const inactiveId = templatesA.body[0].id as string;
    await agent
      .patch(`/api/v1/prompt-templates/${inactiveId}`)
      .send({ isActive: false })
      .expect(200);

    await agent
      .post('/api/v1/generations/copy')
      .send({
        brandId: brandA,
        prompt: 'Brief',
        templateId: inactiveId,
      })
      .expect(404);

    const templatesB = await agent
      .get('/api/v1/prompt-templates')
      .query({ brandId: brandB })
      .expect(200);
    const foreignId = templatesB.body[0].id as string;

    await agent
      .post('/api/v1/generations/copy')
      .send({
        brandId: brandA,
        prompt: 'Brief',
        templateId: foreignId,
      })
      .expect(404);

    // Un id ajeno/borrado no debe romper el alta del DRAFT ya generado.
    const publication = await agent
      .post('/api/publications')
      .send({
        brandId: brandA,
        copy: 'Copy sin plantilla válida',
        mediaUrl: 'https://postly.test/fallback.jpg',
        promptTemplateId: foreignId,
      })
      .expect(201);
    expect(publication.body.promptTemplateId).toBeNull();
  });

  it('aísla las plantillas por marca para un usuario scoped', async () => {
    const admin = request.agent(app.getHttpServer());
    const adminEmail = newEmail('admin');
    await seedUserAndLogin(admin, app, {
      email: adminEmail,
      name: 'Admin Prompts',
      role: 'ADMIN',
    });

    const brandA = await createBrand(admin, 'Marca A');
    const brandB = await createBrand(admin, 'Marca B');

    const templatesB = await admin
      .get('/api/v1/prompt-templates')
      .query({ brandId: brandB })
      .expect(200);
    const templateBId = templatesB.body[0].id as string;

    const marketing = request.agent(app.getHttpServer());
    const marketingEmail = newEmail('marketing');
    await seedUserAndLogin(marketing, app, {
      email: marketingEmail,
      name: 'Marketing Prompts',
      role: 'MARKETING',
      brandId: brandA,
    });

    await marketing
      .get('/api/v1/prompt-templates')
      .query({ brandId: brandB })
      .expect(403);

    await marketing
      .patch(`/api/v1/prompt-templates/${templateBId}`)
      .send({ name: 'Intento ajeno' })
      .expect(403);

    await marketing
      .delete(`/api/v1/prompt-templates/${templateBId}`)
      .expect(403);
  });
});
