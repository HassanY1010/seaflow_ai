'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { Search, ExternalLink, UserPlus, AlertCircle, CheckCircle2, ChevronLeft, ChevronRight } from 'lucide-react';

interface PurchaseRequest {
  id: string;
  title: string;
}

interface ResearchResultItem {
  id: string;
  companyName: string;
  country: string;
  website?: string;
  email?: string;
  productCategory?: string;
  sourceUrl: string;
  sourceTitle: string;
  verificationStatus: string;
}

interface ResearchHistoryItem {
  id: string;
  summaryAr: string;
  status: string;
  isDemo: boolean;
  createdAt: string;
  purchaseRequest?: { id: string; title: string };
  results: ResearchResultItem[];
}

export default function ResearchPage() {
  const t = useTranslations();
  const locale = useLocale();
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState('');
  const [historyPage, setHistoryPage] = useState(1);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const { data: requests = [] } = useQuery({
    queryKey: ['purchase-requests'],
    queryFn: () => apiFetch<PurchaseRequest[]>('/purchase-requests'),
  });

  const {
    data: historyData,
    isLoading: historyLoading,
    error: historyError,
    refetch: refetchHistory,
  } = useQuery({
    queryKey: ['research-history', historyPage],
    queryFn: () =>
      apiFetch<{ data: ResearchHistoryItem[]; total: number; page: number; totalPages: number }>(
        `/ai/research/history?page=${historyPage}&limit=5`,
      ),
  });

  const researchMutation = useMutation({
    mutationFn: (purchaseRequestId: string) =>
      apiFetch<{
        executionId: string;
        isDemo: boolean;
        research: { summaryAr: string; results: ResearchResultItem[] };
      }>('/ai/agents/research/run', {
        method: 'POST',
        body: JSON.stringify({ purchaseRequestId }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['research-history'] });
      qc.invalidateQueries({ queryKey: ['dashboard-overview'] });
    },
    onError: (err: Error) => setFeedback({ type: 'error', message: err.message }),
  });

  const promoteMutation = useMutation({
    mutationFn: (res: ResearchResultItem) =>
      apiFetch('/suppliers', {
        method: 'POST',
        body: JSON.stringify({
          companyName: res.companyName,
          country: res.country,
          productCategory: res.productCategory || 'Seafood',
          website: res.website || undefined,
          email: res.email || undefined,
          sourceUrl: res.sourceUrl,
          status: 'DISCOVERED',
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['suppliers'] });
      qc.invalidateQueries({ queryKey: ['dashboard-overview'] });
      setFeedback({ type: 'success', message: t('research.promotedSuccess') });
    },
    onError: (err: Error) => setFeedback({ type: 'error', message: err.message }),
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold text-navy">{t('nav.research')}</h2>
          <p className="text-xs text-muted mt-0.5">{t('research.subtitle')}</p>
        </div>

        {feedback && (
          <div
            className={`p-3 rounded-xl border text-sm flex items-center gap-2 ${
              feedback.type === 'success'
                ? 'bg-success/10 border-success/20 text-success'
                : 'bg-danger/10 border-danger/20 text-danger'
            }`}
          >
            {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            <span>{feedback.message}</span>
          </div>
        )}

        <div className="bg-surface p-5 rounded-xl border border-gray-200 flex flex-wrap items-center gap-4">
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="flex-1 min-w-[240px] px-3 py-2.5 rounded-lg border border-gray-300 text-sm bg-surface"
          >
            <option value="">{t('research.selectRequest')}</option>
            {requests.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>

          <button
            disabled={!selectedId || researchMutation.isPending}
            onClick={() => researchMutation.mutate(selectedId)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#064A9B] text-white text-sm font-medium hover:bg-navy disabled:opacity-50"
          >
            <Search className="w-4 h-4" />
            <span>{researchMutation.isPending ? t('research.running') : t('research.run')}</span>
          </button>
        </div>

        {researchMutation.data && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-primary/5 border border-primary/20 text-sm flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-navy mb-1">{t('research.summary')}</p>
                <p>{researchMutation.data.research.summaryAr}</p>
              </div>
              {researchMutation.data.isDemo && (
                <span className="px-2 py-0.5 rounded bg-warning/20 text-ink text-xs shrink-0">
                  {t('common.demoBadge')}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {researchMutation.data.research.results.map((res) => (
                <div key={res.id} className="bg-surface p-4 rounded-xl border border-gray-200 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-navy">{res.companyName}</h3>
                    <span className="text-xs px-2 py-0.5 rounded bg-warning/20 text-ink">
                      {res.verificationStatus}
                    </span>
                  </div>
                  <p className="text-sm text-muted">
                    {t('suppliers.fields.country')}: {res.country}
                  </p>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <a
                      href={res.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-[#064A9B] inline-flex items-center gap-1 hover:underline truncate"
                    >
                      <span className="truncate">{res.sourceTitle}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                    <button
                      onClick={() => promoteMutation.mutate(res)}
                      disabled={promoteMutation.isPending}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#064A9B]/30 text-[#064A9B] text-xs font-medium hover:bg-[#064A9B]/5 shrink-0"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>{t('research.promote')}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Research History */}
        <div className="bg-surface p-5 rounded-xl border border-gray-200 space-y-4">
          <h3 className="font-semibold text-navy">{t('research.history')}</h3>
          {historyError ? (
            <div className="text-sm text-danger flex items-center justify-between">
              <span>{t('common.error')}</span>
              <button onClick={() => refetchHistory()} className="text-xs underline">
                {t('dashboard.retry')}
              </button>
            </div>
          ) : historyLoading ? (
            <div className="h-24 animate-pulse bg-gray-100 rounded-lg" />
          ) : !historyData?.data?.length ? (
            <p className="text-sm text-muted">{t('common.empty')}</p>
          ) : (
            <div className="space-y-3">
              {historyData.data.map((item) => (
                <div key={item.id} className="p-3 rounded-lg border border-gray-100 text-sm space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-navy">
                      {item.purchaseRequest?.title || item.id}
                    </span>
                    <span className="text-xs text-muted">
                      {new Date(item.createdAt).toLocaleDateString(locale === 'ar' ? 'ar-SA' : 'en-US')}
                    </span>
                  </div>
                  <p className="text-xs text-muted line-clamp-2">{item.summaryAr}</p>
                </div>
              ))}
              {historyData.totalPages > 1 && (
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                    disabled={historyPage <= 1}
                    className="p-1.5 rounded border disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setHistoryPage((p) => Math.min(historyData.totalPages, p + 1))}
                    disabled={historyPage >= historyData.totalPages}
                    className="p-1.5 rounded border disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
