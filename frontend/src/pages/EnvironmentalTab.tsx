import React, { useEffect, useState } from 'react';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { apiGet } from '../api/client';

interface DashboardData {
  kpis: {
    total_co2_tons: number;
    renewable_energy_kwh: number;
    renewable_share_pct: number;
    esg_score: number;
  };
  department_emissions: { Department: string; emissions: number }[];
  monthly_trend: { Month: string; emissions: number }[];
}

interface AccountingData {
  scopes: { scope: string; tons: number; factor: string }[];
}

interface ForecastData {
  metrics: { r2_score: number };
}

export const EnvironmentalTab: React.FC = () => {
  const [dash, setDash] = useState<DashboardData | null>(null);
  const [acct, setAcct] = useState<AccountingData | null>(null);
  const [forecast, setForecast] = useState<ForecastData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      apiGet<DashboardData>('/api/dashboard'),
      apiGet<AccountingData>('/api/carbon/accounting'),
      apiGet<ForecastData>('/api/carbon/forecast'),
    ])
      .then(([d, a, f]) => {
        setDash(d);
        setAcct(a);
        setForecast(f);
      })
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="p-4 rounded-xl bg-rose-50 text-rose-700 text-sm">Error: {error}</div>;
  if (!dash || !acct || !forecast) return <div className="text-sm text-slate-500 py-10 text-center">Loading environmental performance...</div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Total Carbon Emissions</p>
          <p className="text-2xl font-bold mt-1">{dash.kpis.total_co2_tons.toLocaleString()} t</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Environmental ESG Score</p>
          <p className="text-2xl font-bold mt-1 text-emerald-700 dark:text-emerald-400">{dash.kpis.esg_score} / 100</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Renewable Energy</p>
          <p className="text-2xl font-bold mt-1">{dash.kpis.renewable_energy_kwh.toLocaleString()} kWh</p>
          <p className="text-xs text-slate-400 mt-0.5">{dash.kpis.renewable_share_pct}% share</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Forecast Model R²</p>
          <p className="text-2xl font-bold mt-1">{forecast.metrics.r2_score}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {acct.scopes.map((s) => (
          <div key={s.scope} className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <p className="text-xs text-slate-500 uppercase">{s.scope}</p>
            <p className="text-xl font-bold mt-1">{s.tons.toLocaleString()} t CO₂e</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold mb-4">Department-Wise Emissions</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dash.department_emissions}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="Department" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="emissions" fill="#047857" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold mb-4">Monthly Carbon Emission Trends</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dash.monthly_trend}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="Month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Line type="monotone" dataKey="emissions" stroke="#047857" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
