import React, { useEffect, useState } from 'react';
import { Tabs } from '../components/Tabs';
import { CarbonForecasting } from './CarbonForecasting';
import { DocumentScannerTab } from './DocumentScannerTab';
import { apiGet, apiPost } from '../api/client';
import { BarChart, Bar, AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

const CARBON_TABS = [
  { id: 'overview', label: 'Carbon Overview' },
  { id: 'forecasting', label: 'Carbon Forecasting' },
  { id: 'accounting', label: 'Carbon Accounting' },
  { id: 'scanner', label: 'Document Scanner' },
  { id: 'simulator', label: 'Reduction Simulator' },
  { id: 'hotspots', label: 'Carbon Hotspots' },
];

export const CarbonIntelligencePage: React.FC = () => {
  const [activeTab, setActiveTab] = useState('overview');
  const [accounting, setAccounting] = useState<{
    scopes: { scope: string; tons: number; factor: string }[];
    total_accounted_tons: number;
    hotspots: { Department: string; CO2_Emission_Tons: number }[];
  } | null>(null);

  const [simForm, setSimForm] = useState({ renewable_increase_pct: 20, fuel_reduction_pct: 15, waste_reduction_pct: 10 });
  const [simResult, setSimResult] = useState<{ baseline_co2_tons: number; projected_co2_tons: number; co2_saved_tons: number; reduction_pct: number } | null>(null);
  const [overview, setOverview] = useState<{
    kpis: { total_co2_tons: number; avg_co2_tons: number; renewable_energy_kwh: number; renewable_share_pct: number };
    department_emissions: { Department: string; emissions: number }[];
    monthly_trend: { Month: string; emissions: number; renewable: number }[];
  } | null>(null);

  useEffect(() => {
    apiGet<typeof accounting>('/api/carbon/accounting').then(setAccounting).catch(() => {});
    apiGet<typeof overview>('/api/dashboard').then(setOverview).catch(() => {});
  }, []);

  const runSimulation = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiPost<typeof simResult>('/api/carbon/simulate', simForm);
    setSimResult(res);
  };

  return (
    <div>
      <Tabs tabs={CARBON_TABS} activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === 'overview' && overview && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500 uppercase">Total CO₂ Emissions</p>
              <p className="text-2xl font-bold mt-1">{overview.kpis.total_co2_tons.toLocaleString()} t</p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500 uppercase">Avg Monthly CO₂</p>
              <p className="text-2xl font-bold mt-1">{overview.kpis.avg_co2_tons.toLocaleString()} t</p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500 uppercase">Renewable Energy</p>
              <p className="text-2xl font-bold mt-1">{overview.kpis.renewable_energy_kwh.toLocaleString()} kWh</p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500 uppercase">Renewable Share</p>
              <p className="text-2xl font-bold mt-1 text-emerald-700 dark:text-emerald-400">{overview.kpis.renewable_share_pct}%</p>
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold mb-4">Historical Emissions by Department</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview.department_emissions}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="Department" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="emissions" fill="#047857" radius={[4, 4, 0, 0]} name="CO₂ (Tons)" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold mb-4">Monthly Historical Carbon Trend</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={overview.monthly_trend}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="Month" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="emissions" stroke="#047857" fill="#10b981" fillOpacity={0.2} name="CO₂ (Tons)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}
      {activeTab === 'forecasting' && <CarbonForecasting />}

      {activeTab === 'accounting' && accounting && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {accounting.scopes.map((s) => (
              <div key={s.scope} className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500 uppercase">{s.scope}</p>
                <p className="text-2xl font-bold mt-1">{s.tons.toLocaleString()} t CO₂e</p>
                <p className="text-xs text-slate-400 mt-1">Factor: {s.factor}</p>
              </div>
            ))}
          </div>
          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-semibold mb-4">Scope 1, 2 &amp; 3 Breakdown</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={accounting.scopes}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="scope" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="tons" fill="#047857" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'scanner' && <DocumentScannerTab />}

      {activeTab === 'simulator' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={runSimulation} className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <h2 className="text-base font-semibold">Carbon Reduction Simulator</h2>
            {Object.entries(simForm).map(([k, v]) => (
              <div key={k}>
                <label className="block text-xs font-medium text-slate-500 uppercase mb-1">{k.replace(/_/g, ' ')} (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={v}
                  onChange={(e) => setSimForm({ ...simForm, [k]: parseFloat(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                />
              </div>
            ))}
            <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-sm font-medium">
              Simulate Reduction
            </button>
          </form>
          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-semibold mb-3">Projected Impact</h2>
            {simResult ? (
              <div className="space-y-2 text-sm">
                <p>Baseline CO₂: <strong>{simResult.baseline_co2_tons} t</strong></p>
                <p>Projected CO₂: <strong>{simResult.projected_co2_tons} t</strong></p>
                <p className="text-lg font-bold text-emerald-700 dark:text-emerald-400">
                  Saved: {simResult.co2_saved_tons} t ({simResult.reduction_pct}%)
                </p>
              </div>
            ) : (
              <p className="text-sm text-slate-500">Adjust reduction levers and click Simulate.</p>
            )}
          </div>
        </div>
      )}

      {activeTab === 'hotspots' && accounting && (
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold mb-4">Carbon Hotspots by Department</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={accounting.hotspots}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="Department" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="CO2_Emission_Tons" fill="#dc2626" radius={[4, 4, 0, 0]} name="CO₂ (Tons)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
};
