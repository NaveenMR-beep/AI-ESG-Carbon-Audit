import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart,
  Bar,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { apiGet } from '../api/client';

interface MaintenanceAnalyticsData {
  kpis: {
    total_failures: number;
    total_downtime_hours: number;
    total_maintenance_cost: number;
    avg_temperature: number;
  };
  department_failures: { Department: string; Failure_Count: number; Downtime_Hours: number; Maintenance_Cost: number }[];
  failure_distribution: { failure_count: number; machines: number }[];
  operating_vs_downtime: { Machine_ID: string; Operating_Hours: number; Downtime_Hours: number }[];
  top_machines: { Machine_ID: string; Department: string; Failure_Count: number; Downtime_Hours: number; Maintenance_Cost: number }[];
}

export const MaintenanceAnalytics: React.FC = () => {
  const [data, setData] = useState<MaintenanceAnalyticsData | null>(null);

  useEffect(() => {
    apiGet<MaintenanceAnalyticsData>('/api/maintenance/analytics').then(setData);
  }, []);

  if (!data) return <div className="text-sm text-slate-500 py-12 text-center">Loading maintenance analytics...</div>;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Total Failures</p>
          <p className="text-2xl font-bold mt-1">{data.kpis.total_failures}</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Machine Downtime</p>
          <p className="text-2xl font-bold mt-1">{data.kpis.total_downtime_hours.toLocaleString()} hrs</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Maintenance Cost</p>
          <p className="text-2xl font-bold mt-1">${data.kpis.total_maintenance_cost.toLocaleString()}</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Avg Temperature</p>
          <p className="text-2xl font-bold mt-1">{data.kpis.avg_temperature} °C</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold mb-4">Department-wise Failure Analysis</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.department_failures}>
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
          <h2 className="text-sm font-semibold mb-4">Operating Hours vs Downtime</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="Operating_Hours" name="Operating Hours" tick={{ fontSize: 12 }} />
                <YAxis dataKey="Downtime_Hours" name="Downtime Hours" tick={{ fontSize: 12 }} />
                <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                <Scatter data={data.operating_vs_downtime} fill="#10b981" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <h2 className="text-sm font-semibold mb-4">Top Machines with Failures</h2>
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
            {data.top_machines.map((m) => (
              <tr key={m.Machine_ID}>
                <td className="py-2.5 pr-4 font-medium">{m.Machine_ID}</td>
                <td className="py-2.5 pr-4">{m.Department}</td>
                <td className="py-2.5 pr-4 font-semibold text-rose-600">{m.Failure_Count}</td>
                <td className="py-2.5 pr-4">{m.Downtime_Hours}</td>
                <td className="py-2.5">${m.Maintenance_Cost.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </motion.div>
  );
};
