import React, { useEffect, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import { apiGet } from '../api/client';

interface GovData {
  is_demo_data: boolean;
  kpis: {
    governance_score: number;
    compliance_rate: number;
    ethics_training_rate: number;
    risk_management_score: number;
    board_independence: number;
    sample_audit_count: number;
    sample_verified_audits: number;
  };
  trends: {
    reporting_period: string;
    governance_score: number;
    compliance_rate: number;
    risk_management_score: number;
    audit_count: number;
    verified_audit_count: number;
  }[];
}

export const GovernanceTab: React.FC = () => {
  const [data, setData] = useState<GovData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<GovData>('/api/esg/governance').then(setData).catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="p-4 rounded-xl bg-rose-50 text-rose-700 text-sm">Error: {error}</div>;
  if (!data) return <div className="text-sm text-slate-500 py-10 text-center">Loading governance performance...</div>;

  return (
    <div className="space-y-6">
      {data.is_demo_data && (
        <div className="px-4 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-medium text-amber-800 dark:text-amber-300">
          DEMO DATA — Displaying sample records from <code className="font-mono">data/governance_performance.csv</code>. Sample audit counts are for demonstration only.
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Governance ESG Score</p>
          <p className="text-2xl font-bold mt-1 text-emerald-700 dark:text-emerald-400">{data.kpis.governance_score} / 100</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Regulatory Compliance</p>
          <p className="text-2xl font-bold mt-1">{data.kpis.compliance_rate}%</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Business Ethics Training</p>
          <p className="text-2xl font-bold mt-1">{data.kpis.ethics_training_rate}%</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Risk Management Score</p>
          <p className="text-2xl font-bold mt-1">{data.kpis.risk_management_score} / 100</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Board Independence</p>
          <p className="text-2xl font-bold mt-1">{data.kpis.board_independence}%</p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Sample Audit Records</p>
          <p className="text-2xl font-bold mt-1">{data.kpis.sample_verified_audits} / {data.kpis.sample_audit_count}</p>
        </div>
      </div>

      <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <h2 className="text-sm font-semibold mb-4">Governance &amp; Compliance Trends</h2>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.trends}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="reporting_period" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="governance_score" stroke="#047857" strokeWidth={2} name="Governance Score" />
              <Line type="monotone" dataKey="compliance_rate" stroke="#10b981" strokeWidth={2} name="Compliance %" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
