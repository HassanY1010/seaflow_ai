'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { Search, ChevronLeft, ChevronRight, AlertCircle } from 'lucide-react';

interface ActivityItem {
  id: string;
  action: string;
  entityType: string;
  entityId?: string;
  level: string;
  message: string;
  createdAt: string;
}

interface ActivityResponse {
  data: ActivityItem[];
  total: number;
  page: number;
  totalPages: number;
}

export default function ActivityPage() {
  const t = useTranslations();
  const locale = useLocale();
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [level, setLevel] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const params = new URLSearchParams({ page: String(page), limit: '20' });
  if (level) params.set('level', level);
  if (debouncedSearch) params.set('search', debouncedSearch);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['activity-logs', debouncedSearch, level, page],
    queryFn: () => apiFetch<ActivityResponse>(`/activity-logs?${params.toString()}`),
  });

  const logs = data?.data ?? [];
  const totalPages = data?.totalPages ?? 1;

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold text-navy">{t('nav.activity')}</h2>
          <p className="text-xs text-muted mt-0.5">{t('activity.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-muted absolute top-3 start-3" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t('activity.searchPlaceholder')}
              className="w-full ps-10 pe-3 py-2 rounded-lg border border-gray-300 bg-surface text-sm"
            />
          </div>

          <select
            value={level}
            onChange={(e) => {
              setLevel(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg border border-gray-300 bg-surface text-sm"
          >
            <option value="">{t('activity.allLevels')}</option>
            <option value="INFO">INFO</option>
            <option value="WARN">WARN</option>
            <option value="ERROR">ERROR</option>
          </select>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-danger/10 border border-danger/20 text-danger text-sm flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              <span>{(error as Error).message}</span>
            </div>
            <button onClick={() => refetch()} className="px-3 py-1 rounded bg-danger text-white text-xs">
              {t('dashboard.retry')}
            </button>
          </div>
        )}

        <div className="bg-surface rounded-xl border border-gray-200 divide-y divide-gray-100">
          {isLoading ? (
            <div className="p-6 text-center text-muted">{t('common.loading')}</div>
          ) : logs.length === 0 ? (
            <div className="p-6 text-center text-muted">{t('common.empty')}</div>
          ) : (
            logs.map((log) => (
              <div key={log.id} className="p-4 flex items-center justify-between gap-4 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-navy truncate">{log.message}</p>
                  <p className="text-xs text-muted mt-0.5">
                    {log.action} · {log.entityType}
                  </p>
                </div>
                <span className="text-xs text-muted shrink-0">
                  {new Date(log.createdAt).toLocaleString(locale === 'ar' ? 'ar-SA' : 'en-US')}
                </span>
              </div>
            ))
          )}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-end gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="p-2 rounded-lg border bg-surface disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="p-2 rounded-lg border bg-surface disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </AppShell>
  );
}
