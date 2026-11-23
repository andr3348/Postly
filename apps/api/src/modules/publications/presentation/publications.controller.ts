import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../../shared/decorators.js';
import { assertBrandAccess } from '../../../shared/brand-access.js';
import { ForbiddenError } from '../../../shared/errors.js';
import { PublicationBrandGuard } from '../infrastructure/publication-brand.guard.js';
import { CreatePublicationUseCase } from '../application/create-publication.use-case.js';
import { UpdateDraftUseCase } from '../application/update-draft.use-case.js';
import { SubmitPublicationUseCase } from '../application/submit-publication.use-case.js';
import { ApprovePublicationUseCase } from '../application/approve-publication.use-case.js';
import { PublishNowUseCase } from '../application/publish-now.use-case.js';
import { RejectPublicationUseCase } from '../application/reject-publication.use-case.js';
import { RetryPublicationUseCase } from '../application/retry-publication.use-case.js';
import { GetPublicationUseCase } from '../application/get-publication.use-case.js';
import { ListPublicationAuditUseCase } from '../application/list-publication-audit.use-case.js';
import { ListRecentAuditUseCase } from '../application/list-recent-audit.use-case.js';
import { ListPublicationsUseCase } from '../application/list-publications.use-case.js';
import { ListMediaLibraryUseCase } from '../application/list-media-library.use-case.js';
import { AddTargetUseCase } from '../application/add-target.use-case.js';
import { ListTargetsUseCase } from '../application/list-targets.use-case.js';
import { RemoveTargetUseCase } from '../application/remove-target.use-case.js';
import { UpdateTargetFormatUseCase } from '../application/update-target-format.use-case.js';
import { RecordMetricUseCase } from '../application/record-metric.use-case.js';
import { ListMetricsUseCase } from '../application/list-metrics.use-case.js';
import type { TargetPlatform } from '../domain/target.entity.js';
import {
  approvePublicationSchema,
  type ApprovePublicationDto,
  addTargetSchema,
  type AddTargetDto,
  createPublicationSchema,
  type CreatePublicationDto,
  listPublicationsSchema,
  type ListPublicationsDto,
  listAuditSchema,
  type ListAuditDto,
  listPublicationAuditSchema,
  type ListPublicationAuditDto,
  listMediaLibrarySchema,
  type ListMediaLibraryDto,
  recordMetricSchema,
  type RecordMetricDto,
  retryPublicationSchema,
  type RetryPublicationDto,
  targetPlatformSchema,
  updateDraftSchema,
  updateTargetFormatSchema,
  type UpdateDraftDto,
  type UpdateTargetFormatDto,
} from './schemas/publication.schema.js';

/**
 * Controller delgado: valida (Zod), delega al caso de uso y retorna.
 * Todo protegido por el guard global (sin `@Public()`).
 * El `requester` (id + rol) viaja del `@CurrentUser()` al caso de uso,
 * que decide autorización sin conocer HTTP.
 */
@Controller('publications')
@UseGuards(PublicationBrandGuard)
export class PublicationsController {
  constructor(
    private readonly createPublication: CreatePublicationUseCase,
    private readonly getPublication: GetPublicationUseCase,
    private readonly listPublicationAudit: ListPublicationAuditUseCase,
    private readonly listRecentAudit: ListRecentAuditUseCase,
    private readonly listPublications: ListPublicationsUseCase,
    private readonly listMediaLibrary: ListMediaLibraryUseCase,
    private readonly updateDraftUseCase: UpdateDraftUseCase,
    private readonly submitPublication: SubmitPublicationUseCase,
    private readonly approvePublication: ApprovePublicationUseCase,
    private readonly publishNowUseCase: PublishNowUseCase,
    private readonly rejectPublication: RejectPublicationUseCase,
    private readonly retryPublication: RetryPublicationUseCase,
    private readonly addTargetUseCase: AddTargetUseCase,
    private readonly listTargetsUseCase: ListTargetsUseCase,
    private readonly updateTargetFormatUseCase: UpdateTargetFormatUseCase,
    private readonly removeTargetUseCase: RemoveTargetUseCase,
    private readonly recordMetricUseCase: RecordMetricUseCase,
    private readonly listMetricsUseCase: ListMetricsUseCase,
  ) {}

  /** Fuerza la marca del usuario scoped y rechaza un brandId ajeno. */
  private scopedFilters(
    user: AuthenticatedUser,
    query: ListPublicationsDto,
  ): ListPublicationsDto {
    if (user.brandId === null) return query;
    if (query.brandId !== undefined && query.brandId !== user.brandId) {
      throw new ForbiddenError('No tienes acceso a esta marca.');
    }
    return { ...query, brandId: user.brandId };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @Body({ schema: createPublicationSchema }) body: CreatePublicationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    assertBrandAccess(user, body.brandId);
    return this.createPublication.execute({ ...body, userId: user.userId });
  }

