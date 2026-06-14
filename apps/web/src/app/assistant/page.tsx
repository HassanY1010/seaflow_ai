'use client';

import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { Bot, CheckCircle, Copy } from 'lucide-react';

export default function AssistantPage() {
  const [selectedId, setSelectedId] = useState('');
  const [instructions, setInstructions] = useState('اكتب طلب عرض سعر احترافي لشراء 5,000 كجم روبيان مجمد مع طلب شهادات HACCP و BAP');

  const { data: requests = [] } = useQuery({
    queryKey: ['purchase-requests'],
    queryFn: () => apiFetch<Array<{ id: string; title: string }>>('/purchase-requests'),
  });

  const commMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ draft: { id: string; subject: string; body: string; arabicSummary: string; status: string } }>(
        '/ai/agents/communication/run',
        {
          method: 'POST',
          body: JSON.stringify({ purchaseRequestId: selectedId, draftType: 'RFQ', arabicInstructions: instructions }),
        },
      ),
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/communications/drafts/${id}/approve`, { method: 'POST' }),
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <h2 className="text-xl font-bold text-navy">المساعد الذكي (وكيل المراسلات)</h2>

        <div className="bg-surface p-5 rounded-xl border border-gray-200 space-y-4">
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg border border-gray-300 text-sm"
          >
            <option value="">اختر طلب شراء...</option>
            {requests.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>

          <textarea
            rows={3}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
            placeholder="تعليماتك بالعربية لوكيل المراسلات..."
          />

          <button
            disabled={!selectedId || commMutation.isPending}
            onClick={() => commMutation.mutate()}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-white text-sm font-medium hover:bg-navy disabled:opacity-50"
          >
            <Bot className="w-4 h-4" />
            <span>{commMutation.isPending ? 'جاري إنشاء المسودة...' : 'إنشاء مسودة RFQ بالإنجليزية'}</span>
          </button>
        </div>

        {commMutation.data && (
          <div className="bg-surface p-6 rounded-xl border border-gray-200 space-y-4">
            <div className="p-3 rounded-lg bg-primary/5 text-sm">{commMutation.data.draft.arabicSummary}</div>
            <div>
              <p className="text-xs text-muted mb-1">Subject:</p>
              <p className="font-semibold text-sm" dir="ltr">{commMutation.data.draft.subject}</p>
            </div>
            <div>
              <p className="text-xs text-muted mb-1">Body:</p>
              <pre className="p-4 rounded-lg bg-gray-50 border text-xs whitespace-pre-wrap font-sans" dir="ltr">
                {commMutation.data.draft.body}
              </pre>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => navigator.clipboard.writeText(`${commMutation.data.draft.subject}\n\n${commMutation.data.draft.body}`)}
                className="flex items-center gap-2 px-4 py-2 rounded-lg border text-sm hover:bg-gray-50"
              >
                <Copy className="w-4 h-4" />
                <span>نسخ المسودة</span>
              </button>
              <button
                onClick={() => approveMutation.mutate(commMutation.data.draft.id)}
                disabled={approveMutation.isPending || approveMutation.isSuccess}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-success text-white text-sm hover:opacity-90 disabled:opacity-50"
              >
                <CheckCircle className="w-4 h-4" />
                <span>{approveMutation.isSuccess ? 'تم الاعتماد' : 'اعتماد المسودة'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
