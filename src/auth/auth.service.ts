import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { randomUUID } from 'crypto';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { CurrentUserPayload } from '../common/decorators/current-user.decorator';

type TokenUser = { id: string; username: string; email: string };

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private config: ConfigService,
  ) {}

  async validateUser(emailOrUsername: string, password: string) {
    const user = await this.prisma.user.findFirst({
      where: {
        OR: [{ email: emailOrUsername }, { username: emailOrUsername }],
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return user;
  }

  async login(dto: LoginDto) {
    const user = await this.validateUser(dto.emailOrUsername, dto.password);
    const tokens = await this.startSession(user);

    const profile = await this.getUserProfile(user.id);

    return {
      ...tokens,
      user: profile,
    };
  }

  async getUserProfile(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Access denied');
    }

    const [roles, permissions] = await Promise.all([
      this.getUserRoles(userId),
      this.getUserPermissions(userId),
    ]);

    return {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      roles,
      permissions,
    };
  }

  async refresh(refreshToken: string) {
    let payload: any;
    try {
      payload = this.jwt.verify(refreshToken, {
        secret: this.config.get<string>('jwt.refreshSecret'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const session = await this.prisma.session.findUnique({
      where: { id: payload.sid ?? '' },
      include: { user: true },
    });
    if (!session || session.userId !== payload.sub || !session.user.isActive) {
      throw new UnauthorizedException('Access denied');
    }

    return { accessToken: await this.signAccessToken(session.user, session.id) };
  }

  /** Ends this device's session only; other signed-in devices stay signed in. */
  async logout(user: CurrentUserPayload) {
    await this.prisma.session.deleteMany({ where: { id: user.sessionId, userId: user.userId } });
    return { success: true };
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException('New password must be different from the current password');
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Access denied');
    }

    const currentMatches = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!currentMatches) {
      throw new BadRequestException('Current password is incorrect');
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: await bcrypt.hash(dto.newPassword, 10),
        // Sign out every device; this one continues on the new tokens below
        sessions: { deleteMany: {} },
      },
    });

    return { success: true, ...(await this.startSession(user)) };
  }

  async getUserRoles(userId: string) {
    const userRoles = await this.prisma.userRole.findMany({
      where: { userId },
      include: { role: true },
    });
    return userRoles.map((ur) => ur.role.name);
  }

  async getUserPermissions(userId: string) {
    const userRoles = await this.prisma.userRole.findMany({
      where: { userId },
      include: {
        role: {
          include: {
            rolePermissions: { include: { permission: true } },
          },
        },
      },
    });

    const codes = userRoles.flatMap((ur) =>
      ur.role.rolePermissions.map((rp) => rp.permission.code),
    );
    return [...new Set(codes)].sort();
  }

  private signAccessToken(user: TokenUser, sessionId: string) {
    return this.jwt.signAsync(
      { sub: user.id, username: user.username, email: user.email, sid: sessionId },
      {
        secret: this.config.get<string>('jwt.accessSecret'),
        expiresIn: this.config.get<string>('jwt.accessExpiresIn'),
      },
    );
  }

  private async startSession(user: TokenUser) {
    const id = randomUUID();
    const refreshToken = await this.jwt.signAsync(
      { sub: user.id, sid: id },
      {
        secret: this.config.get<string>('jwt.refreshSecret'),
        expiresIn: this.config.get<string>('jwt.refreshExpiresIn'),
      },
    );
    const { exp } = this.jwt.decode(refreshToken) as { exp: number };
    await this.prisma.$transaction([
      this.prisma.session.deleteMany({ where: { userId: user.id, expiresAt: { lt: new Date() } } }),
      this.prisma.session.create({ data: { id, userId: user.id, expiresAt: new Date(exp * 1000) } }),
    ]);
    return { accessToken: await this.signAccessToken(user, id), refreshToken };
  }
}
