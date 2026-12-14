'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { BarChart3, AlertTriangle, HelpCircle, AlertCircle } from 'lucide-react';

interface AnalysisResult {
  lowestPriceSupplier: string | null;
  bestMatchSupplier: string | null;
  recommendationAr: string;
  explanationAr: string;
  riskIndicators: string[];
  missingInfo: string[];
}

interface AnalysisHistoryItem {
  id: string;
  recommendationAr: string;
  isDemo: boolean;
  createdAt: string;
  purchaseRequest?: { id: string; title: string };
}

export default function AnalysisPage() {
  const t = useTranslations();
  const locale = useLocale();
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState('');

  const { data: requests = [] } = useQuery({
    queryKey: ['purchase-requests'],
    queryFn: () => apiFetch<Array<{ id: string; title: string }>>('/purchase-requests'),
  });

  const { data: historyData, isLoading: historyLoading } = useQuery({
    queryKey: ['analysis-history'],
    queryFn: () =>
      apiFetch<{ data: AnalysisHistoryItem[] }>('/ai/analysis/history?page=1&limit=5'),
  });

  const { data: selectedRequest } = useQuery({
    queryKey: ['purchase-request-detail', selectedId],
    queryFn: () =>
      apiFetch<{
        quotations: Array<{
          id: string;
          unitPrice: number;
          currency: string;
          status: string;
          createdAt: string;
          supplier?: { companyName: string; country?: string };
        }>;
      }>(`/purchase-requests/${selectedId}`),
    enabled: Boolean(selectedId),
  });

  const analysisMutation = useMutation({
    mutationFn: (purchaseRequestId: string) =>
      apiFetch<{ isDemo?: boolean; analysis: AnalysisResult }>('/ai/agents/analysis/run', {
        method: 'POST',
        body: JSON.stringify({ purchaseRequestId }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['analysis-history'] });
      qc.invalidateQueries({ queryKey: ['dashboard-overview'] });
    },
  });

  const result = analysisMutation.data?.analysis;

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold text-navy">{t('nav.analysis')}</h2>
          <p className="text-xs text-muted mt-0.5">{t('analysis.subtitle')}</p>
        </div>

        <div className="bg-surface p-5 rounded-xl border border-gray-200 flex flex-wrap items-center gap-4">
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="flex-1 min-w-[240px] px-3 py-2.5 rounded-lg border border-gray-300 text-sm bg-surface"
          >
            <option value="">{t('analysis.selectRequest')}</option>
            {requests.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>

          <button
            disabled={!selectedId || analysisMutation.isPending}
            onClick={() => analysisMutation.mutate(selectedId)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal text-white text-sm font-medium hover:bg-navy disabled:opacity-50"
          >
            <BarChart3 className="w-4 h-4" />
            <span>{analysisMutation.isPending ? t('analysis.running') : t('analysis.run')}</span>
          </button>
        </div>

        {analysisMutation.error && (
          <div className="p-4 rounded-xl bg-danger/10 border border-danger/20 text-danger text-sm flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              <span>{(analysisMutation.error as Error).message}</span>
            </div>
            <button
              onClick={() => selectedId && analysisMutation.mutate(selectedId)}
              className="px-3 py-1 rounded bg-danger text-white text-xs"
            >
              {t('dashboard.retry')}
            </button>
          </div>
        )}

        {result && (
          <div className="bg-surface p-6 rounded-xl border border-gray-200 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-lg bg-gray-50 border">
                <p className="text-xs text-muted">{t('analysis.lowestPrice')}</p>
                <p className="font-bold text-navy mt-1">{result.lowestPriceSupplier || '-'}</p>
              </div>
              <div className="p-4 rounded-lg bg-teal/10 border border-teal/20">
                <p className="text-xs text-teal">{t('analysis.bestMatch')}</p>
                <p className="font-bold text-navy mt-1">{result.bestMatchSupplier || '-'}</p>
              </div>
            </div>

            <div>
              <h3 className="font-semibold text-navy mb-1">{t('analysis.recommendation')}</h3>
              <p className="text-sm">{result.recommendationAr}</p>
            </div>

            <div>
              <h3 className="font-semibold text-navy mb-1">{t('analysis.explanation')}</h3>
              <p className="text-sm text-muted">{result.explanationAr}</p>
            </div>

            {result.riskIndicators?.length > 0 && (
              <div className="p-4 rounded-xl bg-danger/5 border border-danger/20 space-y-2">
                <h4 className="font-semibold text-danger text-sm flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  <span>{t('analysis.riskIndicators')}</span>
                </h4>
                <ul className="list-disc list-inside text-xs text-ink space-y-1">
                  {result.riskIndicators.map((risk, i) => (
                    <li key={i}>{risk}</li>
                  ))}
                </ul>
              </div>
            )}

            {result.missingInfo?.length > 0 && (
              <div className="p-4 rounded-xl bg-warning/10 border border-warning/30 space-y-2">
                <h4 className="font-semibold text-navy text-sm flex items-center gap-1.5">
                  <HelpCircle className="w-4 h-4 text-warning" />
                  <span>{t('analysis.missingInfo')}</span>
                </h4>
                <ul className="list-disc list-inside text-xs text-ink space-y-1">
                  {result.missingInfo.map((info, i) => (
                    <li key={i}>{info}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Quotation Comparison */}
        {selectedId && (
          <div className="bg-surface p-5 rounded-xl border border-gray-200 space-y-3">
            <h3 className="font-semibold text-navy">{t('dashboard.quotations')}</h3>
            {!selectedRequest?.quotations?.length ? (
              <p className="text-sm text-muted">{t('common.empty')}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-start">
                  <thead className="bg-gray-50 border-b border-gray-200 text-muted">
                    <tr>
                      <th className="p-2.5 text-start">{t('suppliers.fields.companyName')}</th>
                      <th className="p-2.5 text-start">{t('suppliers.fields.country')}</th>
                      <th className="p-2.5 text-start">{t('requests.fields.budget')}</th>
                      <th className="p-2.5 text-start">{t('requests.fields.status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {selectedRequest.quotations.map((q) => (
                      <tr key={q.id}>
                        <td className="p-2.5 font-medium text-navy">{q.supplier?.companyName || '-'}</td>
                        <td className="p-2.5">{q.supplier?.country || '-'}</td>
                        <td className="p-2.5 font-semibold text-teal">
                          {q.unitPrice.toLocaleString(locale === 'ar' ? 'ar-SA' : 'en-US')} {q.currency}
                        </td>
                        <td className="p-2.5">{q.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Analysis History */}
        <div className="bg-surface p-5 rounded-xl border border-gray-200 space-y-3">
          <h3 className="font-semibold text-navy">{t('analysis.history')}</h3>
          {historyLoading ? (
            <div className="h-20 animate-pulse bg-gray-100 rounded-lg" />
          ) : !historyData?.data?.length ? (
            <p className="text-sm text-muted">{t('common.empty')}</p>
          ) : (
            <div className="space-y-2">
              {historyData.data.map((item) => (
                <div key={item.id} className="p-3 rounded-lg border border-gray-100 text-sm space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-navy">{item.purchaseRequest?.title || item.id}</span>
                    <span className="text-xs text-muted">
                      {new Date(item.createdAt).toLocaleDateString(locale === 'ar' ? 'ar-SA' : 'en-US')}
                    </span>
                  </div>
                  <p className="text-xs text-muted line-clamp-2">{item.recommendationAr}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
