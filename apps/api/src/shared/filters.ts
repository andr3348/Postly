import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ConflictException,
  ExceptionFilter,
  ForbiddenException,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  AiGenerationError,
  AiSettingsVerificationError,
  AnalyticsInsightUnavailableError,
  BrandNotFoundError,
  ConnectedAccountNotFoundError,
  EmailAlreadyTakenError,
  ForbiddenError,
  InvalidAccountCredentialsError,
  InvalidCredentialsError,
  InvalidMediaUploadError,
  InvalidPublicationTransitionError,
  InvalidRefreshTokenError,
  InvalidTargetFormatError,
  MediaPromptTooLongError,
  MediaUploadTooLargeError,
  PromptTemplateNotFoundError,
  PublicationNotFoundError,
  PublicationRetryNotAllowedError,
  UserNotFoundError,
  PublicationTargetAlreadyAttachedError,
  PublicationTargetNotFoundError,
  PublicationWithoutTargetsError,
  MissingConnectedAccountError,
  MetaOAuthError,
  LinkedInOAuthError,
  RetryLimitExceededError,
  StaleDispatchAttemptError,
  TargetAlreadyReportedError,
  TargetNotPublishedError,
  InvalidTargetReportError,
  UnsupportedRetryPlatformError,
} from './errors.js';

/**
 * Traduce errores de dominio a HTTP en un solo lugar.
 * Gracias a esto los controllers son delgados: sin try-catch,
 * solo validan (schemas), delegan al caso de uso y retornan.
 */
@Catch(
  EmailAlreadyTakenError,
  InvalidCredentialsError,
  InvalidRefreshTokenError,
  BrandNotFoundError,
  ConnectedAccountNotFoundError,
  UserNotFoundError,
  PromptTemplateNotFoundError,
  PublicationNotFoundError,
  PublicationTargetNotFoundError,
  PublicationTargetAlreadyAttachedError,
  PublicationWithoutTargetsError,
  TargetNotPublishedError,
  InvalidPublicationTransitionError,
  InvalidTargetFormatError,
  InvalidMediaUploadError,
  MediaPromptTooLongError,
  MediaUploadTooLargeError,
  ForbiddenError,
  MissingConnectedAccountError,
  InvalidAccountCredentialsError,
  MetaOAuthError,
  LinkedInOAuthError,
  AiGenerationError,
  AiSettingsVerificationError,
  AnalyticsInsightUnavailableError,
  StaleDispatchAttemptError,
  TargetAlreadyReportedError,
  InvalidTargetReportError,
  PublicationRetryNotAllowedError,
  RetryLimitExceededError,
  UnsupportedRetryPlatformError,
)
export class DomainExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(DomainExceptionFilter.name);

  catch(exception: Error, host: ArgumentsHost): void {
    if (exception instanceof AiGenerationError) {
      const response = host.switchToHttp().getResponse<Response>();
      response.status(exception.httpStatus).json({
        statusCode: exception.httpStatus,
        code: exception.code,
        provider: exception.provider,
        ...(exception.model !== null ? { model: exception.model } : {}),
        message: exception.message,
        retryable: exception.retryable,
      });
      return;
    }
    if (exception instanceof AiSettingsVerificationError) {
      const response = host.switchToHttp().getResponse<Response>();
      response.status(exception.httpStatus).json({
        statusCode: exception.httpStatus,
        code: exception.code,
        provider: exception.provider,
        message: exception.message,
      });
      return;
    }
    if (exception instanceof MetaOAuthError) {
      const response = host.switchToHttp().getResponse<Response>();
      response.status(exception.httpStatus).json({
        statusCode: exception.httpStatus,
        code: exception.code,
        message: exception.message,
      });
      return;
    }
    if (exception instanceof LinkedInOAuthError) {
      const response = host.switchToHttp().getResponse<Response>();
      response.status(exception.httpStatus).json({
        statusCode: exception.httpStatus,
        code: exception.code,
        message: exception.message,
      });
      return;
    }
    if (exception instanceof EmailAlreadyTakenError) {
      throw new ConflictException(exception.message);
    }
    if (exception instanceof PublicationTargetAlreadyAttachedError) {
      throw new ConflictException(exception.message);
    }
    if (
      exception instanceof StaleDispatchAttemptError ||
      exception instanceof TargetAlreadyReportedError ||
      exception instanceof PublicationRetryNotAllowedError ||
      exception instanceof RetryLimitExceededError
    ) {
      throw new ConflictException(exception.message);
    }
    if (
      exception instanceof InvalidTargetReportError ||
      exception instanceof UnsupportedRetryPlatformError ||
      exception instanceof InvalidMediaUploadError ||
      exception instanceof MediaPromptTooLongError
    ) {
      throw new BadRequestException(exception.message);
    }
    if (exception instanceof MediaUploadTooLargeError) {
      throw new PayloadTooLargeException(exception.message);
    }
    if (
      exception instanceof BrandNotFoundError ||
      exception instanceof ConnectedAccountNotFoundError ||
      exception instanceof UserNotFoundError ||
      exception instanceof PublicationNotFoundError ||
      exception instanceof PublicationTargetNotFoundError ||
      exception instanceof PromptTemplateNotFoundError
    ) {
      throw new NotFoundException(exception.message);
    }
    if (
      exception instanceof InvalidPublicationTransitionError ||
      exception instanceof InvalidTargetFormatError ||
      exception instanceof PublicationWithoutTargetsError ||
      exception instanceof TargetNotPublishedError ||
      exception instanceof MissingConnectedAccountError ||
      exception instanceof InvalidAccountCredentialsError
    ) {
      throw new BadRequestException(exception.message);
    }
    if (exception instanceof ForbiddenError) {
      throw new ForbiddenException(exception.message);
    }
    if (exception instanceof AnalyticsInsightUnavailableError) {
      throw new UnprocessableEntityException(exception.message);
    }
    if (
      exception instanceof InvalidCredentialsError ||
      exception instanceof InvalidRefreshTokenError
    ) {
      throw new UnauthorizedException(exception.message);
    }

    // Error de dominio listado en @Catch pero sin traducción explícita: no es
    // un 401. Se registra y se responde 500 sin filtrar detalles internos.
    this.logger.error(
      `[domain-filter] Unhandled ${exception.name}: ${exception.message}`,
      exception.stack,
    );
    throw new InternalServerErrorException('Error interno del servidor');
  }
}
