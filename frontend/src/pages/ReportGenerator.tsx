import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { FileDown } from 'lucide-react';
import { apiDownloadPdf } from '../api/client';

export const ReportGenerator: React.FC = () => {
  const [downloading, setDownloading] = useState<string | null>(null);

  const handleDownload = async (type: string) => {
    setDownloading(type);
    try {
      await apiDownloadPdf('/api/reports/generate', { report_type: type }, `esg_${type}_report.pdf`);
    } finally {
      setDownloading(null);
    }
  };

  const reports = [
    { type: 'esg', title: 'ESG Sustainability Report', desc: 'Complete carbon footprint, renewable energy, and ESG score summary.' },
    { type: 'carbon', title: 'Carbon Emission Report', desc: 'Department-wise emissions and monthly trend breakdown.' },
    { type: 'maintenance', title: 'Maintenance & Reliability Report', desc: 'Machine failure counts, downtime hours, and maintenance cost analysis.' },
  ];

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {reports.map((r) => (
        <div key={r.type} className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-4">
          <div>
            <h2 className="text-base font-semibold">{r.title}</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">{r.desc}</p>
          </div>
          <button
            onClick={() => handleDownload(r.type)}
            disabled={downloading === r.type}
            className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium transition-colors disabled:opacity-50"
          >
            <FileDown className="w-4 h-4" />
            <span>{downloading === r.type ? 'Generating PDF...' : 'Download PDF'}</span>
          </button>
        </div>
      ))}
    </motion.div>
  );
};
