'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { AppShell } from '@/components/AppShell';
import { apiFetch, getToken } from '@/lib/api';
import {
  Users,
  ShoppingCart,
  FileText,
  Bot,
  Workflow,
  RefreshCw,
  ArrowUpRight,
  TrendingUp,
  TrendingDown,
  Clock,
  AlertCircle,
} from 'lucide-react';

const SuppliersChart = dynamic(
  () => import('@/components/SuppliersChart').then((m) => m.SuppliersChart),
  { ssr: false, loading: () => <div className="h-[240px] animate-pulse bg-gray-100 rounded-lg" /> },
);

type DateRange = 'today' | '7d' | '30d' | '90d' | 'all';

interface DashboardOverview {
  range: DateRange;
  metrics: {
    suppliersCount: number;
    purchaseRequestsCount: number;
    quotationsCount: number;
    aiExecutionsCount: number;
    workflowsCount: number;
  };
  trends: {
    suppliersCount: number | null;
    purchaseRequestsCount: number | null;
    quotationsCount: number | null;
    aiExecutionsCount: number | null;
    workflowsCount: number | null;
  };
  recentRequests: Array<{
    id: string;
    title: string;
    status: string;
    budget: number;
    currency: string;
    createdAt: string;
  }>;
  recentExecutions: Array<{
    id: string;
    agentType: string;
    status: string;
    durationMs: number | null;
    createdAt: string;
  }>;
  suppliersByCountry: Array<{ country: string; count: number }>;
  requestsByStatus: Array<{ status: string; count: number }>;
}

const statusColors: Record<string, string> = {
  DRAFT: 'bg-gray-100 text-gray-700',
  OPEN: 'bg-primary/10 text-primary',
  RESEARCHING: 'bg-warning/15 text-warning',
  QUOTED: 'bg-teal/15 text-teal',
  ANALYZING: 'bg-primary/15 text-navy',
  COMPLETED: 'bg-success/15 text-success',
  ARCHIVED: 'bg-gray-100 text-muted',
  PENDING: 'bg-gray-100 text-gray-700',
  RUNNING: 'bg-primary/10 text-primary',
  FAILED: 'bg-danger/15 text-danger',
  CANCELLED: 'bg-gray-100 text-muted',
};

