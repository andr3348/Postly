import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../../shared/decorators.js';
import { AdminGuard } from '../../auth/infrastructure/admin.guard.js';
import { BrandAccessGuard } from '../../../shared/brand-access.guard.js';
import { StartLinkedInOAuthUseCase } from '../application/start-linkedin-oauth.use-case.js';
import { GetLinkedInOAuthSessionUseCase } from '../application/get-linkedin-oauth-session.use-case.js';
import { CompleteLinkedInOAuthUseCase } from '../application/complete-linkedin-oauth.use-case.js';
import {
  linkedInOAuthCompleteSchema,
  type LinkedInOAuthCompleteDto,
} from './schemas/linkedin-oauth-complete.schema.js';

/**
 * Rutas autenticadas del OAuth de LinkedIn. El callback vive en su propio
 * controller (`linkedin-oauth-callback.controller.ts`) porque es público.
 */
@Controller('brands/:brandId/accounts/linkedin/oauth')
@UseGuards(BrandAccessGuard, AdminGuard)
export class LinkedInOAuthController {
  constructor(
    private readonly startLinkedInOAuthUseCase: StartLinkedInOAuthUseCase,
    private readonly getLinkedInOAuthSessionUseCase: GetLinkedInOAuthSessionUseCase,
    private readonly completeLinkedInOAuthUseCase: CompleteLinkedInOAuthUseCase,
  ) {}

  /** Devuelve la URL del diálogo de autorización de LinkedIn. */
  @Get('start')
  async start(
    @Param('brandId') brandId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.startLinkedInOAuthUseCase.execute({
      brandId,
      userId: user.userId,
    });
  }

  /** Estado y organizaciones de la sesión (sin tokens). */
  @Get('sessions/:sessionId')
  async getSession(
    @Param('brandId') brandId: string,
    @Param('sessionId') sessionId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.getLinkedInOAuthSessionUseCase.execute({
      brandId,
      userId: user.userId,
      sessionId,
    });
  }

  /** Persiste la organización elegida como cuenta LINKEDIN. */
  @Post('sessions/:sessionId/complete')
  async complete(
    @Param('brandId') brandId: string,
    @Param('sessionId') sessionId: string,
    @Body({ schema: linkedInOAuthCompleteSchema })
    dto: LinkedInOAuthCompleteDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.completeLinkedInOAuthUseCase.execute({
      brandId,
      userId: user.userId,
      sessionId,
      organizationId: dto.organizationId,
    });
  }
}
