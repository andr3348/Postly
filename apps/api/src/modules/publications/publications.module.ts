import { Module } from '@nestjs/common';
import { PrismaModule } from '../../shared/prisma/prisma.module.js';
import { BrandModule } from '../brand/brand.module.js';
import { PromptTemplatesModule } from '../prompt-templates/prompt-templates.module.js';
import { CreatePublicationUseCase } from './application/create-publication.use-case.js';
import { UpdateDraftUseCase } from './application/update-draft.use-case.js';
import { SubmitPublicationUseCase } from './application/submit-publication.use-case.js';
import { ApprovePublicationUseCase } from './application/approve-publication.use-case.js';
import { PublishNowUseCase } from './application/publish-now.use-case.js';
import { RejectPublicationUseCase } from './application/reject-publication.use-case.js';
import { RetryPublicationUseCase } from './application/retry-publication.use-case.js';
import { GetPublicationUseCase } from './application/get-publication.use-case.js';
import { ListPublicationAuditUseCase } from './application/list-publication-audit.use-case.js';
import { ListRecentAuditUseCase } from './application/list-recent-audit.use-case.js';
import { ListPublicationsUseCase } from './application/list-publications.use-case.js';
import { ListMediaLibraryUseCase } from './application/list-media-library.use-case.js';
import { AddTargetUseCase } from './application/add-target.use-case.js';
import { ListTargetsUseCase } from './application/list-targets.use-case.js';
import { RemoveTargetUseCase } from './application/remove-target.use-case.js';
import { UpdateTargetFormatUseCase } from './application/update-target-format.use-case.js';
import { RecordMetricUseCase } from './application/record-metric.use-case.js';
import { ListMetricsUseCase } from './application/list-metrics.use-case.js';
import { DISPATCH_NOTIFIER } from './domain/ports/dispatch-notifier.port.js';
import { PUBLICATION_AUDIT_REPOSITORY } from './domain/ports/publication-audit.repository.js';
import { PUBLICATIONS_REPOSITORY } from './domain/ports/publications.repository.js';
import { PUBLICATION_METRICS_REPOSITORY } from './domain/ports/publication-metrics.repository.js';
import { PUBLICATION_TARGETS_REPOSITORY } from './domain/ports/publication-targets.repository.js';
import { PUBLICATION_UNIT_OF_WORK } from './domain/ports/publication-unit-of-work.port.js';
import { N8nDispatchWebhookNotifier } from './infrastructure/n8n-dispatch-webhook.notifier.js';
import { PrismaPublicationAuditRepository } from './infrastructure/prisma-publication-audit.repository.js';
import { PrismaPublicationsRepository } from './infrastructure/prisma-publications.repository.js';
import { PrismaPublicationMetricsRepository } from './infrastructure/prisma-publication-metrics.repository.js';
import { PrismaPublicationTargetsRepository } from './infrastructure/prisma-publication-targets.repository.js';
import { PrismaPublicationUnitOfWork } from './infrastructure/prisma-publication-unit-of-work.js';
import { PublicationsController } from './presentation/publications.controller.js';
import { PublicationBrandGuard } from './infrastructure/publication-brand.guard.js';

/**
 * Módulo publications: DRAFT → PENDING_APPROVAL → SCHEDULED (+ rechazo a DRAFT).
 * Importa `BrandModule` solo por el puerto `BRANDS_REPOSITORY` (verificar la
 * marca al crear); la autorización por rol vive en los casos de uso.
 */
@Module({
  imports: [PrismaModule, BrandModule, PromptTemplatesModule],
  controllers: [PublicationsController],
  providers: [
    PublicationBrandGuard,
    CreatePublicationUseCase,
    GetPublicationUseCase,
    ListPublicationAuditUseCase,
    ListRecentAuditUseCase,
    ListPublicationsUseCase,
    ListMediaLibraryUseCase,
    UpdateDraftUseCase,
    SubmitPublicationUseCase,
    ApprovePublicationUseCase,
    PublishNowUseCase,
    RejectPublicationUseCase,
    RetryPublicationUseCase,
    AddTargetUseCase,
    ListTargetsUseCase,
    UpdateTargetFormatUseCase,
    RemoveTargetUseCase,
    RecordMetricUseCase,
    ListMetricsUseCase,
    { provide: DISPATCH_NOTIFIER, useClass: N8nDispatchWebhookNotifier },
    { provide: PUBLICATIONS_REPOSITORY, useClass: PrismaPublicationsRepository },
    { provide: PUBLICATION_AUDIT_REPOSITORY, useClass: PrismaPublicationAuditRepository },
    { provide: PUBLICATION_TARGETS_REPOSITORY, useClass: PrismaPublicationTargetsRepository },
    { provide: PUBLICATION_METRICS_REPOSITORY, useClass: PrismaPublicationMetricsRepository },
    { provide: PUBLICATION_UNIT_OF_WORK, useClass: PrismaPublicationUnitOfWork },
  ],
  // Puertos compartidos con el módulo dispatch (reclamo y reporte n8n) y alta
  // de borradores reusada por el modo agente de generation.
  exports: [
    PUBLICATIONS_REPOSITORY,
    PUBLICATION_TARGETS_REPOSITORY,
    PUBLICATION_METRICS_REPOSITORY,
    CreatePublicationUseCase,
    PUBLICATION_UNIT_OF_WORK,
  ],
})
export class PublicationsModule {}
