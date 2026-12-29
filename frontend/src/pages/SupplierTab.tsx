import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { apiGet } from '../api/client';

interface SupplierData {
  is_demo_data: boolean;
  latest_period: string;
  kpis: {
    avg_supplier_esg: number;
    avg_sustainable_sourcing: number;
    avg_compliance_rate: number;
    total_supplier_emissions: number;
    avg_env_score: number;
  };
  risk_distribution: { risk: string; count: number }[];
  suppliers: {
    supplier_id: string;
    supplier_name: string;
    country: string;
    supplier_esg_score: number;
    supplier_carbon_emissions: number;
    supplier_risk_level: string;
    certification_status: string;
  }[];
}

export const SupplierTab: React.FC = () => {
  const [data, setData] = useState<SupplierData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<SupplierData>('/api/esg/suppliers').then(setData).catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="p-4 rounded-xl bg-rose-50 text-rose-700 text-sm">Error: {error}</div>;
  if (!data) return <div className="text-sm text-slate-500 py-10 text-center">Loading supplier sustainability...</div>;

  return (
    <div className="space-y-6">
      {data.is_demo_data && (
        <div className="px-4 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-medium text-amber-800 dark:text-amber-300">
          DEMO DATA — Displaying sample records from <code className="font-mono">data/supplier_sustainability.csv</code> ({data.latest_period}).
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Avg Supplier ESG</p>
          <p className="text-2xl font-bold mt-1 text-emerald-700 dark:text-emerald-400">{data.kpis.avg_supplier_esg} / 100</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Sustainable Sourcing</p>
          <p className="text-2xl font-bold mt-1">{data.kpis.avg_sustainable_sourcing}%</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Supplier Compliance</p>
          <p className="text-2xl font-bold mt-1">{data.kpis.avg_compliance_rate}%</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Supplier Emissions</p>
          <p className="text-2xl font-bold mt-1">{data.kpis.total_supplier_emissions} t</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Avg Env Score</p>
          <p className="text-2xl font-bold mt-1">{data.kpis.avg_env_score} / 100</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold mb-4">Supplier ESG Score Comparison</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.suppliers}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="supplier_name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="supplier_esg_score" fill="#047857" radius={[4, 4, 0, 0]} name="ESG Score" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold mb-4">Supplier Risk Distribution</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.risk_distribution}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="risk" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#10b981" radius={[4, 4, 0, 0]} name="Suppliers" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <h2 className="text-sm font-semibold mb-4">Supplier Sustainability Directory</h2>
        <table className="w-full text-sm text-left">
          <thead className="text-xs text-slate-500 uppercase border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="py-2 pr-4">Supplier</th>
              <th className="py-2 pr-4">Country</th>
              <th className="py-2 pr-4">ESG Score</th>
              <th className="py-2 pr-4">Emissions (t)</th>
              <th className="py-2 pr-4">Risk</th>
              <th className="py-2">Certification</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.suppliers.map((s) => (
              <tr key={s.supplier_id}>
                <td className="py-2 pr-4 font-medium">{s.supplier_name}</td>
                <td className="py-2 pr-4">{s.country}</td>
                <td className="py-2 pr-4 font-semibold">{s.supplier_esg_score}</td>
                <td className="py-2 pr-4">{s.supplier_carbon_emissions}</td>
                <td className="py-2 pr-4">{s.supplier_risk_level}</td>
                <td className="py-2">{s.certification_status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
