import { Controller, Get, Param, Patch, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '../../common/guards/auth.guard';
import { CurrentUser, RequestUser } from '../../common/decorators/current-user.decorator';
import { PrismaService } from '../../prisma/prisma.service';

export type DashboardRange = 'today' | '7d' | '30d' | '90d' | 'all';

function getDateBounds(range: DashboardRange): {
  currentFrom: Date | null;
  prevFrom: Date | null;
  prevTo: Date | null;
} {
  const now = new Date();
  if (range === 'all') {
    return { currentFrom: null, prevFrom: null, prevTo: null };
  }

  let currentFrom: Date;
  let durationMs: number;

  if (range === 'today') {
    currentFrom = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    durationMs = 24 * 60 * 60 * 1000;
  } else {
    const days = range === '7d' ? 7 : range === '90d' ? 90 : 30;
    durationMs = days * 24 * 60 * 60 * 1000;
    currentFrom = new Date(now.getTime() - durationMs);
  }

  const prevTo = currentFrom;
  const prevFrom = new Date(currentFrom.getTime() - durationMs);
  return { currentFrom, prevFrom, prevTo };
}

function calcTrend(current: number, previous: number | null): number | null {
  if (previous === null || previous === 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

@ApiTags('Dashboard')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('overview')
  async getOverview(
    @CurrentUser() user: RequestUser,
    @Query('range') rawRange?: string,
  ) {
    const validRanges: DashboardRange[] = ['today', '7d', '30d', '90d', 'all'];
    const range: DashboardRange = validRanges.includes(rawRange as DashboardRange)
      ? (rawRange as DashboardRange)
      : '30d';

    const orgId = user.organizationId;
    const { currentFrom, prevFrom, prevTo } = getDateBounds(range);

    const dateFilter = currentFrom ? { createdAt: { gte: currentFrom } } : {};
    const prevDateFilter =
      prevFrom && prevTo ? { createdAt: { gte: prevFrom, lt: prevTo } } : null;

    const [
      suppliersCount,
      purchaseRequestsCount,
      quotationsCount,
      aiExecutionsCount,
      workflowsCount,
      recentRequests,
      recentExecutions,
      suppliersByCountry,
      requestsByStatus,
    ] = await Promise.all([
      this.prisma.supplier.count({ where: { organizationId: orgId, ...dateFilter } }),
      this.prisma.purchaseRequest.count({ where: { organizationId: orgId, ...dateFilter } }),
      this.prisma.quotation.count({ where: { organizationId: orgId, ...dateFilter } }),
      this.prisma.aIExecution.count({ where: { organizationId: orgId, ...dateFilter } }),
      this.prisma.workflowExecution.count({ where: { organizationId: orgId, ...dateFilter } }),
      this.prisma.purchaseRequest.findMany({
        where: { organizationId: orgId, ...dateFilter },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          title: true,
          status: true,
          budget: true,
          currency: true,
          createdAt: true,
        },
      }),
      this.prisma.aIExecution.findMany({
        where: { organizationId: orgId, ...dateFilter },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          agentType: true,
          status: true,
          durationMs: true,
          startedAt: true,
          completedAt: true,
          createdAt: true,
        },
      }),
      this.prisma.supplier.groupBy({
        by: ['country'],
        where: { organizationId: orgId, ...dateFilter },
        _count: { country: true },
      }),
      this.prisma.purchaseRequest.groupBy({
        by: ['status'],
        where: { organizationId: orgId, ...dateFilter },
        _count: { status: true },
      }),
    ]);

    let trends: {
      suppliersCount: number | null;
      purchaseRequestsCount: number | null;
      quotationsCount: number | null;
      aiExecutionsCount: number | null;
      workflowsCount: number | null;
    } = {
      suppliersCount: null,
      purchaseRequestsCount: null,
      quotationsCount: null,
      aiExecutionsCount: null,
      workflowsCount: null,
    };

    if (prevDateFilter) {
      const [prevSuppliers, prevRequests, prevQuotations, prevAi, prevWorkflows] =
        await Promise.all([
          this.prisma.supplier.count({ where: { organizationId: orgId, ...prevDateFilter } }),
          this.prisma.purchaseRequest.count({ where: { organizationId: orgId, ...prevDateFilter } }),
          this.prisma.quotation.count({ where: { organizationId: orgId, ...prevDateFilter } }),
          this.prisma.aIExecution.count({ where: { organizationId: orgId, ...prevDateFilter } }),
          this.prisma.workflowExecution.count({ where: { organizationId: orgId, ...prevDateFilter } }),
        ]);

      trends = {
        suppliersCount: calcTrend(suppliersCount, prevSuppliers),
        purchaseRequestsCount: calcTrend(purchaseRequestsCount, prevRequests),
        quotationsCount: calcTrend(quotationsCount, prevQuotations),
        aiExecutionsCount: calcTrend(aiExecutionsCount, prevAi),
        workflowsCount: calcTrend(workflowsCount, prevWorkflows),
      };
    }

    return {
      range,
      metrics: {
        suppliersCount,
        purchaseRequestsCount,
        quotationsCount,
        aiExecutionsCount,
        workflowsCount,
      },
      trends,
      recentRequests,
      recentExecutions,
      suppliersByCountry: suppliersByCountry.map((item) => ({
        country: item.country,
        count: item._count.country,
      })),
      requestsByStatus: requestsByStatus.map((item) => ({
        status: item.status,
        count: item._count.status,
      })),
    };
  }

  @Get('activity')
  async getActivity(
    @CurrentUser() user: RequestUser,
    @Query('page') rawPage?: string,
    @Query('limit') rawLimit?: string,
  ) {
    const page = Math.max(1, parseInt(rawPage || '1', 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(rawLimit || '20', 10) || 20));

    return this.prisma.activityLog.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    });
  }

  @Get('notifications')
  async getNotifications(@CurrentUser() user: RequestUser) {
    const orgId = user.organizationId;
    const [items, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: { organizationId: orgId },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          title: true,
          message: true,
          type: true,
          isRead: true,
          createdAt: true,
        },
      }),
      this.prisma.notification.count({
        where: { organizationId: orgId, isRead: false },
      }),
    ]);

    return { items, unreadCount };
  }

  @Patch('notifications/:id/read')
  async markNotificationRead(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
  ) {
    await this.prisma.notification.updateMany({
      where: { id, organizationId: user.organizationId },
      data: { isRead: true },
    });
    return { success: true };
  }
}
