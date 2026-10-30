import { Controller, Get, HttpStatus, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { Public } from '../../../shared/decorators.js';
import { HandleLinkedInOAuthCallbackUseCase } from '../application/handle-linkedin-oauth-callback.use-case.js';
import {
  linkedInOAuthCallbackQuerySchema,
  type LinkedInOAuthCallbackQueryDto,
} from './schemas/linkedin-oauth-callback.schema.js';

/**
 * Callback público: el navegador vuelve desde linkedin.com y puede no traer
 * JWT vigente. La seguridad la da el `state`: aleatorio, hasheado, de un solo
 * uso y con TTL de 10 minutos. Siempre responde 302 al dashboard.
 */
@Controller('connected-accounts/linkedin/oauth')
export class LinkedInOAuthCallbackController {
  constructor(
    private readonly handleLinkedInOAuthCallbackUseCase: HandleLinkedInOAuthCallbackUseCase,
  ) {}

  @Public()
  @Get('callback')
  async callback(
    @Query({ schema: linkedInOAuthCallbackQuerySchema })
    query: LinkedInOAuthCallbackQueryDto,
    @Res() response: Response,
  ): Promise<void> {
    const result = await this.handleLinkedInOAuthCallbackUseCase.execute({
      code: query.code,
      state: query.state,
      error: query.error,
      errorDescription: query.error_description,
    });
    response.redirect(HttpStatus.FOUND, result.redirectUrl);
  }
}
