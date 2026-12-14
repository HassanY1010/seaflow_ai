'use client';

import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { Save, AlertCircle, CheckCircle2 } from 'lucide-react';

interface IntegrationsStatus {
  ai: { provider: string; model: string; configured: boolean };
  exa: { configured: boolean };
  n8n: { configured: boolean };
  email: { configured: boolean };
}

interface SettingsResponse {
  config: { aiProvider: string; aiModel: string; demoMode: boolean } | null;
  activeAi: { provider: string; model: string; isConfigured: boolean };
}

export default function SettingsPage() {
  const t = useTranslations();
  const qc = useQueryClient();
  const [aiProvider, setAiProvider] = useState('openai');
  const [aiModel, setAiModel] = useState('gpt-4o-mini');
  const [demoMode, setDemoMode] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const { data: settingsData } = useQuery({
    queryKey: ['system-settings'],
    queryFn: () => apiFetch<SettingsResponse>('/settings'),
  });

  const { data: status } = useQuery({
    queryKey: ['integrations-status'],
    queryFn: () => apiFetch<IntegrationsStatus>('/integrations/status'),
  });

  useEffect(() => {
    if (settingsData?.config) {
      setAiProvider(settingsData.config.aiProvider);
      setAiModel(settingsData.config.aiModel);
      setDemoMode(settingsData.config.demoMode);
    } else if (settingsData?.activeAi) {
      setAiProvider(settingsData.activeAi.provider);
      setAiModel(settingsData.activeAi.model);
    }
  }, [settingsData]);

  const saveMutation = useMutation({
    mutationFn: () =>
      apiFetch('/settings', {
        method: 'PATCH',
        body: JSON.stringify({ aiProvider, aiModel, demoMode }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['system-settings'] });
      qc.invalidateQueries({ queryKey: ['integrations-status'] });
      setFeedback({ type: 'success', message: t('settings.savedSuccess') });
    },
    onError: (err: Error) => setFeedback({ type: 'error', message: err.message }),
  });

  const items = [
    {
      name: `AI (${status?.ai.provider || 'openai'} / ${status?.ai.model || 'gpt-4o-mini'})`,
      ok: status?.ai.configured,
    },
    { name: 'Exa Search API', ok: status?.exa?.configured },
    { name: 'n8n Automation Webhooks', ok: status?.n8n.configured },
    { name: 'Email Provider', ok: status?.email.configured },
  ];

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold text-navy">{t('nav.settings')}</h2>
          <p className="text-xs text-muted mt-0.5">{t('settings.subtitle')}</p>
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

        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="bg-surface p-5 rounded-xl border border-gray-200 space-y-4"
        >
          <h3 className="font-semibold text-navy">{t('settings.aiConfig')}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-muted mb-1">{t('settings.aiProvider')}</label>
              <select
                value={aiProvider}
                onChange={(e) => setAiProvider(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm bg-surface"
              >
                <option value="openai">OpenAI</option>
                <option value="gemini">Google Gemini</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1">{t('settings.aiModel')}</label>
              <input
                required
                value={aiModel}
                onChange={(e) => setAiModel(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={demoMode}
              onChange={(e) => setDemoMode(e.target.checked)}
              className="rounded border-gray-300"
            />
            <span>{t('settings.demoMode')}</span>
          </label>

          <button
            type="submit"
            disabled={saveMutation.isPending}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#064A9B] text-white text-sm font-medium hover:bg-navy disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{t('common.save')}</span>
          </button>
        </form>

        <div className="bg-surface rounded-xl border border-gray-200 divide-y divide-gray-100">
          {items.map((item) => (
            <div key={item.name} className="p-4 flex items-center justify-between text-sm">
              <span className="font-medium">{item.name}</span>
              <span
                className={`px-2.5 py-1 rounded-full text-xs ${
                  item.ok ? 'bg-success/10 text-success' : 'bg-warning/15 text-ink'
                }`}
              >
                {item.ok ? t('settings.configured') : t('settings.notConfigured')}
              </span>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
