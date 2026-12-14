'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { Play, AlertCircle, CheckCircle2 } from 'lucide-react';

interface WorkflowItem {
  id: string;
  name: string;
  status: string;
  n8nConfigured: boolean;
}

interface ExecutionItem {
  id: string;
  workflowName: string;
  status: string;
  triggerSource: string;
  errorMessage?: string;
  steps?: Array<{ step: string; status: string; error?: string }>;
  createdAt: string;
}

export default function AutomationPage() {
  const t = useTranslations();
  const locale = useLocale();
  const qc = useQueryClient();
  const [selectedRequestId, setSelectedRequestId] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const { data: requests = [] } = useQuery({
    queryKey: ['purchase-requests'],
    queryFn: () => apiFetch<Array<{ id: string; title: string }>>('/purchase-requests'),
  });

  const { data: workflows = [] } = useQuery({
    queryKey: ['workflows'],
    queryFn: () => apiFetch<WorkflowItem[]>('/automation/workflows'),
  });

  const { data: executions = [], isLoading: execLoading } = useQuery({
    queryKey: ['workflow-executions'],
    queryFn: () => apiFetch<ExecutionItem[]>('/automation/executions'),
  });

  const triggerMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/automation/workflows/${id}/trigger`, {
        method: 'POST',
        body: JSON.stringify({ purchaseRequestId: selectedRequestId }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workflow-executions'] });
      qc.invalidateQueries({ queryKey: ['dashboard-overview'] });
      setFeedback({ type: 'success', message: t('automation.triggeredSuccess') });
    },
    onError: (err: Error) => setFeedback({ type: 'error', message: err.message }),
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold text-navy">{t('nav.automation')}</h2>
          <p className="text-xs text-muted mt-0.5">{t('automation.subtitle')}</p>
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

        <div className="bg-surface p-5 rounded-xl border border-gray-200 space-y-3">
          <label className="block text-xs font-semibold text-navy">{t('automation.selectRequest')}</label>
          <select
            value={selectedRequestId}
            onChange={(e) => setSelectedRequestId(e.target.value)}
            className="w-full max-w-md px-3 py-2.5 rounded-lg border border-gray-300 text-sm bg-surface"
          >
            <option value="">{t('automation.selectRequestPlaceholder')}</option>
            {requests.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-4">
          {workflows.map((wf) => (
            <div key={wf.id} className="bg-surface p-5 rounded-xl border border-gray-200 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-bold text-navy">{wf.name}</h3>
                <p className="text-xs text-muted mt-1">
                  {t('automation.status')}: {wf.status}
                </p>
              </div>
              <button
                onClick={() => triggerMutation.mutate(wf.id)}
                disabled={!selectedRequestId || triggerMutation.isPending}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#064A9B] text-white text-sm hover:bg-navy disabled:opacity-50"
              >
                <Play className="w-4 h-4" />
                <span>{triggerMutation.isPending ? t('automation.running') : t('automation.trigger')}</span>
              </button>
            </div>
          ))}
        </div>

        <div className="bg-surface rounded-xl border border-gray-200 p-5 space-y-3">
          <h3 className="font-semibold text-navy">{t('automation.history')}</h3>
          {execLoading ? (
            <div className="h-20 animate-pulse bg-gray-100 rounded-lg" />
          ) : executions.length === 0 ? (
            <p className="text-sm text-muted">{t('common.empty')}</p>
          ) : (
            <div className="space-y-2">
              {executions.map((ex) => (
                <div key={ex.id} className="p-3 rounded-lg border border-gray-100 space-y-2 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-navy">
                      {ex.workflowName} ({ex.triggerSource})
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted">
                        {new Date(ex.createdAt).toLocaleString(locale === 'ar' ? 'ar-SA' : 'en-US')}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-medium ${
                          ex.status === 'FAILED'
                            ? 'bg-danger/15 text-danger'
                            : 'bg-success/10 text-success'
                        }`}
                      >
                        {t(`dashboard.statuses.${ex.status}`)}
                      </span>
                    </div>
                  </div>
                  {ex.errorMessage && <p className="text-xs text-danger">{ex.errorMessage}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
