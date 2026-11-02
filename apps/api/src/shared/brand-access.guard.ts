import {
  CanActivate,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { assertBrandAccess } from './brand-access.js';
import type { AuthenticatedUser } from './decorators.js';

interface RequestWithUserAndParams {
  readonly user?: AuthenticatedUser;
  readonly params?: { readonly brandId?: string };
}

/** Rechaza rutas `:brandId` cuando el usuario está scoped a otra marca. */
@Injectable()
export class BrandAccessGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<RequestWithUserAndParams>();
    const brandId = request.params?.brandId;
    if (brandId !== undefined && request.user !== undefined) {
      assertBrandAccess(request.user, brandId);
    }
    return true;
  }
}