  @Get()
  list(
    @Query({ schema: listPublicationsSchema }) query: ListPublicationsDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.listPublications.execute(this.scopedFilters(user, query));
  }

  // Antes de `:id`: si no, "media" se interpretaría como un id y respondería 404.
  @Get('media')
  listMedia(
    @Query({ schema: listMediaLibrarySchema }) query: ListMediaLibraryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    assertBrandAccess(user, query.brandId);
    return this.listMediaLibrary.execute(query);
  }

  // También antes de `:id`: "audit" es una ruta estática.
  @Get('audit')
  listAudit(
    @Query({ schema: listAuditSchema }) query: ListAuditDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.listRecentAudit.execute({
      limit: query.limit,
      requester: {
        id: user.userId,
        role: user.role,
        brandId: user.brandId,
      },
    });
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.getPublication.execute(id);
  }

  @Get(':id/audit')
  findAudit(
    @Param('id') id: string,
    @Query({ schema: listPublicationAuditSchema })
    query: ListPublicationAuditDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.listPublicationAudit.execute({
      publicationId: id,
      requester: {
        id: user.userId,
        role: user.role,
        brandId: user.brandId,
      },
      filters: {
        action: query.action,
        actorUserId: query.actorUserId,
        status: query.status,
      },
    });
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body({ schema: updateDraftSchema }) body: UpdateDraftDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.updateDraftUseCase.execute({
      id,
      requester: { id: user.userId, role: user.role },
      ...body,
    });
  }

  @Post(':id/submit')
  @HttpCode(HttpStatus.OK)
  submit(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.submitPublication.execute({
      id,
      requester: { id: user.userId, role: user.role },
    });
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  approve(
    @Param('id') id: string,
    @Body({ schema: approvePublicationSchema }) body: ApprovePublicationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.approvePublication.execute({
      id,
      scheduledAt: new Date(body.scheduledAt),
      requester: { id: user.userId, role: user.role },
    });
  }

  @Post(':id/publish-now')
  @HttpCode(HttpStatus.ACCEPTED)
  publishNow(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.publishNowUseCase.execute({
      id,
      requester: { id: user.userId, role: user.role },
    });
  }

  @Post(':id/retry')
  @HttpCode(HttpStatus.ACCEPTED)
  retry(
    @Param('id') id: string,
    @Body({ schema: retryPublicationSchema }) body: RetryPublicationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.retryPublication.execute({
      id,
      platforms: body.platforms,
      requester: { id: user.userId, role: user.role },
    });
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  reject(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.rejectPublication.execute({
      id,
      requester: { id: user.userId, role: user.role },
    });
  }

  @Get(':id/targets')
  listTargets(@Param('id') id: string) {
    return this.listTargetsUseCase.execute(id);
  }

  @Post(':id/targets')
  @HttpCode(HttpStatus.CREATED)
  addTarget(
    @Param('id') id: string,
    @Body({ schema: addTargetSchema }) body: AddTargetDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.addTargetUseCase.execute({
      publicationId: id,
      platform: body.platform,
      format: body.format,
      requester: { id: user.userId, role: user.role },
    });
  }

  @Patch(':id/targets/:platform')
  updateTargetFormat(
    @Param('id') id: string,
    @Param('platform', { schema: targetPlatformSchema })
    platform: TargetPlatform,
    @Body({ schema: updateTargetFormatSchema }) body: UpdateTargetFormatDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.updateTargetFormatUseCase.execute({
      publicationId: id,
      platform,
      format: body.format,
      requester: { id: user.userId, role: user.role },
    });
  }

  @Delete(':id/targets/:platform')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeTarget(
    @Param('id') id: string,
    // El pipe valida contra el schema: si llega aquí, es un valor del enum.
    @Param('platform', { schema: targetPlatformSchema })
    platform: TargetPlatform,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    await this.removeTargetUseCase.execute({
      publicationId: id,
      platform,
      requester: { id: user.userId, role: user.role },
    });
  }

  @Get(':id/targets/:platform/metrics')
  listMetrics(
    @Param('id') id: string,
    @Param('platform', { schema: targetPlatformSchema })
    platform: TargetPlatform,
  ) {
    return this.listMetricsUseCase.execute({ publicationId: id, platform });
  }

  @Post(':id/targets/:platform/metrics')
  @HttpCode(HttpStatus.CREATED)
  recordMetric(
    @Param('id') id: string,
    @Param('platform', { schema: targetPlatformSchema })
    platform: TargetPlatform,
    @Body({ schema: recordMetricSchema }) body: RecordMetricDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.recordMetricUseCase.execute({
      publicationId: id,
      platform,
      requester: { id: user.userId, role: user.role },
      snapshot: body,
    });
  }
}
