'use client';

import dynamic from 'next/dynamic';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { AppShell } from '@/components/AppShell';
import { apiFetch, getToken } from '@/lib/api';
import { Users, ShoppingCart, FileText, Bot, Workflow } from 'lucide-react';

const SuppliersChart = dynamic(
  () => import('@/components/SuppliersChart').then((m) => m.SuppliersChart),
  { ssr: false, loading: () => <div className="h-[240px] animate-pulse bg-gray-100 rounded-lg" /> },
);

interface DashboardOverview {
  metrics: {
    suppliersCount: number;
    purchaseRequestsCount: number;
    quotationsCount: number;
    aiExecutionsCount: number;
    workflowsCount: number;
  };
  recentRequests: Array<{ id: string; title: string; status: string; budget: number; currency: string }>;
  suppliersByCountry: Array<{ country: string; count: number }>;
}

export default function DashboardPage() {
  const t = useTranslations();
  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard-overview'],
    queryFn: () => apiFetch<DashboardOverview>('/dashboard/overview'),
    enabled: Boolean(getToken()),
  });

  const cards = [
    { label: t('dashboard.totalSuppliers'), value: data?.metrics.suppliersCount ?? 0, icon: Users },
    { label: t('dashboard.purchaseRequests'), value: data?.metrics.purchaseRequestsCount ?? 0, icon: ShoppingCart },
    { label: t('dashboard.quotations'), value: data?.metrics.quotationsCount ?? 0, icon: FileText },
    { label: t('dashboard.aiAgents'), value: data?.metrics.aiExecutionsCount ?? 0, icon: Bot },
    { label: t('dashboard.automations'), value: data?.metrics.workflowsCount ?? 0, icon: Workflow },
  ];

  return (
    <AppShell>
      <div className="space-y-6">
        <h2 className="text-xl font-bold text-navy">{t('nav.dashboard')}</h2>

        {isLoading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="bg-surface p-4 rounded-xl border border-gray-200 h-20 animate-pulse" />
            ))}
          </div>
        )}
        {error && (
          <div className="p-4 rounded-lg bg-danger/10 text-danger text-sm">
            {t('common.error')} — {(error as Error).message}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.label} className="bg-surface p-4 rounded-xl border border-gray-200 flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs text-muted">{c.label}</p>
                  <p className="text-2xl font-bold text-navy">{c.value}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-surface p-5 rounded-xl border border-gray-200">
            <h3 className="font-semibold text-navy mb-4">{t('dashboard.supplierDistribution')}</h3>
            <div className="h-64">
              {data?.suppliersByCountry?.length ? (
                <SuppliersChart data={data.suppliersByCountry} />
              ) : (
                <div className="h-full flex items-center justify-center text-sm text-muted">{t('common.empty')}</div>
              )}
            </div>
          </div>

          <div className="bg-surface p-5 rounded-xl border border-gray-200">
            <h3 className="font-semibold text-navy mb-4">{t('dashboard.recentRequests')}</h3>
            <div className="space-y-3">
              {data?.recentRequests?.length ? (
                data.recentRequests.map((req) => (
                  <div key={req.id} className="p-3 rounded-lg border border-gray-100 flex items-center justify-between">
                    <div>
                      <p className="font-medium text-sm">{req.title}</p>
                      <p className="text-xs text-muted">{req.status}</p>
                    </div>
                    <span className="text-sm font-semibold text-teal">
                      {req.budget.toLocaleString()} {req.currency}
                    </span>
                  </div>
                ))
              ) : (
                <div className="py-12 text-center text-sm text-muted">{t('common.empty')}</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