function formatCurrency(amount: number, currency: string, locale: string) {
  try {
    return new Intl.NumberFormat(locale === 'ar' ? 'ar-SA' : 'en-US', {
      style: 'currency',
      currency: currency || 'USD',
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${amount.toLocaleString()} ${currency}`;
  }
}

export default function DashboardPage() {
  const t = useTranslations();
  const locale = useLocale();
  const [range, setRange] = useState<DateRange>('30d');

  const { data, isLoading, isFetching, error, refetch, dataUpdatedAt } = useQuery({
    queryKey: ['dashboard-overview', range],
    queryFn: () => apiFetch<DashboardOverview>(`/dashboard/overview?range=${range}`),
    enabled: Boolean(getToken()),
  });

  const cards = [
    {
      key: 'suppliersCount',
      label: t('dashboard.totalSuppliers'),
      desc: t('dashboard.totalSuppliersDesc'),
      value: data?.metrics.suppliersCount,
      trend: data?.trends?.suppliersCount ?? null,
      href: '/suppliers',
      icon: Users,
    },
    {
      key: 'purchaseRequestsCount',
      label: t('dashboard.purchaseRequests'),
      desc: t('dashboard.purchaseRequestsDesc'),
      value: data?.metrics.purchaseRequestsCount,
      trend: data?.trends?.purchaseRequestsCount ?? null,
      href: '/purchase-requests',
      icon: ShoppingCart,
    },
    {
      key: 'quotationsCount',
      label: t('dashboard.quotations'),
      desc: t('dashboard.quotationsDesc'),
      value: data?.metrics.quotationsCount,
      trend: data?.trends?.quotationsCount ?? null,
      href: '/analysis',
      icon: FileText,
    },
    {
      key: 'aiExecutionsCount',
      label: t('dashboard.aiAgents'),
      desc: t('dashboard.aiAgentsDesc'),
      value: data?.metrics.aiExecutionsCount,
      trend: data?.trends?.aiExecutionsCount ?? null,
      href: '/assistant',
      icon: Bot,
    },
    {
      key: 'workflowsCount',
      label: t('dashboard.automations'),
      desc: t('dashboard.automationsDesc'),
      value: data?.metrics.workflowsCount,
      trend: data?.trends?.workflowsCount ?? null,
      href: '/automation',
      icon: Workflow,
    },
  ];

  const ranges: Array<{ value: DateRange; label: string }> = [
    { value: 'today', label: t('dashboard.ranges.today') },
    { value: '7d', label: t('dashboard.ranges.7d') },
    { value: '30d', label: t('dashboard.ranges.30d') },
    { value: '90d', label: t('dashboard.ranges.90d') },
    { value: 'all', label: t('dashboard.ranges.all') },
  ];

  const totalStatusCount =
    data?.requestsByStatus?.reduce((acc, item) => acc + item.count, 0) ?? 0;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header & Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-navy">{t('nav.dashboard')}</h2>
            {dataUpdatedAt > 0 && (
              <p className="text-xs text-muted mt-0.5 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {t('dashboard.lastUpdated')}:{' '}
                  {new Date(dataUpdatedAt).toLocaleTimeString(locale === 'ar' ? 'ar-SA' : 'en-US')}
                </span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-gray-200 bg-surface p-1">
              {ranges.map((r) => (
                <button
                  key={r.value}
                  onClick={() => setRange(r.value)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    range === r.value
                      ? 'bg-[#064A9B] text-white'
                      : 'text-muted hover:text-navy hover:bg-gray-50'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <button
              onClick={() => refetch()}
              disabled={isFetching}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 bg-surface text-xs font-medium text-navy hover:bg-gray-50 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              <span>{t('dashboard.refresh')}</span>
            </button>
          </div>
        </div>

        {/* Error State */}
        {error && (
          <div className="p-4 rounded-xl bg-danger/10 border border-danger/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-danger text-sm">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>
                {t('common.error')} — {(error as Error).message}
              </span>
            </div>
            <button
              onClick={() => refetch()}
              className="px-3 py-1.5 rounded-lg bg-danger text-white text-xs font-medium hover:bg-danger/90 transition-colors self-start sm:self-auto"
            >
              {t('dashboard.retry')}
            </button>
          </div>
        )}

        {/* KPI Cards */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="bg-surface p-4 rounded-xl border border-gray-200 h-28 animate-pulse"
              />
            ))}
          </div>
        ) : !error && data ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {cards.map((c) => {
              const Icon = c.icon;
              return (
                <Link
                  key={c.key}
                  href={c.href}
                  className="group bg-surface p-4 rounded-xl border border-gray-200 hover:border-[#064A9B]/40 hover:shadow-sm transition-all flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="w-10 h-10 rounded-lg bg-[#064A9B]/10 text-[#064A9B] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-muted opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>

                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-2xl font-bold text-navy">
                        {(c.value ?? 0).toLocaleString(locale === 'ar' ? 'ar-SA' : 'en-US')}
                      </p>
                      {c.trend !== null && (
                        <span
                          className={`inline-flex items-center gap-0.5 text-xs font-semibold ${
                            c.trend >= 0 ? 'text-teal' : 'text-danger'
                          }`}
                        >
                          {c.trend >= 0 ? (
                            <TrendingUp className="w-3.5 h-3.5" />
                          ) : (
                            <TrendingDown className="w-3.5 h-3.5" />
                          )}
                          {c.trend > 0 ? `+${c.trend}%` : `${c.trend}%`}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-ink mt-1">{c.label}</p>
                    <p className="text-[11px] text-muted mt-0.5 line-clamp-1">{c.desc}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : null}

        {/* Charts Row */}
        {!error && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-surface p-5 rounded-xl border border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-navy">{t('dashboard.supplierDistribution')}</h3>
                <Link
                  href="/suppliers"
                  className="text-xs font-medium text-[#064A9B] hover:underline"
                >
                  {t('dashboard.viewAll')}
                </Link>
              </div>
              <div className="h-64">
                {isLoading ? (
                  <div className="h-full animate-pulse bg-gray-100 rounded-lg" />
                ) : data?.suppliersByCountry?.length ? (
                  <SuppliersChart
                    data={data.suppliersByCountry}
                    countLabel={t('dashboard.totalSuppliers')}
                  />
                ) : (
                  <div className="h-full flex items-center justify-center text-sm text-muted">
                    {t('common.empty')}
                  </div>
                )}
              </div>
            </div>

            <div className="bg-surface p-5 rounded-xl border border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-navy">{t('dashboard.requestsByStatus')}</h3>
                <Link
                  href="/purchase-requests"
                  className="text-xs font-medium text-[#064A9B] hover:underline"
                >
                  {t('dashboard.viewAll')}
                </Link>
              </div>
              {isLoading ? (
                <div className="h-64 animate-pulse bg-gray-100 rounded-lg" />
              ) : data?.requestsByStatus?.length ? (
                <div className="space-y-3 pt-2">
                  {data.requestsByStatus.map((item) => {
                    const pct =
                      totalStatusCount > 0
                        ? Math.round((item.count / totalStatusCount) * 100)
                        : 0;
                    return (
                      <div key={item.status} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-ink">
                            {t(`dashboard.statuses.${item.status}`)}
                          </span>
                          <span className="text-muted">
                            {item.count.toLocaleString(locale === 'ar' ? 'ar-SA' : 'en-US')} ({pct}%)
                          </span>
                        </div>
                        <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#064A9B] rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="h-64 flex items-center justify-center text-sm text-muted">
                  {t('common.empty')}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Recent Requests & Recent AI Activity */}
        {!error && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-surface p-5 rounded-xl border border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-navy">{t('dashboard.recentRequests')}</h3>
                <Link
                  href="/purchase-requests"
                  className="text-xs font-medium text-[#064A9B] hover:underline"
                >
                  {t('dashboard.viewAll')}
                </Link>
              </div>
              <div className="space-y-3">
                {isLoading ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="h-14 animate-pulse bg-gray-100 rounded-lg" />
                  ))
                ) : data?.recentRequests?.length ? (
                  data.recentRequests.map((req) => (
                    <Link
                      key={req.id}
                      href="/purchase-requests"
                      className="p-3 rounded-lg border border-gray-100 hover:border-[#064A9B]/30 hover:bg-bg/50 transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-navy truncate">{req.title}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                              statusColors[req.status] || 'bg-gray-100 text-gray-700'
                            }`}
                          >
                            {t(`dashboard.statuses.${req.status}`)}
                          </span>
                          <span className="text-[11px] text-muted">
                            {new Date(req.createdAt).toLocaleDateString(
                              locale === 'ar' ? 'ar-SA' : 'en-US',
                            )}
                          </span>
                        </div>
                      </div>
                      <span className="text-sm font-semibold text-teal shrink-0">
                        {formatCurrency(req.budget, req.currency, locale)}
                      </span>
                    </Link>
                  ))
                ) : (
                  <div className="py-12 text-center text-sm text-muted">{t('common.empty')}</div>
                )}
              </div>
            </div>

            <div className="bg-surface p-5 rounded-xl border border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-navy">{t('dashboard.recentAiActivity')}</h3>
                <Link
                  href="/activity"
                  className="text-xs font-medium text-[#064A9B] hover:underline"
                >
                  {t('dashboard.viewAll')}
                </Link>
              </div>
              <div className="space-y-3">
                {isLoading ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="h-14 animate-pulse bg-gray-100 rounded-lg" />
                  ))
                ) : data?.recentExecutions?.length ? (
                  data.recentExecutions.map((exec) => (
                    <Link
                      key={exec.id}
                      href="/activity"
                      className="p-3 rounded-lg border border-gray-100 hover:border-[#064A9B]/30 hover:bg-bg/50 transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-navy truncate">
                          {t(`dashboard.agentTypes.${exec.agentType}`)}
                        </p>
                        <p className="text-[11px] text-muted mt-0.5">
                          {new Date(exec.createdAt).toLocaleString(
                            locale === 'ar' ? 'ar-SA' : 'en-US',
                          )}
                          {exec.durationMs != null ? ` · ${(exec.durationMs / 1000).toFixed(1)}s` : ''}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${
                          statusColors[exec.status] || 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {t(`dashboard.statuses.${exec.status}`)}
                      </span>
                    </Link>
                  ))
                ) : (
                  <div className="py-12 text-center text-sm text-muted">{t('common.empty')}</div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
