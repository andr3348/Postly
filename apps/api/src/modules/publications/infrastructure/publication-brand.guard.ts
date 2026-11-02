import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../../../shared/prisma/prisma.service.js';
import type { AuthenticatedUser } from '../../../shared/decorators.js';

interface RequestWithUserAndParams {
  readonly user?: AuthenticatedUser;
  readonly params?: { readonly id?: string };
}

/**
 * Protege rutas `/publications/:id` para que un usuario scoped no pueda
 * leer ni mutar publicaciones de otra marca conociendo el id.
 */
@Injectable()
export class PublicationBrandGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<RequestWithUserAndParams>();
    const user = request.user;
    const id = request.params?.id;
    if (
      user === undefined ||
      user.brandId === null ||
      id === undefined ||
      id === ''
    ) {
      return true;
    }
    const publication = await this.prisma.client.publication.findUnique({
      where: { id },
      select: { brandId: true },
    });
    if (publication !== null && publication.brandId !== user.brandId) {
      throw new ForbiddenException('No tienes acceso a esta publicación.');
    }
    return true;
  }
}
