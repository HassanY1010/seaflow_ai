'use client';

import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { Search, ExternalLink } from 'lucide-react';

interface PurchaseRequest {
  id: string;
  title: string;
}

export default function ResearchPage() {
  const [selectedId, setSelectedId] = useState('');
  const { data: requests = [] } = useQuery({
    queryKey: ['purchase-requests'],
    queryFn: () => apiFetch<PurchaseRequest[]>('/purchase-requests'),
  });

  const researchMutation = useMutation({
    mutationFn: (purchaseRequestId: string) =>
      apiFetch<{
        executionId: string;
        isDemo: boolean;
        research: { summaryAr: string; results: Array<{ id: string; companyName: string; country: string; sourceUrl: string; sourceTitle: string; verificationStatus: string }> };
      }>('/ai/agents/research/run', {
        method: 'POST',
        body: JSON.stringify({ purchaseRequestId }),
      }),
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <h2 className="text-xl font-bold text-navy">بحث الموردين بالذكاء الاصطناعي (Tavily)</h2>

        <div className="bg-surface p-5 rounded-xl border border-gray-200 flex flex-wrap items-center gap-4">
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="flex-1 min-w-[240px] px-3 py-2.5 rounded-lg border border-gray-300 text-sm"
          >
            <option value="">اختر طلب شراء...</option>
            {requests.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>

          <button
            disabled={!selectedId || researchMutation.isPending}
            onClick={() => researchMutation.mutate(selectedId)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-white text-sm font-medium hover:bg-navy disabled:opacity-50"
          >
            <Search className="w-4 h-4" />
            <span>{researchMutation.isPending ? 'جاري البحث...' : 'بدء بحث الموردين'}</span>
          </button>
        </div>

        {researchMutation.data && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-primary/5 border border-primary/20 text-sm">
              <p className="font-semibold text-navy mb-1">ملخص الوكيل:</p>
              <p>{researchMutation.data.research.summaryAr}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {researchMutation.data.research.results.map((res) => (
                <div key={res.id} className="bg-surface p-4 rounded-xl border border-gray-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-navy">{res.companyName}</h3>
                    <span className="text-xs px-2 py-0.5 rounded bg-warning/20 text-ink">{res.verificationStatus}</span>
                  </div>
                  <p className="text-sm text-muted">الدولة: {res.country}</p>
                  <a href={res.sourceUrl} target="_blank" rel="noreferrer" className="text-xs text-primary inline-flex items-center gap-1 hover:underline">
                    <span>{res.sourceTitle}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
