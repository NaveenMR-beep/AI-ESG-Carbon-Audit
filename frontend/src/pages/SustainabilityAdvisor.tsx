import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { apiPost } from '../api/client';

interface AdvisorResult {
  industry: string;
  risk_score: number;
  insights: { severity: string; message: string }[];
  roadmap: string[];
  industry_recommendation: string;
}

export const SustainabilityAdvisor: React.FC = () => {
  const [form, setForm] = useState({
    industry: 'Manufacturing',
    carbon_emission: 120,
    renewable_usage: 40,
    energy_efficiency: 60,
    waste_generation: 50,
    downtime: 20,
  });
  const [result, setResult] = useState<AdvisorResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiPost<AdvisorResult>('/api/advisor/recommendations', form);
    setResult(res);
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <form onSubmit={handleSubmit} className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <h2 className="text-base font-semibold">Company Sustainability Profile</h2>
        <div>
          <label className="block text-xs font-medium text-slate-500 uppercase mb-1">Industry Type</label>
          <select
            value={form.industry}
            onChange={(e) => setForm({ ...form, industry: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
          >
            {['Manufacturing', 'IT Services', 'Energy', 'Transportation', 'Healthcare'].map((ind) => (
              <option key={ind} value={ind}>{ind}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            { key: 'carbon_emission', label: 'Annual Carbon (tons)' },
            { key: 'renewable_usage', label: 'Renewable Usage (%)' },
            { key: 'energy_efficiency', label: 'Energy Efficiency (%)' },
            { key: 'waste_generation', label: 'Waste Generation (tons)' },
            { key: 'downtime', label: 'Machine Downtime (hrs/mo)' },
          ].map((f) => (
            <div key={f.key}>
              <label className="block text-xs font-medium text-slate-500 uppercase mb-1">{f.label}</label>
              <input
                type="number"
                step="any"
                value={form[f.key as keyof typeof form]}
                onChange={(e) => setForm({ ...form, [f.key]: parseFloat(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
              />
            </div>
          ))}
        </div>
        <button
          type="submit"
          className="w-full py-2.5 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-medium text-sm transition-colors"
        >
          Generate Net-Zero Roadmap
        </button>
      </form>

      <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
        <h2 className="text-base font-semibold">Rule-Based Sustainability Recommendations</h2>
        {!result ? (
          <p className="text-sm text-slate-500">Fill in your company profile to generate a sustainability risk score and roadmap.</p>
        ) : (
          <>
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between">
              <span className="text-sm font-medium">Sustainability Risk Score</span>
              <span className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">{result.risk_score} / 100</span>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase text-slate-500 mb-2">Key Risks</h3>
              <ul className="space-y-1.5 text-sm">
                {result.insights.map((ins, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${ins.severity === 'HIGH' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'}`}>
                      {ins.severity}
                    </span>
                    <span>{ins.message}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase text-slate-500 mb-2">Net-Zero Improvement Roadmap</h3>
              <ol className="list-decimal list-inside space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                {result.roadmap.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>
          </>
        )}
      </div>
    </motion.div>
  );
};
