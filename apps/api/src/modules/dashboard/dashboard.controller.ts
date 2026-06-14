import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '../../common/guards/auth.guard';
import { CurrentUser, RequestUser } from '../../common/decorators/current-user.decorator';
import { PrismaService } from '../../prisma/prisma.service';

@ApiTags('Dashboard')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('overview')
  async getOverview(@CurrentUser() user: RequestUser) {
    const orgId = user.organizationId;

    const [
      suppliersCount,
      purchaseRequestsCount,
      quotationsCount,
      aiExecutionsCount,
      workflowsCount,
      recentRequests,
      recentExecutions,
      suppliersByCountry,
    ] = await Promise.all([
      this.prisma.supplier.count({ where: { organizationId: orgId } }),
      this.prisma.purchaseRequest.count({ where: { organizationId: orgId } }),
      this.prisma.quotation.count({ where: { organizationId: orgId } }),
      this.prisma.aIExecution.count({ where: { organizationId: orgId } }),
      this.prisma.workflowExecution.count({ where: { organizationId: orgId } }),
      this.prisma.purchaseRequest.findMany({
        where: { organizationId: orgId },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      this.prisma.aIExecution.findMany({
        where: { organizationId: orgId },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      this.prisma.supplier.groupBy({
        by: ['country'],
        where: { organizationId: orgId },
        _count: { country: true },
      }),
    ]);

    return {
      metrics: {
        suppliersCount,
        purchaseRequestsCount,
        quotationsCount,
        aiExecutionsCount,
        workflowsCount,
      },
      recentRequests,
      recentExecutions,
      suppliersByCountry: suppliersByCountry.map((item) => ({
        country: item.country,
        count: item._count.country,
      })),
    };
  }

  @Get('activity')
  async getActivity(@CurrentUser() user: RequestUser) {
    return this.prisma.activityLog.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
  }
}
