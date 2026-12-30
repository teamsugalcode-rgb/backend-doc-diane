import { BadRequestException, Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { Pagination, toPaginated } from '../common/pagination';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  private sanitize(user: any) {
    const { passwordHash, ...rest } = user;
    return rest;
  }

  async findAll(pg?: Pagination | null) {
    const args = {
      include: { userRoles: { include: { role: true } } },
      orderBy: { createdAt: 'desc' as const },
    };
    if (!pg) {
      const users = await this.prisma.user.findMany(args);
      return users.map((u) => this.sanitize(u));
    }
    const [users, total] = await Promise.all([
      this.prisma.user.findMany({ ...args, skip: pg.skip, take: pg.take }),
      this.prisma.user.count(),
    ]);
    return toPaginated(users.map((u) => this.sanitize(u)), total, pg);
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: { userRoles: { include: { role: true } } },
    });
    if (!user) throw new NotFoundException('User not found');
    return this.sanitize(user);
  }

  async create(dto: CreateUserDto) {
    const exists = await this.prisma.user.findFirst({
      where: { OR: [{ email: dto.email }, { username: dto.username }] },
    });
    if (exists) throw new ConflictException('Username or email already in use');

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.user.create({
      data: {
        username: dto.username,
        email: dto.email,
        fullName: dto.fullName,
        passwordHash,
        userRoles: dto.roleIds
          ? { create: dto.roleIds.map((roleId) => ({ roleId })) }
          : undefined,
      },
      include: { userRoles: { include: { role: true } } },
    });
    return this.sanitize(user);
  }

  async update(id: string, dto: UpdateUserDto, currentUserId: string) {
    await this.findOne(id);
    if (id === currentUserId && dto.isActive === false) {
      throw new BadRequestException('You cannot deactivate your own account');
    }

    if (dto.email || dto.username) {
      const conflict = await this.prisma.user.findFirst({
        where: {
          id: { not: id },
          OR: [
            ...(dto.email ? [{ email: dto.email }] : []),
            ...(dto.username ? [{ username: dto.username }] : []),
          ],
        },
      });
      if (conflict) throw new ConflictException('Username or email already in use');
    }

    const user = await this.prisma.user.update({
      where: { id },
      data: {
        username: dto.username,
        email: dto.email,
        fullName: dto.fullName,
        isActive: dto.isActive,
        ...(dto.password ? { passwordHash: await bcrypt.hash(dto.password, 10) } : {}),
        // End every session on deactivation or password reset so the user cannot stay signed in
        ...(dto.isActive === false || dto.password ? { sessions: { deleteMany: {} } } : {}),
        userRoles: dto.roleIds
          ? { deleteMany: {}, create: dto.roleIds.map((roleId) => ({ roleId })) }
          : undefined,
      },
      include: { userRoles: { include: { role: true } } },
    });
    return this.sanitize(user);
  }

  async remove(id: string, currentUserId: string) {
    await this.findOne(id);
    if (id === currentUserId) throw new BadRequestException('You cannot remove your own account');
    // Keep users referenced by prescriptions / audit history
    const counts = await Promise.all([
      this.prisma.prescription.count({ where: { createdById: id } }),
      this.prisma.auditLog.count({ where: { userId: id } }),
    ]);
    if (counts.some((c) => c > 0)) {
      await this.prisma.user.update({
        where: { id },
        data: { isActive: false, sessions: { deleteMany: {} } },
      });
      return { success: true, deactivated: true };
    }
    await this.prisma.user.delete({ where: { id } });
    return { success: true, deactivated: false };
  }
}
