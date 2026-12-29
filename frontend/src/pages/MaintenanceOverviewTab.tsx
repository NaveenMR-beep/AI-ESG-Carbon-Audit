import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { apiGet } from '../api/client';

interface OverviewData {
  kpis: {
    total_failures: number;
    total_downtime_hours: number;
    total_maintenance_cost: number;
    avg_temperature: number;
  };
  department_failures: { Department: string; Failure_Count: number; Downtime_Hours: number }[];
  top_machines: { Machine_ID: string; Department: string; Failure_Count: number; Downtime_Hours: number }[];
}

interface MachinesSummary {
  total_machines: number;
  avg_health_score: number;
}

export const MaintenanceOverviewTab: React.FC = () => {
  const [analytics, setAnalytics] = useState<OverviewData | null>(null);
  const [summary, setSummary] = useState<MachinesSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      apiGet<OverviewData>('/api/maintenance/analytics'),
      apiGet<MachinesSummary>('/api/maintenance/machines'),
    ])
      .then(([a, s]) => {
        setAnalytics(a);
        setSummary(s);
      })
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="p-4 rounded-xl bg-rose-50 text-rose-700 text-sm">Error: {error}</div>;
  if (!analytics || !summary) return <div className="text-sm text-slate-500 py-10 text-center">Loading maintenance overview...</div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Total Machines</p>
          <p className="text-2xl font-bold mt-1">{summary.total_machines}</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Total Failures</p>
          <p className="text-2xl font-bold mt-1">{analytics.kpis.total_failures}</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Downtime Hours</p>
          <p className="text-2xl font-bold mt-1">{analytics.kpis.total_downtime_hours.toLocaleString()}</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Maintenance Cost</p>
          <p className="text-2xl font-bold mt-1">${analytics.kpis.total_maintenance_cost.toLocaleString()}</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Avg Health Score</p>
          <p className="text-2xl font-bold mt-1 text-emerald-700 dark:text-emerald-400">{summary.avg_health_score} / 100</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold mb-4">Failures by Department</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.department_failures}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="Department" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="Failure_Count" fill="#047857" radius={[4, 4, 0, 0]} name="Failures" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold mb-3">Overall Maintenance Summary</h2>
          <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <li>• Fleet size: <strong>{summary.total_machines}</strong> monitored machines.</li>
            <li>• Average operating temperature: <strong>{analytics.kpis.avg_temperature} °C</strong>.</li>
            <li>• Monthly trend: <strong>Data not available</strong> (dataset has no date column).</li>
          </ul>
          <h3 className="text-xs font-semibold uppercase text-slate-500 mt-5 mb-2">Highest-Failure Machines</h3>
          <div className="space-y-1.5 text-sm">
            {analytics.top_machines.slice(0, 4).map((m) => (
              <div key={m.Machine_ID} className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span>{m.Machine_ID} ({m.Department})</span>
                <span className="font-semibold text-rose-600">{m.Failure_Count} failures</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
