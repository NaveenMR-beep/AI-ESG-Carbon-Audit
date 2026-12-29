import React, { useEffect, useState } from 'react';
import { Tabs } from '../components/Tabs';
import { ReportGenerator } from './ReportGenerator';
import { apiGet } from '../api/client';

const REPORT_TABS = [
  { id: 'generate', label: 'Generate Reports' },
  { id: 'audit', label: 'ESG Audit' },
  { id: 'verification', label: 'Document Verification' },
  { id: 'calculations', label: 'Calculation History' },
  { id: 'downloads', label: 'Download History' },
];

export const ReportsAuditPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState('generate');
  const [audit, setAudit] = useState<{
    audit_logs: { id: string; timestamp: string; module: string; action: string; status: string }[];
    calculation_history: { formula: string; dataset: string; records: number }[];
  } | null>(null);
  const [verifiedDocs, setVerifiedDocs] = useState<
    { id: string; filename: string; esg_category: string; reporting_period: string; approval_status: string; uploaded_at: string; fields: unknown[] }[]
  >([]);

  useEffect(() => {
    apiGet<typeof audit>('/api/audit/trail').then(setAudit).catch(() => {});
    apiGet<{ documents: typeof verifiedDocs }>('/api/documents/verified')
      .then((res) => setVerifiedDocs(res.documents))
      .catch(() => {});
  }, []);

  return (
    <div>
      <Tabs tabs={REPORT_TABS} activeTab={activeTab} onChange={setActiveTab} />
      {activeTab === 'generate' && <ReportGenerator />}
      {activeTab === 'audit' && audit && (
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <h2 className="text-sm font-semibold mb-4">ESG Audit Trail</h2>
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2 pr-4">ID</th>
                <th className="py-2 pr-4">Timestamp</th>
                <th className="py-2 pr-4">Module</th>
                <th className="py-2 pr-4">Action</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {audit.audit_logs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 pr-4 font-medium">{log.id}</td>
                  <td className="py-2.5 pr-4">{log.timestamp}</td>
                  <td className="py-2.5 pr-4">{log.module}</td>
                  <td className="py-2.5 pr-4">{log.action}</td>
                  <td className="py-2.5 text-emerald-700 font-medium">{log.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {activeTab === 'calculations' && audit && (
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
          <h2 className="text-sm font-semibold">Calculation History &amp; Formulas</h2>
          {audit.calculation_history.map((c, i) => (
            <div key={i} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 text-sm flex justify-between">
              <span className="font-mono text-xs">{c.formula}</span>
              <span className="text-xs text-slate-500">{c.dataset} ({c.records} rows)</span>
            </div>
          ))}
        </div>
      )}
      {activeTab === 'verification' && (
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <h2 className="text-sm font-semibold mb-4">Verified &amp; Approved ESG Documents</h2>
          {verifiedDocs.length === 0 ? (
            <p className="text-sm text-slate-500">
              No documents have been approved yet. Upload and approve a document in <strong>Carbon Intelligence → Document Scanner</strong>.
            </p>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 uppercase border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2 pr-4">Doc ID</th>
                  <th className="py-2 pr-4">Filename</th>
                  <th className="py-2 pr-4">ESG Category</th>
                  <th className="py-2 pr-4">Period</th>
                  <th className="py-2 pr-4">Fields</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2">Verified At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {verifiedDocs.map((d) => (
                  <tr key={d.id}>
                    <td className="py-2.5 pr-4 font-medium">{d.id}</td>
                    <td className="py-2.5 pr-4">{d.filename}</td>
                    <td className="py-2.5 pr-4">{d.esg_category}</td>
                    <td className="py-2.5 pr-4">{d.reporting_period}</td>
                    <td className="py-2.5 pr-4">{d.fields?.length || 0}</td>
                    <td className="py-2.5 pr-4 text-emerald-700 font-medium">{d.approval_status}</td>
                    <td className="py-2.5 text-xs text-slate-500">{d.uploaded_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
      {activeTab === 'downloads' && (
        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-500">
          Use the Generate Reports tab to export verified PDF reports.
        </div>
      )}
    </div>
  );
};
