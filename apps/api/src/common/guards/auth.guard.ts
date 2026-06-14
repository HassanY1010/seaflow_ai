import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('يرجى تسجيل الدخول للمتابعة');
    }

    const token = authHeader.substring(7);
    try {
      const payload = await this.jwtService.verifyAsync(token, {
        secret: process.env.JWT_SECRET || 'seaflow-dev-secret-change-in-production',
      });

      const membership = await this.prisma.organizationMember.findFirst({
        where: { userId: payload.sub },
        include: { user: true },
      });

      if (!membership || !membership.user.isActive) {
        throw new UnauthorizedException('الحساب غير نشط أو غير موجود');
      }

      request.user = {
        id: membership.user.id,
        email: membership.user.email,
        fullName: membership.user.fullName,
        organizationId: membership.organizationId,
        role: membership.role,
      };
      return true;
    } catch {
      throw new UnauthorizedException('جلسة الدخول غير صالحة أو منتهية');
    }
  }
}
