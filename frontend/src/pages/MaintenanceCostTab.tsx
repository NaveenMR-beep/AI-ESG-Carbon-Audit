import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { apiGet } from '../api/client';

interface CostData {
  total_expenditure: number;
  avg_cost_per_machine: number;
  department_costs: { Department: string; Maintenance_Cost: number }[];
  top_cost_machines: { Machine_ID: string; Department: string; Maintenance_Cost: number; Failure_Count: number; Downtime_Hours: number }[];
  monthly_trends: string;
  preventive_vs_corrective: string;
}

export const MaintenanceCostTab: React.FC = () => {
  const [data, setData] = useState<CostData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<CostData>('/api/maintenance/costs')
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="p-4 rounded-xl bg-rose-50 text-rose-700 text-sm">Error: {error}</div>;
  if (!data) return <div className="text-sm text-slate-500 py-10 text-center">Loading maintenance cost analysis...</div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Total Expenditure</p>
          <p className="text-2xl font-bold mt-1">${data.total_expenditure.toLocaleString()}</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Avg Cost / Machine</p>
          <p className="text-2xl font-bold mt-1">${data.avg_cost_per_machine.toLocaleString()}</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Monthly Cost Trend</p>
          <p className="text-sm font-medium text-slate-500 mt-2">{data.monthly_trends}</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Preventive vs Corrective</p>
          <p className="text-sm font-medium text-slate-500 mt-2">{data.preventive_vs_corrective}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold mb-4">Department-Wise Maintenance Costs</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.department_costs}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="Department" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="Maintenance_Cost" fill="#047857" radius={[4, 4, 0, 0]} name="Cost ($)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold mb-4">Highest-Cost Machines (Top 10)</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.top_cost_machines} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" tick={{ fontSize: 12 }} />
                <YAxis dataKey="Machine_ID" type="category" width={80} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="Maintenance_Cost" fill="#10b981" radius={[0, 4, 4, 0]} name="Cost ($)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <h2 className="text-sm font-semibold mb-4">Maintenance Cost Breakdown</h2>
        <table className="w-full text-sm text-left">
          <thead className="text-xs text-slate-500 uppercase border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="py-2 pr-4">Machine ID</th>
              <th className="py-2 pr-4">Department</th>
              <th className="py-2 pr-4">Failures</th>
              <th className="py-2 pr-4">Downtime (hrs)</th>
              <th className="py-2">Cost ($)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.top_cost_machines.map((m) => (
              <tr key={m.Machine_ID}>
                <td className="py-2 pr-4 font-medium">{m.Machine_ID}</td>
                <td className="py-2 pr-4">{m.Department}</td>
                <td className="py-2 pr-4">{m.Failure_Count}</td>
                <td className="py-2 pr-4">{m.Downtime_Hours}</td>
                <td className="py-2 font-semibold">${m.Maintenance_Cost.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
