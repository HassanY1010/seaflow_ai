import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      include: {
        memberships: {
          include: { organization: true },
        },
      },
    });

    if (!user || !user.passwordHash || !user.isActive) {
      throw new UnauthorizedException('بيانات الدخول غير صحيحة');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('بيانات الدخول غير صحيحة');
    }

    const membership = user.memberships[0];
    if (!membership) {
      throw new UnauthorizedException('المستخدم غير مرتبط بأي مؤسسة');
    }

    const accessToken = await this.jwtService.signAsync(
      { sub: user.id, email: user.email, orgId: membership.organizationId },
      { secret: process.env.JWT_SECRET || 'seaflow-dev-secret-change-in-production', expiresIn: '7d' },
    );

    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        locale: user.locale,
        role: membership.role,
        organizationId: membership.organizationId,
        organizationName: membership.organization.name,
      },
    };
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        memberships: {
          include: { organization: true },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('المستخدم غير موجود');
    }

    const membership = user.memberships[0];
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      locale: user.locale,
      role: membership?.role,
      organizationId: membership?.organizationId,
      organizationName: membership?.organization.name,
    };
  }
}
