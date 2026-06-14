'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { Plus, Search, ExternalLink } from 'lucide-react';

interface Supplier {
  id: string;
  companyName: string;
  country: string;
  website?: string;
  email?: string;
  productCategory: string;
  status: string;
  sourceUrl?: string;
  isDemo: boolean;
}

export default function SuppliersPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ companyName: '', country: '', productCategory: 'Frozen Shrimp', email: '', website: '' });

  const { data: suppliers = [], isLoading } = useQuery({
    queryKey: ['suppliers', search],
    queryFn: () => apiFetch<Supplier[]>(`/suppliers${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  });

  const createMutation = useMutation({
    mutationFn: (body: typeof form) => apiFetch('/suppliers', { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['suppliers'] });
      setShowForm(false);
      setForm({ companyName: '', country: '', productCategory: 'Frozen Shrimp', email: '', website: '' });
    },
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-xl font-bold text-navy">إدارة الموردين</h2>
          <button
            onClick={() => setShowForm(!showForm)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:bg-navy"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة مورد</span>
          </button>
        </div>

        {showForm && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate(form);
            }}
            className="bg-surface p-5 rounded-xl border border-gray-200 grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            <input
              required
              placeholder="اسم الشركة"
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm"
            />
            <input
              required
              placeholder="الدولة (مثل: India, Vietnam)"
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm"
            />
            <input
              placeholder="البريد الإلكتروني"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm"
            />
            <input
              placeholder="الموقع الإلكتروني"
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm"
            />
            <div className="sm:col-span-2 flex justify-end gap-2">
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-sm border rounded-lg">
                إلغاء
              </button>
              <button type="submit" disabled={createMutation.isPending} className="px-4 py-2 text-sm bg-primary text-white rounded-lg">
                حفظ المورد
              </button>
            </div>
          </form>
        )}

        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-muted absolute top-3 start-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث باسم المورد أو الدولة..."
            className="w-full ps-10 pe-3 py-2 rounded-lg border border-gray-300 bg-surface text-sm"
          />
        </div>

        <div className="bg-surface rounded-xl border border-gray-200 overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead className="bg-gray-50 border-b border-gray-200 text-muted">
              <tr>
                <th className="p-3 text-start">الشركة</th>
                <th className="p-3 text-start">الدولة</th>
                <th className="p-3 text-start">الفئة</th>
                <th className="p-3 text-start">الحالة</th>
                <th className="p-3 text-start">المصدر</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr><td colSpan={5} className="p-6 text-center text-muted">جاري التحميل...</td></tr>
              ) : suppliers.length === 0 ? (
                <tr><td colSpan={5} className="p-6 text-center text-muted">لا يوجد موردون مسجلون</td></tr>
              ) : (
                suppliers.map((s) => (
                  <tr key={s.id} className="hover:bg-gray-50">
                    <td className="p-3 font-medium">
                      {s.companyName}
                      {s.isDemo && <span className="ms-2 text-xs px-2 py-0.5 rounded bg-warning/20 text-ink">تجريبي</span>}
                    </td>
                    <td className="p-3">{s.country}</td>
                    <td className="p-3">{s.productCategory}</td>
                    <td className="p-3">
                      <span className="px-2 py-1 rounded-full text-xs bg-primary/10 text-primary">{s.status}</span>
                    </td>
                    <td className="p-3">
                      {s.sourceUrl ? (
                        <a href={s.sourceUrl} target="_blank" rel="noreferrer" className="text-primary inline-flex items-center gap-1 hover:underline">
                          <span>رابط</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-muted">-</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
