import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

const SENSITIVE_KEYS = ['password', 'token', 'apikey', 'secret', 'authorization'];

function sanitizeMetadata(meta?: Record<string, unknown>): Prisma.InputJsonValue | undefined {
  if (!meta) return undefined;
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (SENSITIVE_KEYS.some((s) => key.toLowerCase().includes(s))) {
      continue;
    }
    clean[key] = value;
  }
  return clean as Prisma.InputJsonValue;
}

@Injectable()
export class AuditLogService {
  constructor(private readonly prisma: PrismaService) {}

  async record(params: {
    organizationId: string;
    userId?: string;
    action: string;
    entityType: string;
    entityId?: string;
    executionId?: string;
    level?: 'INFO' | 'WARN' | 'ERROR';
    message: string;
    metadata?: Record<string, unknown>;
  }) {
    try {
      return await this.prisma.activityLog.create({
        data: {
          organizationId: params.organizationId,
          userId: params.userId,
          action: params.action,
          entityType: params.entityType,
          entityId: params.entityId,
          executionId: params.executionId,
          level: params.level || 'INFO',
          message: params.message,
          metadata: sanitizeMetadata(params.metadata),
        },
      });
    } catch {
      // Non-critical audit logging should not crash primary business operations
      return null;
    }
  }
}
