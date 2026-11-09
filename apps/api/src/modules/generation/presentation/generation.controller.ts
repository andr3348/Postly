import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../../shared/decorators.js';
import { assertBrandAccess } from '../../../shared/brand-access.js';
import { GenerateAgentUseCase } from '../application/generate-agent.use-case.js';
import { GenerateMediaUseCase } from '../application/generate-media.use-case.js';
import { GenerateTextUseCase } from '../application/generate-text.use-case.js';
import {
  generateAgentSchema,
  generateCopySchema,
  generateMediaSchema,
  generateTextSchema,
  type GenerateAgentDto,
  type GenerateCopyDto,
  type GenerateMediaDto,
  type GenerateTextDto,
} from './schemas/generation.schema.js';

/**
 * Generación de contenido con IA. Protegida por el guard JWT global.
 * `text`, `copy` y `media` son pasos stateless que prellenan el formulario;
 * `agent` los encadena y persiste el borrador en el backend.
 */
@Controller({ path: 'generations', version: '1' })
export class GenerationController {
  constructor(
    private readonly generateText: GenerateTextUseCase,
    private readonly generateMedia: GenerateMediaUseCase,
    private readonly generateAgent: GenerateAgentUseCase,
  ) {}

  @Post('text')
  @HttpCode(HttpStatus.OK)
  generate(
    @Body({ schema: generateTextSchema }) body: GenerateTextDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    assertBrandAccess(user, body.brandId);
    return this.generateText.execute(body);
  }

  @Post('copy')
  @HttpCode(HttpStatus.OK)
  generateCopy(
    @Body({ schema: generateCopySchema }) body: GenerateCopyDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    assertBrandAccess(user, body.brandId);
    return this.generateText.execute({ ...body, mode: 'COPY' });
  }

  @Post('media')
  @HttpCode(HttpStatus.OK)
  generateMediaOnly(
    @Body({ schema: generateMediaSchema }) body: GenerateMediaDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    assertBrandAccess(user, body.brandId);
    return this.generateMedia.execute(body);
  }

  @Post('agent')
  @HttpCode(HttpStatus.CREATED)
  generateWithAgent(
    @Body({ schema: generateAgentSchema }) body: GenerateAgentDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    assertBrandAccess(user, body.brandId);
    return this.generateAgent.execute({
      requesterId: user.userId,
      ...body,
    });
  }
}
