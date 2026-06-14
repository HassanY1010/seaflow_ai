'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/AppShell';
import { apiFetch } from '@/lib/api';
import { Plus } from 'lucide-react';

interface PurchaseRequest {
  id: string;
  title: string;
  productName: string;
  quantity: number;
  unit: string;
  targetCountries: string[];
  budget: number;
  currency: string;
  status: string;
  isDemo: boolean;
}

export default function PurchaseRequestsPage() {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    title: 'طلب شراء 5,000 كجم روبيان مجمد',
    productName: 'Frozen Shrimp',
    productCategory: 'Frozen Seafood',
    quantity: 5000,
    unit: 'KG',
    targetCountries: 'India, Vietnam, Ecuador',
    budget: 25000,
    currency: 'USD',
    shippingRequirements: 'Cold Chain Shipping',
  });

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['purchase-requests'],
    queryFn: () => apiFetch<PurchaseRequest[]>('/purchase-requests'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/purchase-requests', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          quantity: Number(form.quantity),
          budget: Number(form.budget),
          targetCountries: form.targetCountries.split(',').map((c) => c.trim()).filter(Boolean),
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['purchase-requests'] });
      setShowForm(false);
    },
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-navy">طلبات الشراء</h2>
          <button
            onClick={() => setShowForm(!showForm)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:bg-navy"
          >
            <Plus className="w-4 h-4" />
            <span>إنشاء طلب شراء</span>
          </button>
        </div>

        {showForm && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate();
            }}
            className="bg-surface p-5 rounded-xl border border-gray-200 grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            <input
              required
              placeholder="عنوان الطلب"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm"
            />
            <input
              required
              placeholder="اسم المنتج"
              value={form.productName}
              onChange={(e) => setForm({ ...form, productName: e.target.value })}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm"
            />
            <input
              type="number"
              required
              placeholder="الكمية"
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm"
            />
            <input
              type="number"
              required
              placeholder="الميزانية (USD)"
              value={form.budget}
              onChange={(e) => setForm({ ...form, budget: Number(e.target.value) })}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm"
            />
            <input
              required
              placeholder="الدول المستهدفة (مفصولة بفاصلة)"
              value={form.targetCountries}
              onChange={(e) => setForm({ ...form, targetCountries: e.target.value })}
              className="sm:col-span-2 px-3 py-2 rounded-lg border border-gray-300 text-sm"
            />
            <div className="sm:col-span-2 flex justify-end gap-2">
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-sm border rounded-lg">
                إلغاء
              </button>
              <button type="submit" disabled={createMutation.isPending} className="px-4 py-2 text-sm bg-primary text-white rounded-lg">
                حفظ الطلب
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {isLoading ? (
            <div className="p-6 text-muted">جاري التحميل...</div>
          ) : requests.length === 0 ? (
            <div className="p-6 text-muted">لا توجد طلبات شراء</div>
          ) : (
            requests.map((r) => (
              <div key={r.id} className="bg-surface p-5 rounded-xl border border-gray-200 space-y-2">
                <div className="flex items-start justify-between">
                  <h3 className="font-bold text-navy">{r.title}</h3>
                  <span className="px-2 py-1 rounded-full text-xs bg-teal/10 text-teal">{r.status}</span>
                </div>
                <p className="text-sm text-muted">
                  المنتج: {r.productName} | الكمية: {r.quantity.toLocaleString()} {r.unit}
                </p>
                <p className="text-sm text-muted">الدول المستهدفة: {r.targetCountries.join('، ')}</p>
                <p className="text-sm font-semibold text-primary">
                  الميزانية: {r.budget.toLocaleString()} {r.currency}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
