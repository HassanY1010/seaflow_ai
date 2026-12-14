'use client';

import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import {
  Plus,
  Search,
  ExternalLink,
  Pencil,
  Trash2,
  Eye,
  X,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';

interface Supplier {
  id: string;
  companyName: string;
  country: string;
  website?: string;
  email?: string;
  phone?: string;
  productCategory: string;
  status: string;
  sourceUrl?: string;
  isDemo: boolean;
  createdAt?: string;
}

interface SupplierDetail extends Supplier {
  productDescription?: string;
  notes?: string;
  contacts: Array<{ id: string; fullName: string; email?: string; phone?: string; role?: string }>;
  quotations: Array<{ id: string; unitPrice: number; currency: string; status: string; createdAt: string }>;
}

interface SuppliersResponse {
  data: Supplier[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

const SUPPLIER_STATUSES = [
  'DISCOVERED',
  'UNVERIFIED',
  'CONTACTED',
  'RESPONDED',
  'QUALIFIED',
  'REJECTED',
] as const;

const statusColors: Record<string, string> = {
  DISCOVERED: 'bg-gray-100 text-gray-700',
  UNVERIFIED: 'bg-warning/15 text-warning',
  CONTACTED: 'bg-primary/10 text-primary',
  RESPONDED: 'bg-teal/15 text-teal',
  QUALIFIED: 'bg-success/15 text-success',
  REJECTED: 'bg-danger/15 text-danger',
};

const emptyForm = {
  companyName: '',
  country: '',
  productCategory: 'Frozen Shrimp',
  email: '',
  phone: '',
  website: '',
  status: 'DISCOVERED',
  notes: '',
};

export default function SuppliersPage() {
  const t = useTranslations();
  const locale = useLocale();
  const qc = useQueryClient();

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [countryFilter, setCountryFilter] = useState('');
  const [sortBy, setSortBy] = useState<'createdAt' | 'companyName' | 'country' | 'productCategory' | 'status'>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Supplier | null>(null);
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
  if (countryFilter) queryParams.set('country', countryFilter);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['suppliers', debouncedSearch, statusFilter, countryFilter, sortBy, sortOrder, page],
    queryFn: () => apiFetch<SuppliersResponse>(`/suppliers?${queryParams.toString()}`),
  });

  const { data: detailData, isLoading: detailLoading } = useQuery({
    queryKey: ['supplier-detail', selectedId],
    queryFn: () => apiFetch<SupplierDetail>(`/suppliers/${selectedId}`),
    enabled: Boolean(selectedId),
  });

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ['suppliers'] });
    qc.invalidateQueries({ queryKey: ['dashboard-overview'] });
  };

  const createMutation = useMutation({
    mutationFn: (body: typeof form) =>
      apiFetch('/suppliers', { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: () => {
      invalidateAll();
      setShowForm(false);
      setForm(emptyForm);
      setFeedback({ type: 'success', message: t('suppliers.createdSuccess') });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', message: err.message });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: typeof form }) =>
      apiFetch(`/suppliers/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    onSuccess: () => {
      invalidateAll();
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);
      setFeedback({ type: 'success', message: t('suppliers.updatedSuccess') });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', message: err.message });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/suppliers/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      invalidateAll();
      setDeleteTarget(null);
      if (selectedId === deleteTarget?.id) setSelectedId(null);
      setFeedback({ type: 'success', message: t('suppliers.deletedSuccess') });
    },
    onError: (err: Error) => {
      setDeleteTarget(null);
      setFeedback({ type: 'error', message: err.message });
    },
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

  const openEdit = (s: Supplier) => {
    setEditingId(s.id);
    setForm({
      companyName: s.companyName,
      country: s.country,
      productCategory: s.productCategory,
      email: s.email || '',
      phone: s.phone || '',
      website: s.website || '',
      status: s.status,
      notes: '',
    });
    setShowForm(true);
  };

  const suppliers = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-navy">{t('nav.suppliers')}</h2>
            <p className="text-xs text-muted mt-0.5">
              {t('suppliers.subtitle', { count: total.toLocaleString(locale === 'ar' ? 'ar-SA' : 'en-US') })}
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
            <span>{t('suppliers.add')}</span>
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
                updateMutation.mutate({ id: editingId, body: form });
              } else {
                createMutation.mutate(form);
              }
            }}
            className="bg-surface p-5 rounded-xl border border-gray-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
          >
            <input
              required
              placeholder={t('suppliers.fields.companyName')}
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm"
            />
            <input
              required
              placeholder={t('suppliers.fields.country')}
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm"
            />
            <input
              required
              placeholder={t('suppliers.fields.productCategory')}
              value={form.productCategory}
              onChange={(e) => setForm({ ...form, productCategory: e.target.value })}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm"
            />
            <input
              type="email"
              placeholder={t('suppliers.fields.email')}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm"
            />
            <input
              placeholder={t('suppliers.fields.phone')}
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm"
            />
            <input
              placeholder={t('suppliers.fields.website')}
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm"
            />
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-surface"
            >
              {SUPPLIER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {t(`suppliers.statuses.${st}`)}
                </option>
              ))}
            </select>
            <div className="sm:col-span-2 flex justify-end gap-2 items-center">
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
              placeholder={t('suppliers.searchPlaceholder')}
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
            <option value="">{t('suppliers.allStatuses')}</option>
            {SUPPLIER_STATUSES.map((st) => (
              <option key={st} value={st}>
                {t(`suppliers.statuses.${st}`)}
              </option>
            ))}
          </select>

          <input
            value={countryFilter}
            onChange={(e) => {
              setCountryFilter(e.target.value);
              setPage(1);
            }}
            placeholder={t('suppliers.filterCountry')}
            className="px-3 py-2 rounded-lg border border-gray-300 bg-surface text-sm w-40"
          />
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
                  <button
                    onClick={() => toggleSort('companyName')}
                    className="inline-flex items-center gap-1 font-semibold hover:text-navy"
                  >
                    <span>{t('suppliers.fields.companyName')}</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
                <th className="p-3 text-start">
                  <button
                    onClick={() => toggleSort('country')}
                    className="inline-flex items-center gap-1 font-semibold hover:text-navy"
                  >
                    <span>{t('suppliers.fields.country')}</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
                <th className="p-3 text-start">
                  <button
                    onClick={() => toggleSort('productCategory')}
                    className="inline-flex items-center gap-1 font-semibold hover:text-navy"
                  >
                    <span>{t('suppliers.fields.productCategory')}</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
                <th className="p-3 text-start">
                  <button
                    onClick={() => toggleSort('status')}
                    className="inline-flex items-center gap-1 font-semibold hover:text-navy"
                  >
                    <span>{t('suppliers.fields.status')}</span>
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  </button>
                </th>
                <th className="p-3 text-start">{t('suppliers.fields.source')}</th>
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
              ) : suppliers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-muted">
                    {t('common.empty')}
                  </td>
                </tr>
              ) : (
                suppliers.map((s) => (
                  <tr key={s.id} className="hover:bg-gray-50 transition-colors">
                    <td className="p-3 font-medium text-navy">
                      {s.companyName}
                      {s.isDemo && (
                        <span className="ms-2 text-[11px] px-2 py-0.5 rounded bg-warning/20 text-ink">
                          {t('common.demoBadge')}
                        </span>
                      )}
                    </td>
                    <td className="p-3">{s.country}</td>
                    <td className="p-3">{s.productCategory}</td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-medium ${
                          statusColors[s.status] || 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {t(`suppliers.statuses.${s.status}`)}
                      </span>
                    </td>
                    <td className="p-3">
                      {s.sourceUrl ? (
                        <a
                          href={s.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#064A9B] inline-flex items-center gap-1 hover:underline"
                        >
                          <span>{t('suppliers.link')}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-muted">-</span>
                      )}
                    </td>
                    <td className="p-3 text-end">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => setSelectedId(s.id)}
                          className="p-1.5 rounded hover:bg-gray-100 text-navy"
                          title={t('suppliers.viewDetails')}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openEdit(s)}
                          className="p-1.5 rounded hover:bg-gray-100 text-[#064A9B]"
                          title={t('suppliers.edit')}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(s)}
                          className="p-1.5 rounded hover:bg-danger/10 text-danger"
                          title={t('suppliers.delete')}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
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
            <span>
              {t('suppliers.pageInfo', { page, totalPages, total })}
            </span>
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

        {/* Delete Confirmation Modal */}
        {deleteTarget && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="bg-surface rounded-xl border border-gray-200 max-w-sm w-full p-5 space-y-4">
              <h3 className="font-bold text-navy">{t('suppliers.confirmDeleteTitle')}</h3>
              <p className="text-sm text-muted">
                {t('suppliers.confirmDeleteBody', { name: deleteTarget.companyName })}
              </p>
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setDeleteTarget(null)}
                  className="px-4 py-2 text-sm border border-gray-300 rounded-lg"
                >
                  {t('common.cancel')}
                </button>
                <button
                  onClick={() => deleteMutation.mutate(deleteTarget.id)}
                  disabled={deleteMutation.isPending}
                  className="px-4 py-2 text-sm bg-danger text-white rounded-lg disabled:opacity-50"
                >
                  {t('suppliers.delete')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Detail Drawer */}
        {selectedId && (
          <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
            <div className="bg-surface w-full max-w-md h-full overflow-y-auto p-6 space-y-5 shadow-xl">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <h3 className="font-bold text-lg text-navy">{t('suppliers.details')}</h3>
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
                    <p className="text-lg font-bold text-navy">{detailData.companyName}</p>
                    <p className="text-xs text-muted mt-0.5">
                      {detailData.country} · {detailData.productCategory}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-2 bg-bg p-3 rounded-lg text-xs">
                    {detailData.email && <p><span className="font-semibold">{t('suppliers.fields.email')}:</span> {detailData.email}</p>}
                    {detailData.phone && <p><span className="font-semibold">{t('suppliers.fields.phone')}:</span> {detailData.phone}</p>}
                    {detailData.website && <p><span className="font-semibold">{t('suppliers.fields.website')}:</span> {detailData.website}</p>}
                  </div>

                  <div>
                    <h4 className="font-semibold text-navy mb-2">
                      {t('suppliers.contacts')} ({detailData.contacts?.length ?? 0})
                    </h4>
                    {detailData.contacts?.length ? (
                      <div className="space-y-2">
                        {detailData.contacts.map((c) => (
                          <div key={c.id} className="p-2.5 rounded-lg border border-gray-100 text-xs">
                            <p className="font-medium text-navy">{c.fullName}</p>
                            {c.email && <p className="text-muted">{c.email}</p>}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-muted">{t('common.empty')}</p>
                    )}
                  </div>

                  <div>
                    <h4 className="font-semibold text-navy mb-2">
                      {t('suppliers.quotations')} ({detailData.quotations?.length ?? 0})
                    </h4>
                    {detailData.quotations?.length ? (
                      <div className="space-y-2">
                        {detailData.quotations.map((q) => (
                          <div key={q.id} className="p-2.5 rounded-lg border border-gray-100 text-xs flex justify-between">
                            <span>{q.status}</span>
                            <span className="font-semibold text-teal">
                              {q.unitPrice.toLocaleString()} {q.currency}
                            </span>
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
