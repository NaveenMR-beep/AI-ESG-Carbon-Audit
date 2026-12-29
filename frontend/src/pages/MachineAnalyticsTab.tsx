import React, { useEffect, useState } from 'react';
import { BarChart, Bar, ScatterChart, Scatter, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { apiGet } from '../api/client';

interface MachineRecord {
  Machine_ID: string;
  Department: string;
  Operating_Hours: number;
  Temperature: number;
  Vibration: number;
  Downtime_Hours: number;
  Failure_Count: number;
}

export const MachineAnalyticsTab: React.FC = () => {
  const [machines, setMachines] = useState<MachineRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<{ machines: MachineRecord[] }>('/api/maintenance/machines')
      .then((res) => setMachines(res.machines))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (error) return <div className="p-4 rounded-xl bg-rose-50 text-rose-700 text-sm">Error: {error}</div>;
  if (loading) return <div className="text-sm text-slate-500 py-10 text-center">Loading machine analytics...</div>;

  const top15 = [...machines].sort((a, b) => b.Failure_Count - a.Failure_Count).slice(0, 15);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold mb-4">Machine-Wise Failure Counts (Top 15)</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={top15}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="Machine_ID" tick={{ fontSize: 11 }} />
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
                <Scatter data={machines} fill="#10b981" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <h2 className="text-sm font-semibold mb-4">Detailed Machine Analytics ({machines.length} Machines)</h2>
        <table className="w-full text-sm text-left">
          <thead className="text-xs text-slate-500 uppercase border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="py-2 pr-4">Machine ID</th>
              <th className="py-2 pr-4">Department</th>
              <th className="py-2 pr-4">Operating Hrs</th>
              <th className="py-2 pr-4">Temp (°C)</th>
              <th className="py-2 pr-4">Vibration</th>
              <th className="py-2 pr-4">Downtime (hrs)</th>
              <th className="py-2">Failures</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {machines.slice(0, 20).map((m) => (
              <tr key={m.Machine_ID}>
                <td className="py-2 pr-4 font-medium">{m.Machine_ID}</td>
                <td className="py-2 pr-4">{m.Department}</td>
                <td className="py-2 pr-4">{m.Operating_Hours}</td>
                <td className="py-2 pr-4">{m.Temperature}</td>
                <td className="py-2 pr-4">{m.Vibration}</td>
                <td className="py-2 pr-4">{m.Downtime_Hours}</td>
                <td className="py-2 font-semibold">{m.Failure_Count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
