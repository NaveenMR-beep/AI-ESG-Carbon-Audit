import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { apiPost } from '../api/client';

interface ShapData {
  record_index: number;
  machine_id: string;
  predicted_failures: number;
  global_importance: { feature: string; importance: number }[];
  feature_contributions: { feature: string; value: number; baseline_mean: number; impact: number }[];
}

export const ShapExplainability: React.FC = () => {
  const [recordIndex, setRecordIndex] = useState(0);
  const [data, setData] = useState<ShapData | null>(null);

  useEffect(() => {
    apiPost<ShapData>('/api/shap/explain', { record_index: recordIndex }).then(setData);
  }, [recordIndex]);

  if (!data) return <div className="text-sm text-slate-500 py-12 text-center">Computing feature explainability...</div>;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold">Machine Record: {data.machine_id}</p>
          <p className="text-xs text-slate-500">Predicted Failures: {data.predicted_failures}</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-slate-500">Record Index:</label>
          <input
            type="number"
            min={0}
            value={recordIndex}
            onChange={(e) => setRecordIndex(Math.max(0, parseInt(e.target.value, 10) || 0))}
            className="w-24 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold mb-4">Global Feature Importance</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.global_importance} layout="vertical" margin={{ left: 30 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" tick={{ fontSize: 12 }} />
                <YAxis dataKey="feature" type="category" width={120} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="importance" fill="#047857" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold mb-4">Individual Feature Impact (vs Dataset Mean)</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.feature_contributions} layout="vertical" margin={{ left: 30 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" tick={{ fontSize: 12 }} />
                <YAxis dataKey="feature" type="category" width={120} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="impact" fill="#10b981" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
