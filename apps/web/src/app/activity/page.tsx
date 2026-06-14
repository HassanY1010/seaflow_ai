'use client';

import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';

export default function ActivityPage() {
  const { data: logs = [], isLoading } = useQuery({
    queryKey: ['activity-logs'],
    queryFn: () => apiFetch<Array<{ id: string; action: string; level: string; message: string; createdAt: string }>>('/activity-logs'),
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <h2 className="text-xl font-bold text-navy">سجل الأنشطة والتدقيق</h2>
        <div className="bg-surface rounded-xl border border-gray-200 divide-y divide-gray-100">
          {isLoading ? (
            <div className="p-6 text-center text-muted">جاري التحميل...</div>
          ) : logs.length === 0 ? (
            <div className="p-6 text-center text-muted">لا توجد سجلات بعد</div>
          ) : (
            logs.map((log) => (
              <div key={log.id} className="p-4 flex items-center justify-between gap-4 text-sm">
                <div>
                  <p className="font-medium text-navy">{log.message}</p>
                  <p className="text-xs text-muted">{log.action}</p>
                </div>
                <span className="text-xs text-muted">{new Date(log.createdAt).toLocaleString('ar-EG')}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
