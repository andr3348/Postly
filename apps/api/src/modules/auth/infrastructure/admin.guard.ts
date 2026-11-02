import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../../shared/decorators.js';
import {
  USERS_REPOSITORY,
  type UsersRepository,
} from '../domain/ports/users.repository.js';

/**
 * Guard de rol para acciones administrativas (marcas, cuentas y usuarios).
 * Corre después del guard global de JWT, que ya dejó `request.user`
 * verificado contra la sesión.
 *
 * Vuelve a leer el rol/estado actual de la BD: si otro ADMIN degradó o
 * desactivó a este usuario, el JWT viejo (15 min) no le permite continuar.
 */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(
    @Inject(USERS_REPOSITORY) private readonly users: UsersRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<{ user?: AuthenticatedUser }>();
    if (request.user?.role !== 'ADMIN') {
      throw new ForbiddenException(
        'Solo un administrador puede realizar esta acción.',
      );
    }
    const current = await this.users.findById(request.user.userId);
    if (current?.role !== 'ADMIN' || current.isActive !== true) {
      throw new ForbiddenException(
        'Solo un administrador puede realizar esta acción.',
      );
    }
    return true;
  }
}
