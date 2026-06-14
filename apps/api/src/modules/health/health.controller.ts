import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../../prisma/prisma.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async check() {
    let dbStatus = 'disconnected';
    try {
      if (process.env.DATABASE_URL) {
        await this.prisma.$queryRaw`SELECT 1`;
        dbStatus = 'connected';
      } else {
        dbStatus = 'not_configured';
      }
    } catch {
      dbStatus = 'error';
    }

    return {
      status: 'ok',
      service: 'seaflow-api',
      database: dbStatus,
      demoMode: process.env.DEMO_MODE === 'true' || !process.env.OPENAI_API_KEY,
      timestamp: new Date().toISOString(),
    };
  }
}
