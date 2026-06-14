'use client';

import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';

interface IntegrationsStatus {
  ai: { provider: string; model: string; configured: boolean };
  tavily: { configured: boolean };
  n8n: { configured: boolean };
  email: { configured: boolean };
}

export default function SettingsPage() {
  const { data: status } = useQuery({
    queryKey: ['integrations-status'],
    queryFn: () => apiFetch<IntegrationsStatus>('/integrations/status'),
  });

  const items = [
    { name: `مزود الذكاء الاصطناعي (${status?.ai.provider || 'openai'} / ${status?.ai.model || 'gpt-4o-mini'})`, ok: status?.ai.configured },
    { name: 'Tavily Search API', ok: status?.tavily.configured },
    { name: 'n8n Automation Webhooks', ok: status?.n8n.configured },
    { name: 'Email Provider', ok: status?.email.configured },
  ];

  return (
    <AppShell>
      <div className="space-y-6">
        <h2 className="text-xl font-bold text-navy">الإعدادات وحالة التكاملات</h2>
        <div className="bg-surface rounded-xl border border-gray-200 divide-y divide-gray-100">
          {items.map((item) => (
            <div key={item.name} className="p-4 flex items-center justify-between text-sm">
              <span className="font-medium">{item.name}</span>
              <span className={`px-2.5 py-1 rounded-full text-xs ${item.ok ? 'bg-success/10 text-success' : 'bg-warning/15 text-ink'}`}>
                {item.ok ? 'مهيأ ومتصل' : 'وضع العرض التجريبي (غير مهيأ)'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
