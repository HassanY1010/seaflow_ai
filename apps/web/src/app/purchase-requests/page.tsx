'use client';

import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import {
  Plus,
  Search,
  Eye,
  Pencil,
  Archive,
  X,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  Bot,
  BarChart3,
  Mail,
} from 'lucide-react';

interface PurchaseRequest {
  id: string;
  title: string;
  productName: string;
  productCategory: string;
  quantity: number;
  unit: string;
  targetCountries: string[];
  budget: number;
  currency: string;
  status: string;
  isDemo: boolean;
  createdAt?: string;
}

interface PurchaseRequestDetail extends PurchaseRequest {
  specifications?: string;
  shippingRequirements?: string;
  additionalNotes?: string;
  quotations: Array<{ id: string; unitPrice: number; currency: string; status: string; supplier?: { companyName: string } }>;
  researches: Array<{ id: string; status: string; results: Array<{ id: string; companyName?: string }> }>;
  analyses: Array<{ id: string; summary?: string; createdAt: string }>;
  aiDrafts: Array<{ id: string; subject?: string; status: string; createdAt: string }>;
}

interface PaginatedRequests {
  data: PurchaseRequest[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

const PR_STATUSES = [
  'DRAFT',
  'OPEN',
  'RESEARCHING',
  'QUOTED',
  'ANALYZING',
  'COMPLETED',
  'ARCHIVED',
] as const;

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  DRAFT: ['OPEN', 'ARCHIVED'],
  OPEN: ['RESEARCHING', 'QUOTED', 'ARCHIVED'],
  RESEARCHING: ['QUOTED', 'ANALYZING', 'ARCHIVED'],
  QUOTED: ['ANALYZING', 'COMPLETED', 'ARCHIVED'],
  ANALYZING: ['COMPLETED', 'ARCHIVED'],
  COMPLETED: ['ARCHIVED'],
  ARCHIVED: [],
};

const statusColors: Record<string, string> = {
  DRAFT: 'bg-gray-100 text-gray-700',
  OPEN: 'bg-primary/10 text-primary',
  RESEARCHING: 'bg-warning/15 text-warning',
  QUOTED: 'bg-teal/15 text-teal',
  ANALYZING: 'bg-primary/15 text-navy',
  COMPLETED: 'bg-success/15 text-success',
  ARCHIVED: 'bg-gray-100 text-muted',
};

const emptyForm = {
  title: '',
  productName: '',
  productCategory: '',
  quantity: '',
  unit: 'KG',
  targetCountries: '',
  budget: '',
  currency: 'USD',
  shippingRequirements: '',
  specifications: '',
  status: 'OPEN',
};

function formatCurrency(amount: number, currency: string, locale: string) {
  try {
    return new Intl.NumberFormat(locale === 'ar' ? 'ar-SA' : 'en-US', {
      style: 'currency',
      currency: currency || 'USD',
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${amount.toLocaleString()} ${currency}`;
  }
}

export default function PurchaseRequestsPage() {
  const t = useTranslations();
  const locale = useLocale();
  const qc = useQueryClient();

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState<'createdAt' | 'title' | 'budget' | 'quantity' | 'status'>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingCurrentStatus, setEditingCurrentStatus] = useState<string>('OPEN');
  const [form, setForm] = useState(emptyForm);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<PurchaseRequest | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const queryParams = new URLSearchParams();
  queryParams.set('page', String(page));
  queryParams.set('limit', '20');
  queryParams.set('sortBy', sortBy);
  queryParams.set('sortOrder', sortOrder);
  if (debouncedSearch) queryParams.set('search', debouncedSearch);
  if (statusFilter) queryParams.set('status', statusFilter);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['purchase-requests', debouncedSearch, statusFilter, sortBy, sortOrder, page],
    queryFn: () => apiFetch<PaginatedRequests>(`/purchase-requests?${queryParams.toString()}`),
  });

  const { data: detailData, isLoading: detailLoading } = useQuery({
    queryKey: ['purchase-request-detail', selectedId],
    queryFn: () => apiFetch<PurchaseRequestDetail>(`/purchase-requests/${selectedId}`),
    enabled: Boolean(selectedId),
  });

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ['purchase-requests'] });
    qc.invalidateQueries({ queryKey: ['dashboard-overview'] });
    if (selectedId) {
      qc.invalidateQueries({ queryKey: ['purchase-request-detail', selectedId] });
    }
  };

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/purchase-requests', {
        method: 'POST',
        body: JSON.stringify({
          title: form.title,
          productName: form.productName,
          productCategory: form.productCategory,
          quantity: Number(form.quantity),
          unit: form.unit || 'KG',
          targetCountries: form.targetCountries
            .split(',')
            .map((c) => c.trim())
            .filter(Boolean),
          budget: Number(form.budget),
          currency: form.currency || 'USD',
          shippingRequirements: form.shippingRequirements || undefined,
          specifications: form.specifications || undefined,
        }),
      }),
    onSuccess: () => {
      invalidateAll();
      setShowForm(false);
      setForm(emptyForm);
      setFeedback({ type: 'success', message: t('requests.createdSuccess') });
    },
    onError: (err: Error) => setFeedback({ type: 'error', message: err.message }),
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/purchase-requests/${editingId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: form.title,
          productName: form.productName,
          productCategory: form.productCategory,
          quantity: Number(form.quantity),
          unit: form.unit,
          targetCountries: form.targetCountries
            .split(',')
            .map((c) => c.trim())
            .filter(Boolean),
          budget: Number(form.budget),
          currency: form.currency,
          status: form.status,
          shippingRequirements: form.shippingRequirements || undefined,
          specifications: form.specifications || undefined,
        }),
      }),
    onSuccess: () => {
      invalidateAll();
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);
      setFeedback({ type: 'success', message: t('requests.updatedSuccess') });
    },
    onError: (err: Error) => setFeedback({ type: 'error', message: err.message }),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/purchase-requests/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      invalidateAll();
      setArchiveTarget(null);
      setFeedback({ type: 'success', message: t('requests.archivedSuccess') });
    },
    onError: (err: Error) => {
      setArchiveTarget(null);
      setFeedback({ type: 'error', message: err.message });
    },
  });

  const aiActionMutation = useMutation({
    mutationFn: ({ endpoint, purchaseRequestId }: { endpoint: string; purchaseRequestId: string }) =>
      apiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify({ purchaseRequestId }),
      }),
    onSuccess: () => {
      invalidateAll();
      setFeedback({ type: 'success', message: t('requests.aiTriggeredSuccess') });
    },
    onError: (err: Error) => setFeedback({ type: 'error', message: err.message }),
  });

  const toggleSort = (field: typeof sortBy) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
    setPage(1);
  };

  const openEdit = (r: PurchaseRequest) => {
    setEditingId(r.id);
    setEditingCurrentStatus(r.status);
    setForm({
      title: r.title,
      productName: r.productName,
      productCategory: r.productCategory,
      quantity: String(r.quantity),
      unit: r.unit,
      targetCountries: r.targetCountries.join(', '),
      budget: String(r.budget),
      currency: r.currency,
      shippingRequirements: '',
      specifications: '',
      status: r.status,
    });
    setShowForm(true);
  };

  const requests = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;

  const allowedNextStatuses = editingId
    ? [editingCurrentStatus, ...(ALLOWED_TRANSITIONS[editingCurrentStatus] ?? [])]
    : ['OPEN'];

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-navy">{t('nav.requests')}</h2>
            <p className="text-xs text-muted mt-0.5">
              {t('requests.subtitle', { count: total.toLocaleString(locale === 'ar' ? 'ar-SA' : 'en-US') })}
            </p>
          </div>
          <button
            onClick={() => {
              setEditingId(null);
              setForm(emptyForm);
              setShowForm((prev) => !prev);
            }}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#064A9B] text-white text-sm font-medium hover:bg-navy transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{t('requests.add')}</span>
          </button>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`p-3 rounded-xl border text-sm flex items-center justify-between gap-2 ${
              feedback.type === 'success'
                ? 'bg-success/10 border-success/20 text-success'
                : 'bg-danger/10 border-danger/20 text-danger'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
            <button onClick={() => setFeedback(null)} className="p-1">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Create / Edit Form */}
        {showForm && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (editingId) {
                updateMutation.mutate();
              } else {
                createMutation.mutate();
              }
            }}
            className="bg-surface p-5 rounded-xl border border-gray-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
          >
            <input
              required
              placeholder={t('requests.fields.title')}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm"
            />
            <input
              required
              placeholder={t('requests.fields.productName')}
              value={form.productName}
              onChange={(e) => setForm({ ...form, productName: e.target.value })}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm"
            />
            <input
              required
              placeholder={t('requests.fields.productCategory')}
              value={form.productCategory}
              onChange={(e) => setForm({ ...form, productCategory: e.target.value })}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm"
            />
            <input
              type="number"
              min={1}
              required
              placeholder={t('requests.fields.quantity')}
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: e.target.value })}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm"
            />
            <input
              required
              placeholder={t('requests.fields.unit')}
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm"
            />
            <input
              type="number"
              min={1}
              required
              placeholder={t('requests.fields.budget')}
              value={form.budget}
              onChange={(e) => setForm({ ...form, budget: e.target.value })}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm"
            />
            <input
              required
              placeholder={t('requests.fields.currency')}
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value })}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm"
            />
            <input
              required
              placeholder={t('requests.fields.targetCountries')}
              value={form.targetCountries}
              onChange={(e) => setForm({ ...form, targetCountries: e.target.value })}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm"
            />
            {editingId && (
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-surface"
              >
                {allowedNextStatuses.map((st) => (
                  <option key={st} value={st}>
                    {t(`dashboard.statuses.${st}`)}
                  </option>
                ))}
              </select>
            )}
            <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                }}
                className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={createMutation.isPending || updateMutation.isPending}
                className="px-4 py-2 text-sm bg-[#064A9B] text-white rounded-lg hover:bg-navy disabled:opacity-50"
              >
                {t('common.save')}
              </button>
            </div>
          </form>
        )}

        {/* Search & Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-muted absolute top-3 start-3" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t('requests.searchPlaceholder')}
              className="w-full ps-10 pe-3 py-2 rounded-lg border border-gray-300 bg-surface text-sm"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg border border-gray-300 bg-surface text-sm"
          >
            <option value="">{t('requests.allStatuses')}</option>
            {PR_STATUSES.map((st) => (
              <option key={st} value={st}>
                {t(`dashboard.statuses.${st}`)}
              </option>
            ))}
          </select>
        </div>

        {/* Error State */}
        {error && (
          <div className="p-4 rounded-xl bg-danger/10 border border-danger/20 flex items-center justify-between gap-3 text-danger text-sm">
            <span>
              {t('common.error')} — {(error as Error).message}
            </span>
            <button
              onClick={() => refetch()}
              className="px-3 py-1.5 rounded-lg bg-danger text-white text-xs font-medium"
            >
              {t('dashboard.retry')}
            </button>
          </div>
        )}

        {/* Table */}
        <div className="bg-surface rounded-xl border border-gray-200 overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead className="bg-gray-50 border-b border-gray-200 text-muted">
              <tr>
                <th className="p-3 text-start">
                  <button onClick={() => toggleSort('title')} className="inline-flex items-center gap-1 font-semibold hover:text-navy">
                    <span>{t('requests.fields.title')}</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
                <th className="p-3 text-start">{t('requests.fields.productName')}</th>
                <th className="p-3 text-start">
                  <button onClick={() => toggleSort('quantity')} className="inline-flex items-center gap-1 font-semibold hover:text-navy">
                    <span>{t('requests.fields.quantity')}</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
                <th className="p-3 text-start">
                  <button onClick={() => toggleSort('budget')} className="inline-flex items-center gap-1 font-semibold hover:text-navy">
                    <span>{t('requests.fields.budget')}</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
                <th className="p-3 text-start">
                  <button onClick={() => toggleSort('status')} className="inline-flex items-center gap-1 font-semibold hover:text-navy">
                    <span>{t('requests.fields.status')}</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
                <th className="p-3 text-end">{t('suppliers.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={6} className="p-4">
                      <div className="h-5 bg-gray-100 rounded animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-muted">
                    {t('common.empty')}
                  </td>
                </tr>
              ) : (
                requests.map((r) => (
                  <tr key={r.id} className="hover:bg-gray-50 transition-colors">
                    <td className="p-3 font-medium text-navy">{r.title}</td>
                    <td className="p-3">{r.productName}</td>
                    <td className="p-3">
                      {r.quantity.toLocaleString(locale === 'ar' ? 'ar-SA' : 'en-US')} {r.unit}
                    </td>
                    <td className="p-3 font-semibold text-teal">
                      {formatCurrency(r.budget, r.currency, locale)}
                    </td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-medium ${
                          statusColors[r.status] || 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {t(`dashboard.statuses.${r.status}`)}
                      </span>
                    </td>
                    <td className="p-3 text-end">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => setSelectedId(r.id)}
                          className="p-1.5 rounded hover:bg-gray-100 text-navy"
                          title={t('suppliers.viewDetails')}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openEdit(r)}
                          className="p-1.5 rounded hover:bg-gray-100 text-[#064A9B]"
                          title={t('suppliers.edit')}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {r.status !== 'ARCHIVED' && (
                          <button
                            onClick={() => setArchiveTarget(r)}
                            className="p-1.5 rounded hover:bg-danger/10 text-danger"
                            title={t('requests.archive')}
                          >
                            <Archive className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between text-xs text-muted">
            <span>{t('suppliers.pageInfo', { page, totalPages, total })}</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="p-2 rounded-lg border border-gray-200 bg-surface disabled:opacity-40 hover:bg-gray-50"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="p-2 rounded-lg border border-gray-200 bg-surface disabled:opacity-40 hover:bg-gray-50"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Archive Confirmation Modal */}
        {archiveTarget && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="bg-surface rounded-xl border border-gray-200 max-w-sm w-full p-5 space-y-4">
              <h3 className="font-bold text-navy">{t('requests.confirmArchiveTitle')}</h3>
              <p className="text-sm text-muted">
                {t('requests.confirmArchiveBody', { title: archiveTarget.title })}
              </p>
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setArchiveTarget(null)}
                  className="px-4 py-2 text-sm border border-gray-300 rounded-lg"
                >
                  {t('common.cancel')}
                </button>
                <button
                  onClick={() => archiveMutation.mutate(archiveTarget.id)}
                  disabled={archiveMutation.isPending}
                  className="px-4 py-2 text-sm bg-danger text-white rounded-lg disabled:opacity-50"
                >
                  {t('requests.archive')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Detail Drawer with AI Workflow */}
        {selectedId && (
          <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
            <div className="bg-surface w-full max-w-lg h-full overflow-y-auto p-6 space-y-5 shadow-xl">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <h3 className="font-bold text-lg text-navy">{t('requests.details')}</h3>
                <button onClick={() => setSelectedId(null)} className="p-1.5 rounded-lg hover:bg-gray-100">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {detailLoading ? (
                <div className="space-y-3">
                  <div className="h-6 bg-gray-100 rounded animate-pulse" />
                  <div className="h-24 bg-gray-100 rounded animate-pulse" />
                </div>
              ) : detailData ? (
                <div className="space-y-5 text-sm">
                  <div>
                    <p className="text-lg font-bold text-navy">{detailData.title}</p>
                    <p className="text-xs text-muted mt-0.5">
                      {detailData.productName} · {detailData.quantity.toLocaleString()} {detailData.unit} ·{' '}
                      {formatCurrency(detailData.budget, detailData.currency, locale)}
                    </p>
                    <p className="text-xs text-muted mt-1">
                      {detailData.targetCountries.join(', ')}
                    </p>
                  </div>

                  {/* AI Workflow Actions */}
                  <div className="bg-bg p-3 rounded-xl border border-gray-200 space-y-2">
                    <p className="text-xs font-semibold text-navy">{t('requests.aiWorkflow')}</p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        disabled={aiActionMutation.isPending}
                        onClick={() =>
                          aiActionMutation.mutate({
                            endpoint: '/ai/agents/research/run',
                            purchaseRequestId: detailData.id,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#064A9B] text-white text-xs font-medium hover:bg-navy disabled:opacity-50"
                      >
                        <Bot className="w-3.5 h-3.5" />
                        <span>{t('requests.runResearch')}</span>
                      </button>
                      <button
                        disabled={aiActionMutation.isPending}
                        onClick={() =>
                          aiActionMutation.mutate({
                            endpoint: '/ai/agents/analysis/run',
                            purchaseRequestId: detailData.id,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal text-white text-xs font-medium hover:opacity-90 disabled:opacity-50"
                      >
                        <BarChart3 className="w-3.5 h-3.5" />
                        <span>{t('requests.runAnalysis')}</span>
                      </button>
                      <button
                        disabled={aiActionMutation.isPending}
                        onClick={() =>
                          aiActionMutation.mutate({
                            endpoint: '/ai/agents/communication/run',
                            purchaseRequestId: detailData.id,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-300 bg-surface text-navy text-xs font-medium hover:bg-gray-50 disabled:opacity-50"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>{t('requests.runCommunication')}</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-semibold text-navy mb-2">
                      {t('dashboard.quotations')} ({detailData.quotations?.length ?? 0})
                    </h4>
                    {detailData.quotations?.length ? (
                      <div className="space-y-2">
                        {detailData.quotations.map((q) => (
                          <div key={q.id} className="p-2.5 rounded-lg border border-gray-100 text-xs flex justify-between">
                            <span>{q.supplier?.companyName || q.status}</span>
                            <span className="font-semibold text-teal">
                              {formatCurrency(q.unitPrice, q.currency, locale)}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-muted">{t('common.empty')}</p>
                    )}
                  </div>

                  <div>
                    <h4 className="font-semibold text-navy mb-2">
                      {t('requests.aiDrafts')} ({detailData.aiDrafts?.length ?? 0})
                    </h4>
                    {detailData.aiDrafts?.length ? (
                      <div className="space-y-2">
                        {detailData.aiDrafts.map((d) => (
                          <div key={d.id} className="p-2.5 rounded-lg border border-gray-100 text-xs flex justify-between">
                            <span className="truncate">{d.subject || d.id}</span>
                            <span className="text-muted">{d.status}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-muted">{t('common.empty')}</p>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
