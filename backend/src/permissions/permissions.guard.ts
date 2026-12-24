import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthenticatedUser } from '../auth/current-user.decorator';
import { PermissionsService } from './permissions.service';

const PERMISSIONS_KEY = 'permissions';

/** The user's role needs at least one of these permissions. */
export const RequirePermission = (...names: string[]) => SetMetadata(PERMISSIONS_KEY, names);

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly permissions: PermissionsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const names = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!names) return true;

    const { user } = context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
    if (user && await this.permissions.roleHasAny(user.role, names)) return true;
    throw new ForbiddenException('This feature is turned off for your role. Contact an administrator.');
  }
}
