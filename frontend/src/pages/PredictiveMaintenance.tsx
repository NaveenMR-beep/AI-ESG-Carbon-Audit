import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { apiPost } from '../api/client';

interface PredictResult {
  predicted_failures: number;
  risk_level: string;
  model_predictions: { random_forest: number; linear_regression: number; knn_regressor: number };
  insights: string[];
}

export const PredictiveMaintenance: React.FC = () => {
  const [form, setForm] = useState({
    operating_hours: 1200,
    temperature: 75,
    vibration: 3.5,
    pressure: 110,
    humidity: 55,
    downtime_hours: 12,
    maintenance_cost: 2500,
  });
  const [result, setResult] = useState<PredictResult | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiPost<PredictResult>('/api/maintenance/predict', form);
      setResult(res);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <form onSubmit={handleSubmit} className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <h2 className="text-base font-semibold">Machine Telemetry Parameters</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {Object.entries(form).map(([key, val]) => (
            <div key={key}>
              <label className="block text-xs font-medium text-slate-500 uppercase mb-1">
                {key.replace('_', ' ')}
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
          {loading ? 'Predicting...' : 'Predict Machine Failure'}
        </button>
      </form>

      <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
        <h2 className="text-base font-semibold">Prediction Output</h2>
        {!result ? (
          <p className="text-sm text-slate-500">Enter machine parameters and click Predict to run the ML models.</p>
        ) : (
          <>
            <div className="flex items-center justify-between p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <div>
                <p className="text-xs text-slate-500 uppercase">Predicted Failure Count</p>
                <p className="text-3xl font-bold mt-1">{result.predicted_failures}</p>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-semibold ${
                  result.risk_level === 'High'
                    ? 'bg-rose-100 text-rose-700'
                    : result.risk_level === 'Moderate'
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-emerald-100 text-emerald-700'
                }`}
              >
                {result.risk_level} Risk
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                <p className="text-[11px] text-slate-500">Random Forest</p>
                <p className="text-lg font-semibold mt-0.5">{result.model_predictions.random_forest}</p>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                <p className="text-[11px] text-slate-500">Linear Reg</p>
                <p className="text-lg font-semibold mt-0.5">{result.model_predictions.linear_regression}</p>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                <p className="text-[11px] text-slate-500">KNN</p>
                <p className="text-lg font-semibold mt-0.5">{result.model_predictions.knn_regressor}</p>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase text-slate-500 mb-2">Diagnostic Insights</h3>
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
