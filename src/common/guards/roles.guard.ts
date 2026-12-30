import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const needsPermissions = !!requiredPermissions?.length;
    const needsRoles = !!requiredRoles?.length;
    if (!needsPermissions && !needsRoles) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    if (!user) return false;

    // Runs on every request: one query each, because each extra round trip to the database is slow.
    // Inactive accounts lose access at once, not when their token expires.
    const activeUser = { userId: user.userId, user: { isActive: true } };
    if (needsPermissions) {
      const granted = await this.prisma.permission.findFirst({
        where: {
          code: { in: requiredPermissions },
          rolePermissions: { some: { role: { userRoles: { some: activeUser } } } },
        },
        select: { id: true },
      });
      return !!granted;
    }

    const role = await this.prisma.userRole.findFirst({
      where: { ...activeUser, role: { name: { in: requiredRoles } } },
    });
    return !!role;
  }
}
