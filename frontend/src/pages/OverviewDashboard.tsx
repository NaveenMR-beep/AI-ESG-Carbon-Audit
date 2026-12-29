import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  AreaChart,
  Area,
} from 'recharts';
import { Cloud, Zap, Award, AlertTriangle, DollarSign, Activity } from 'lucide-react';
import { apiGet } from '../api/client';

interface DashboardData {
  kpis: {
    total_co2_tons: number;
    avg_co2_tons: number;
    renewable_energy_kwh: number;
    renewable_share_pct: number;
    esg_score: number;
    total_machine_failures: number;
    total_maintenance_cost: number;
    total_downtime_hours: number;
  };
  department_emissions: { Department: string; emissions: number }[];
  monthly_trend: { Month: string; emissions: number; renewable: number }[];
  insights: string[];
}

export const OverviewDashboard: React.FC = () => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<DashboardData>('/api/dashboard')
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  if (error) {
    return (
      <div className="p-6 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300">
        Failed to load dashboard data: {error}
      </div>
    );
  }

  if (!data) {
    return <div className="text-sm text-slate-500 py-12 text-center">Loading overview metrics...</div>;
  }

  const kpiCards = [
    { label: 'Total CO₂ Emissions', value: `${data.kpis.total_co2_tons.toLocaleString()} t`, icon: Cloud, accent: 'text-emerald-700 dark:text-emerald-400' },
    { label: 'Avg Carbon Emissions', value: `${data.kpis.avg_co2_tons.toLocaleString()} t`, icon: Activity, accent: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'Renewable Energy', value: `${data.kpis.renewable_energy_kwh.toLocaleString()} kWh`, sub: `${data.kpis.renewable_share_pct}% of electricity`, icon: Zap, accent: 'text-amber-600 dark:text-amber-400' },
    { label: 'ESG Score', value: `${data.kpis.esg_score} / 100`, icon: Award, accent: 'text-emerald-700 dark:text-emerald-400' },
    { label: 'Total Machine Failures', value: data.kpis.total_machine_failures.toLocaleString(), icon: AlertTriangle, accent: 'text-rose-600 dark:text-rose-400' },
    { label: 'Maintenance Costs', value: `$${data.kpis.total_maintenance_cost.toLocaleString()}`, icon: DollarSign, accent: 'text-slate-700 dark:text-slate-300' },
  ];

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-start justify-between"
            >
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  {card.label}
                </p>
                <p className="text-2xl font-bold mt-2">{card.value}</p>
                {card.sub && <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{card.sub}</p>}
              </div>
              <div className={`p-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 ${card.accent}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <h2 className="text-sm font-semibold mb-4">Department CO₂ Emissions (Tons)</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.department_emissions}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="Department" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="emissions" fill="#047857" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <h2 className="text-sm font-semibold mb-4">Monthly Emission &amp; Renewable Trend</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.monthly_trend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="Month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Area type="monotone" dataKey="emissions" stroke="#047857" fill="#10b981" fillOpacity={0.2} name="CO₂ (Tons)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
        <h2 className="text-sm font-semibold mb-3">Sustainability Insights</h2>
        <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
          {data.insights.map((insight, idx) => (
            <li key={idx} className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" />
              <span>{insight}</span>
            </li>
          ))}
        </ul>
      </div>
    </motion.div>
  );
};
