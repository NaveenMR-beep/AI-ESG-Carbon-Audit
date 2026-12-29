import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { apiPost } from '../api/client';

interface EsgScoreResult {
  esg_score: number;
  category: string;
  insights: string[];
}

export const EsgScoring: React.FC = () => {
  const [form, setForm] = useState({
    carbon_emission: 100,
    renewable_energy: 40,
    waste_recycled: 50,
    employee_satisfaction: 75,
    gender_diversity: 45,
    board_independence: 60,
  });
  const [result, setResult] = useState<EsgScoreResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiPost<EsgScoreResult>('/api/esg/score', form);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to calculate ESG score.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <form onSubmit={handleSubmit} className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <h2 className="text-base font-semibold">Company ESG Metrics</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {Object.entries(form).map(([key, val]) => (
            <div key={key}>
              <label className="block text-xs font-medium text-slate-500 uppercase mb-1">
                {key.replace('_', ' ')} {key === 'carbon_emission' ? '(Tons)' : '(%)'}
              </label>
              <input
                type="number"
                step="any"
                value={val}
                onChange={(e) => setForm({ ...form, [key]: parseFloat(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
              />
            </div>
          ))}
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-medium text-sm transition-colors disabled:opacity-50"
        >
          {loading ? 'Calculating...' : 'Predict ESG Score'}
        </button>
      </form>

      <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
        <h2 className="text-base font-semibold">ESG Score Result</h2>
        {error && <div className="p-3 rounded-lg bg-rose-50 text-rose-700 text-xs">{error}</div>}
        {!result ? (
          <p className="text-sm text-slate-500">Submit company ESG metrics to compute the AI-predicted ESG score.</p>
        ) : (
          <>
            <div className="p-5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between">
              <div>
                <p className="text-xs text-emerald-700 dark:text-emerald-400 uppercase font-medium">Predicted ESG Score</p>
                <p className="text-4xl font-bold text-emerald-800 dark:text-emerald-300 mt-1">{result.esg_score} / 100</p>
              </div>
              <span className="px-3 py-1 rounded-full bg-emerald-700 text-white text-xs font-semibold">
                {result.category}
              </span>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase text-slate-500 mb-2">Model Insights</h3>
              <ul className="space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                {result.insights.map((ins, i) => (
                  <li key={i}>• {ins}</li>
                ))}
              </ul>
            </div>
          </>
        )}
      </div>
    </motion.div>
  );
};
