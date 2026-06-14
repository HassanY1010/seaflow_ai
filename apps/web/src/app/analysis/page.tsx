'use client';

import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { BarChart3 } from 'lucide-react';

export default function AnalysisPage() {
  const [selectedId, setSelectedId] = useState('');
  const { data: requests = [] } = useQuery({
    queryKey: ['purchase-requests'],
    queryFn: () => apiFetch<Array<{ id: string; title: string }>>('/purchase-requests'),
  });

  const analysisMutation = useMutation({
    mutationFn: (purchaseRequestId: string) =>
      apiFetch<{
        analysis: {
          lowestPriceSupplier: string | null;
          bestMatchSupplier: string | null;
          recommendationAr: string;
          explanationAr: string;
          riskIndicators: string[];
          missingInfo: string[];
        };
      }>('/ai/agents/analysis/run', {
        method: 'POST',
        body: JSON.stringify({ purchaseRequestId }),
      }),
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <h2 className="text-xl font-bold text-navy">تحليل الأسعار ومقارنة العروض</h2>

        <div className="bg-surface p-5 rounded-xl border border-gray-200 flex flex-wrap items-center gap-4">
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="flex-1 min-w-[240px] px-3 py-2.5 rounded-lg border border-gray-300 text-sm"
          >
            <option value="">اختر طلب شراء لتحليل عروضه...</option>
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
            <span>{analysisMutation.isPending ? 'جاري التحليل...' : 'تشغيل وكيل التحليل'}</span>
          </button>
        </div>

        {analysisMutation.data && (
          <div className="bg-surface p-6 rounded-xl border border-gray-200 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-lg bg-gray-50 border">
                <p className="text-xs text-muted">أقل سعر</p>
                <p className="font-bold text-navy mt-1">{analysisMutation.data.analysis.lowestPriceSupplier || '-'}</p>
              </div>
              <div className="p-4 rounded-lg bg-teal/10 border border-teal/20">
                <p className="text-xs text-teal">أفضل عرض متوازن</p>
                <p className="font-bold text-navy mt-1">{analysisMutation.data.analysis.bestMatchSupplier || '-'}</p>
              </div>
            </div>
            <div>
              <h3 className="font-semibold text-navy mb-1">التوصية:</h3>
              <p className="text-sm">{analysisMutation.data.analysis.recommendationAr}</p>
            </div>
            <div>
              <h3 className="font-semibold text-navy mb-1">التفسير والافتراضات:</h3>
              <p className="text-sm text-muted">{analysisMutation.data.analysis.explanationAr}</p>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
