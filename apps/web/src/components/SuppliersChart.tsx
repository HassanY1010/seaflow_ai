'use client';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';

export function SuppliersChart({
  data,
  countLabel = 'Suppliers',
}: {
  data: Array<{ country: string; count: number }>;
  countLabel?: string;
}) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
        <XAxis dataKey="country" fontSize={12} tickLine={false} axisLine={false} />
        <YAxis allowDecimals={false} fontSize={12} tickLine={false} axisLine={false} />
        <Tooltip
          cursor={{ fill: 'rgba(6, 74, 155, 0.06)' }}
          formatter={(value: number) => [value.toLocaleString(), countLabel]}
          contentStyle={{
            borderRadius: '8px',
            border: '1px solid #E5E7EB',
            fontSize: '12px',
          }}
        />
        <Bar dataKey="count" fill="#064A9B" radius={[6, 6, 0, 0]} maxBarSize={48} />
      </BarChart>
    </ResponsiveContainer>
  );
}
