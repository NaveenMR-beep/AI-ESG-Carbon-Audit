import React, { useEffect, useState } from 'react';
import { apiGet } from '../api/client';

interface HealthData {
  avg_health_score: number;
  condition_counts: { Healthy: number; Warning: number; Critical: number };
  factors: { avg_temperature: number; avg_vibration: number; avg_downtime_hours: number };
  machines_requiring_attention: {
    Machine_ID: string;
    Department: string;
    health_score: number;
    condition: string;
    Temperature: number;
    Vibration: number;
    Failure_Count: number;
  }[];
}

export const MachineHealthTab: React.FC = () => {
  const [data, setData] = useState<HealthData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<HealthData>('/api/maintenance/health')
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="p-4 rounded-xl bg-rose-50 text-rose-700 text-sm">Error: {error}</div>;
  if (!data) return <div className="text-sm text-slate-500 py-10 text-center">Loading machine health insights...</div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Avg Health Score</p>
          <p className="text-2xl font-bold mt-1 text-emerald-700 dark:text-emerald-400">{data.avg_health_score} / 100</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Healthy Machines</p>
          <p className="text-2xl font-bold mt-1 text-emerald-600">{data.condition_counts.Healthy}</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Warning</p>
          <p className="text-2xl font-bold mt-1 text-amber-600">{data.condition_counts.Warning}</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Critical</p>
          <p className="text-2xl font-bold mt-1 text-rose-600">{data.condition_counts.Critical}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
          <h2 className="text-sm font-semibold">Factors Affecting Health</h2>
          <div className="text-sm space-y-2 text-slate-600 dark:text-slate-300">
            <p>Avg Temperature: <strong>{data.factors.avg_temperature} °C</strong></p>
            <p>Avg Vibration: <strong>{data.factors.avg_vibration}</strong></p>
            <p>Avg Downtime: <strong>{data.factors.avg_downtime_hours} hrs</strong></p>
          </div>
          <h3 className="text-xs font-semibold uppercase text-slate-500 pt-3">Recommendations</h3>
          <ul className="text-sm space-y-1.5 text-slate-600 dark:text-slate-300">
            <li>• Prioritize inspection for {data.condition_counts.Critical} critical and {data.condition_counts.Warning} warning machines.</li>
            <li>• Monitor vibration and temperature spikes on high-failure units.</li>
          </ul>
        </div>

        <div className="lg:col-span-2 p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <h2 className="text-sm font-semibold mb-4">Machines Requiring Attention</h2>
          {data.machines_requiring_attention.length === 0 ? (
            <p className="text-sm text-slate-500">All machines are currently in Healthy condition.</p>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 uppercase border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2 pr-4">Machine ID</th>
                  <th className="py-2 pr-4">Department</th>
                  <th className="py-2 pr-4">Health</th>
                  <th className="py-2 pr-4">Condition</th>
                  <th className="py-2 pr-4">Temp (°C)</th>
                  <th className="py-2">Failures</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.machines_requiring_attention.map((m) => (
                  <tr key={m.Machine_ID}>
                    <td className="py-2 pr-4 font-medium">{m.Machine_ID}</td>
                    <td className="py-2 pr-4">{m.Department}</td>
                    <td className="py-2 pr-4 font-semibold">{m.health_score}</td>
                    <td className="py-2 pr-4">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${m.condition === 'Critical' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'}`}>
                        {m.condition}
                      </span>
                    </td>
                    <td className="py-2 pr-4">{m.Temperature}</td>
                    <td className="py-2">{m.Failure_Count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
