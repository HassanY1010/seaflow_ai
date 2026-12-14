'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { Bot, CheckCircle, Copy, AlertCircle, Send } from 'lucide-react';

interface DraftItem {
  id: string;
  subject: string;
  body: string;
  arabicSummary: string;
  status: string;
  createdAt: string;
  purchaseRequest?: { id: string; title: string };
}

export default function AssistantPage() {
  const t = useTranslations();
  const locale = useLocale();
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState('');
  const [instructions, setInstructions] = useState('');
  const [activeDraft, setActiveDraft] = useState<DraftItem | null>(null);

  const { data: requests = [] } = useQuery({
    queryKey: ['purchase-requests'],
    queryFn: () => apiFetch<Array<{ id: string; title: string }>>('/purchase-requests'),
  });

  const { data: drafts = [], isLoading: draftsLoading } = useQuery({
    queryKey: ['communication-drafts'],
    queryFn: () => apiFetch<DraftItem[]>('/communications/drafts'),
  });

  const commMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ draft: DraftItem }>('/ai/agents/communication/run', {
        method: 'POST',
        body: JSON.stringify({
          purchaseRequestId: selectedId,
          draftType: 'RFQ',
          arabicInstructions: instructions,
        }),
      }),
    onSuccess: (res) => {
      setActiveDraft(res.draft);
      qc.invalidateQueries({ queryKey: ['communication-drafts'] });
      qc.invalidateQueries({ queryKey: ['dashboard-overview'] });
    },
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch<DraftItem>(`/communications/drafts/${id}/approve`, { method: 'POST' }),
    onSuccess: (updated) => {
      setActiveDraft((prev) => (prev ? { ...prev, status: updated.status } : prev));
      qc.invalidateQueries({ queryKey: ['communication-drafts'] });
    },
  });

  const sendMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ sent: boolean; message?: string }>(`/communications/drafts/${id}/send`, {
        method: 'POST',
        body: JSON.stringify({}),
      }),
    onSuccess: (res) => {
      if (res.sent) {
        setActiveDraft((prev) => (prev ? { ...prev, status: 'SENT' } : prev));
        qc.invalidateQueries({ queryKey: ['communication-drafts'] });
      }
    },
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold text-navy">{t('nav.assistant')}</h2>
          <p className="text-xs text-muted mt-0.5">{t('assistant.subtitle')}</p>
        </div>

        <div className="bg-surface p-5 rounded-xl border border-gray-200 space-y-4">
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg border border-gray-300 text-sm bg-surface"
          >
            <option value="">{t('assistant.selectRequest')}</option>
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
            placeholder={t('assistant.instructionsPlaceholder')}
          />

          <button
            disabled={!selectedId || !instructions.trim() || commMutation.isPending}
            onClick={() => commMutation.mutate()}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#064A9B] text-white text-sm font-medium hover:bg-navy disabled:opacity-50"
          >
            <Bot className="w-4 h-4" />
            <span>{commMutation.isPending ? t('assistant.generating') : t('assistant.generate')}</span>
          </button>
        </div>

        {commMutation.error && (
          <div className="p-4 rounded-xl bg-danger/10 border border-danger/20 text-danger text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            <span>{(commMutation.error as Error).message}</span>
          </div>
        )}

        {activeDraft && (
          <div className="bg-surface p-6 rounded-xl border border-gray-200 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-[#064A9B]">
                {activeDraft.status}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-primary/5 text-sm">{activeDraft.arabicSummary}</div>
            <div>
              <p className="text-xs text-muted mb-1">Subject:</p>
              <p className="font-semibold text-sm" dir="ltr">
                {activeDraft.subject}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted mb-1">Body:</p>
              <pre
                className="p-4 rounded-lg bg-gray-50 border text-xs whitespace-pre-wrap font-sans"
                dir="ltr"
              >
                {activeDraft.body}
              </pre>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() =>
                  navigator.clipboard.writeText(`${activeDraft.subject}\n\n${activeDraft.body}`)
                }
                className="flex items-center gap-2 px-4 py-2 rounded-lg border text-sm hover:bg-gray-50"
              >
                <Copy className="w-4 h-4" />
                <span>{t('assistant.copy')}</span>
              </button>
              <button
                onClick={() => approveMutation.mutate(activeDraft.id)}
                disabled={approveMutation.isPending || activeDraft.status === 'APPROVED' || activeDraft.status === 'SENT'}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-success text-white text-sm hover:opacity-90 disabled:opacity-50"
              >
                <CheckCircle className="w-4 h-4" />
                <span>
                  {activeDraft.status === 'APPROVED' ? t('assistant.approved') : t('assistant.approve')}
                </span>
              </button>
              {activeDraft.status === 'APPROVED' && (
                <button
                  onClick={() => sendMutation.mutate(activeDraft.id)}
                  disabled={sendMutation.isPending}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#064A9B] text-white text-sm hover:bg-navy disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span>{t('assistant.generate')}</span>
                </button>
              )}
            </div>
            {sendMutation.data && !sendMutation.data.sent && (
              <p className="text-xs text-warning">{sendMutation.data.message}</p>
            )}
          </div>
        )}

        {/* Draft History */}
        <div className="bg-surface p-5 rounded-xl border border-gray-200 space-y-3">
          <h3 className="font-semibold text-navy">{t('assistant.history')}</h3>
          {draftsLoading ? (
            <div className="h-20 animate-pulse bg-gray-100 rounded-lg" />
          ) : drafts.length === 0 ? (
            <p className="text-sm text-muted">{t('common.empty')}</p>
          ) : (
            <div className="space-y-2">
              {drafts.map((d) => (
                <button
                  key={d.id}
                  onClick={() => setActiveDraft(d)}
                  className="w-full text-start p-3 rounded-lg border border-gray-100 hover:border-[#064A9B]/30 flex items-center justify-between gap-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-navy truncate">{d.subject}</p>
                    <p className="text-xs text-muted truncate">
                      {d.purchaseRequest?.title || ''} ·{' '}
                      {new Date(d.createdAt).toLocaleDateString(locale === 'ar' ? 'ar-SA' : 'en-US')}
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-xs bg-primary/10 text-[#064A9B] shrink-0">
                    {d.status}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
