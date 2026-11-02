import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from './../src/app.module.js';
import { PrismaService } from './../src/shared/prisma/prisma.service.js';
import { setupApp } from './../src/setup-app.js';
import { seedUserAndLogin } from './helpers/auth.js';
import { decrypt } from './../src/shared/encryption.js';
import { LinkedInOAuthError } from './../src/shared/errors.js';
import {
  LINKEDIN_OAUTH_CLIENT,
  type LinkedInOAuthClient,
} from './../src/modules/connected-accounts/domain/ports/linkedin-oauth-client.port.js';
import type {
  LinkedInOrganizationAsset,
  LinkedInTokenSet,
} from './../src/modules/connected-accounts/domain/linkedin-oauth.entity.js';

/**
 * OAuth de LinkedIn: start → callback (302) → sesión READY → completar
 * organización → cuenta LINKEDIN_OAUTH cifrada → refresh híbrido y
 * expiración sin refresh token. El cliente HTTP se reemplaza por un fake.
 */
describe('LinkedInOAuth (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let email: string;
  let brandId: string | undefined;
  let refreshCalls: number;
  let refreshTokens: LinkedInTokenSet;

  const ORGANIZATION: LinkedInOrganizationAsset = {
    id: 'org-e2e-1',
    name: 'Alma Quinta E2E',
    vanityName: 'alma-quinta-e2e',
  };

  const ACCESS_TOKEN = 'linkedin-access-e2e';
  const REFRESH_TOKEN = 'linkedin-refresh-e2e';

  const fakeLinkedInClient: LinkedInOAuthClient = {
    buildAuthorizationUrl: (state) =>
      `https://www.linkedin.com/oauth/v2/authorization?client_id=e2e&state=${encodeURIComponent(state)}`,
    buildFrontendUrl: (path) => `http://localhost:3000${path}`,
    exchangeCodeForToken: async (code) => {
      if (code !== 'valid-code') {
        throw new LinkedInOAuthError(
          'LINKEDIN_OAUTH_EXCHANGE_FAILED',
          'Código inválido.',
        );
      }
      return {
        accessToken: ACCESS_TOKEN,
        refreshToken: REFRESH_TOKEN,
        expiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
        refreshTokenExpiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        scope: 'w_organization_social rw_organization_admin',
      };
    },
    refreshAccessToken: async () => {
      refreshCalls += 1;
      return refreshTokens;
    },
    listAdministeredOrganizations: async () => [ORGANIZATION],
    assertOrganizationAccess: async () => {},
  };

  beforeEach(async () => {
    refreshCalls = 0;
    refreshTokens = {
      accessToken: 'linkedin-access-refreshed',
      refreshToken: 'linkedin-refresh-rotated',
      expiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
      refreshTokenExpiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      scope: 'w_organization_social rw_organization_admin',
    };
    email = `e2e-linkedin-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}@postly.test`;
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(LINKEDIN_OAUTH_CLIENT)
      .useValue(fakeLinkedInClient)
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

  async function registerAndCreateBrand(): Promise<ReturnType<typeof request.agent>> {
    const agent = request.agent(app.getHttpServer());
    await seedUserAndLogin(agent, app, { email, name: 'E2E LinkedIn', role: 'ADMIN' });
    const brand = await agent
      .post('/api/brands')
      .send({ name: 'Marca LinkedIn E2E' })
      .expect(201);
    brandId = brand.body.brand.id as string;
    return agent;
  }

  async function connectOrganization(
    agent: ReturnType<typeof request.agent>,
  ): Promise<void> {
    const start = await agent
      .get(`/api/brands/${brandId}/accounts/linkedin/oauth/start`)
      .expect(200);
    const state = new URL(start.body.authorizationUrl as string).searchParams.get(
      'state',
    );
    expect(state).not.toBeNull();

    const callback = await agent
      .get('/api/connected-accounts/linkedin/oauth/callback')
      .query({ code: 'valid-code', state })
      .expect(302);
    const redirectUrl = new URL(callback.headers.location ?? '');
    const sessionId = redirectUrl.searchParams.get('linkedin_session');
    expect(sessionId).not.toBeNull();
    expect(redirectUrl.searchParams.get('linkedin_brand')).toBe(brandId);

    const session = await agent
      .get(`/api/brands/${brandId}/accounts/linkedin/oauth/sessions/${sessionId}`)
      .expect(200);
    expect(session.body).toMatchObject({ status: 'READY' });
    expect(session.body.organizations).toEqual([
      { id: ORGANIZATION.id, name: ORGANIZATION.name, vanityName: ORGANIZATION.vanityName },
    ]);
    expect(session.body).not.toHaveProperty('tokens');

    const complete = await agent
      .post(
        `/api/brands/${brandId}/accounts/linkedin/oauth/sessions/${sessionId}/complete`,
      )
      .send({ organizationId: ORGANIZATION.id })
      .expect(201);
    expect(complete.body.account).toMatchObject({
      platform: 'LINKEDIN',
      authType: 'LINKEDIN_OAUTH',
      externalAccountId: ORGANIZATION.id,
      accountName: ORGANIZATION.name,
      status: 'CONNECTED',
      hasRefreshToken: true,
    });
    expect(complete.body.account).not.toHaveProperty('accessToken');
  }

  it('start requires auth', async () => {
    await request(app.getHttpServer())
      .get('/api/brands/whatever/accounts/linkedin/oauth/start')
      .expect(401);
  });

  it('connects a LinkedIn page, encrypts tokens and does not reuse the state', async () => {
    const agent = await registerAndCreateBrand();

    const start = await agent
      .get(`/api/brands/${brandId}/accounts/linkedin/oauth/start`)
      .expect(200);
    const state = new URL(start.body.authorizationUrl as string).searchParams.get(
      'state',
    );
    const rawSession = await prisma.client.linkedInOAuthSession.findFirst({
      where: { brandId },
      orderBy: { createdAt: 'desc' },
    });
    expect(rawSession?.stateHash).not.toBe(state);

    const callback = await agent
      .get('/api/connected-accounts/linkedin/oauth/callback')
      .query({ code: 'valid-code', state })
      .expect(302);
    const redirectUrl = new URL(callback.headers.location ?? '');
    const sessionId = redirectUrl.searchParams.get('linkedin_session');

    const replay = await agent
      .get('/api/connected-accounts/linkedin/oauth/callback')
      .query({ code: 'valid-code', state })
      .expect(302);
    expect(replay.headers.location).toContain('linkedin_error=expired');

    const session = await agent
      .get(`/api/brands/${brandId}/accounts/linkedin/oauth/sessions/${sessionId}`)
      .expect(200);
    expect(session.body.status).toBe('READY');
    expect(session.body.organizations).toEqual([
      { id: ORGANIZATION.id, name: ORGANIZATION.name, vanityName: ORGANIZATION.vanityName },
    ]);

    await agent
      .post(
        `/api/brands/${brandId}/accounts/linkedin/oauth/sessions/${sessionId}/complete`,
      )
      .send({ organizationId: ORGANIZATION.id })
      .expect(201);

    const account = await prisma.client.connectedAccount.findUniqueOrThrow({
      where: { brandId_platform: { brandId: brandId ?? '', platform: 'LINKEDIN' } },
    });
    expect(account.authType).toBe('LINKEDIN_OAUTH');
    expect(account.accessToken).not.toBe(ACCESS_TOKEN);
    expect(decrypt(account.accessToken ?? '', 'ab'.repeat(32))).toBe(ACCESS_TOKEN);
    expect(account.refreshToken).not.toBe(REFRESH_TOKEN);
    expect(decrypt(account.refreshToken ?? '', 'ab'.repeat(32))).toBe(REFRESH_TOKEN);

    const list = await agent.get(`/api/brands/${brandId}/accounts`).expect(200);
    expect(list.body).toHaveLength(1);
    expect(list.body[0]).not.toHaveProperty('accessToken');
    expect(list.body[0]).not.toHaveProperty('refreshToken');

    await agent
      .delete(`/api/brands/${brandId}/accounts/LINKEDIN`)
      .expect(204);
    await agent
      .delete(`/api/brands/${brandId}/accounts/LINKEDIN`)
      .expect(404);
  });

  it('refreshes the access token automatically when it is close to expiring', async () => {
    const agent = await registerAndCreateBrand();
    await connectOrganization(agent);

    await prisma.client.connectedAccount.update({
      where: { brandId_platform: { brandId: brandId ?? '', platform: 'LINKEDIN' } },
      data: {
        expiresAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
        refreshTokenExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });

    const list = await agent.get(`/api/brands/${brandId}/accounts`).expect(200);
    expect(refreshCalls).toBe(1);
    expect(list.body[0]).toMatchObject({
      status: 'CONNECTED',
      hasRefreshToken: true,
    });

    const account = await prisma.client.connectedAccount.findUniqueOrThrow({
      where: { brandId_platform: { brandId: brandId ?? '', platform: 'LINKEDIN' } },
    });
    expect(decrypt(account.accessToken ?? '', 'ab'.repeat(32))).toBe(
      'linkedin-access-refreshed',
    );
  });

  it('marks the account expired when there is no refresh token and access expired', async () => {
    const agent = await registerAndCreateBrand();
    await connectOrganization(agent);

    await prisma.client.connectedAccount.update({
      where: { brandId_platform: { brandId: brandId ?? '', platform: 'LINKEDIN' } },
      data: {
        refreshToken: null,
        expiresAt: new Date(Date.now() - 1000),
      },
    });

    const list = await agent.get(`/api/brands/${brandId}/accounts`).expect(200);
    expect(refreshCalls).toBe(0);
    expect(list.body[0]).toMatchObject({
      status: 'EXPIRED',
      hasRefreshToken: false,
    });
  });
});

