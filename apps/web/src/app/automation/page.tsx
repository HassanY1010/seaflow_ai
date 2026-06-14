'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { Play } from 'lucide-react';

export default function AutomationPage() {
  const qc = useQueryClient();
  const { data: workflows = [] } = useQuery({
    queryKey: ['workflows'],
    queryFn: () => apiFetch<Array<{ id: string; name: string; status: string; n8nConfigured: boolean }>>('/automation/workflows'),
  });

  const { data: executions = [] } = useQuery({
    queryKey: ['workflow-executions'],
    queryFn: () => apiFetch<Array<{ id: string; workflowName: string; status: string; triggerSource: string; createdAt: string }>>('/automation/executions'),
  });

  const triggerMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/automation/workflows/${id}/trigger`, { method: 'POST', body: JSON.stringify({}) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workflow-executions'] }),
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <h2 className="text-xl font-bold text-navy">مركز الأتمتة (n8n)</h2>

        <div className="grid grid-cols-1 gap-4">
          {workflows.map((wf) => (
            <div key={wf.id} className="bg-surface p-5 rounded-xl border border-gray-200 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-bold text-navy">{wf.name}</h3>
                <p className="text-xs text-muted mt-1">الحالة: {wf.status}</p>
              </div>
              <button
                onClick={() => triggerMutation.mutate(wf.id)}
                disabled={triggerMutation.isPending}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-white text-sm hover:bg-navy"
              >
                <Play className="w-4 h-4" />
                <span>تشغيل تجريبي</span>
              </button>
            </div>
          ))}
        </div>

        <div className="bg-surface rounded-xl border border-gray-200 p-5">
          <h3 className="font-semibold text-navy mb-4">سجل التنفيذات</h3>
          <div className="space-y-2">
            {executions.length === 0 ? (
              <p className="text-sm text-muted">لا توجد تنفيذات بعد</p>
            ) : (
              executions.map((ex) => (
                <div key={ex.id} className="p-3 rounded-lg border border-gray-100 flex items-center justify-between text-sm">
                  <span>{ex.workflowName} ({ex.triggerSource})</span>
                  <span className="px-2 py-0.5 rounded bg-success/10 text-success text-xs">{ex.status}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
