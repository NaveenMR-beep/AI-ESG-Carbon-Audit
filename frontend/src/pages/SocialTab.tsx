import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { apiGet } from '../api/client';

interface SocialData {
  is_demo_data: boolean;
  kpis: {
    avg_satisfaction: number;
    total_safety_incidents: number;
    avg_training_hours: number;
    avg_training_completion: number;
    avg_retention_rate: number;
    total_community_investment: number;
  };
  department_summary: { department: string; employee_satisfaction_score: number; training_hours: number }[];
  diversity_breakdown: { gender: string; count: number }[];
}

export const SocialTab: React.FC = () => {
  const [data, setData] = useState<SocialData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<SocialData>('/api/esg/social').then(setData).catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="p-4 rounded-xl bg-rose-50 text-rose-700 text-sm">Error: {error}</div>;
  if (!data) return <div className="text-sm text-slate-500 py-10 text-center">Loading social performance...</div>;

  return (
    <div className="space-y-6">
      {data.is_demo_data && (
        <div className="px-4 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-medium text-amber-800 dark:text-amber-300">
          DEMO DATA — Displaying sample records from <code className="font-mono">data/social_performance.csv</code>. Replace with company HR data for production.
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Employee Satisfaction</p>
          <p className="text-2xl font-bold mt-1">{data.kpis.avg_satisfaction} / 100</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Employee Retention</p>
          <p className="text-2xl font-bold mt-1 text-emerald-700 dark:text-emerald-400">{data.kpis.avg_retention_rate}%</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Safety Incidents</p>
          <p className="text-2xl font-bold mt-1">{data.kpis.total_safety_incidents}</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Avg Training Hours</p>
          <p className="text-2xl font-bold mt-1">{data.kpis.avg_training_hours} hrs</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Training Completion</p>
          <p className="text-2xl font-bold mt-1">{data.kpis.avg_training_completion}%</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Community Investment</p>
          <p className="text-2xl font-bold mt-1">${data.kpis.total_community_investment.toLocaleString()}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold mb-4">Department Satisfaction Score</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.department_summary}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="department" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="employee_satisfaction_score" fill="#047857" radius={[4, 4, 0, 0]} name="Satisfaction" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold mb-4">Workforce Diversity Breakdown</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.diversity_breakdown}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="gender" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#10b981" radius={[4, 4, 0, 0]} name="Employees" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
