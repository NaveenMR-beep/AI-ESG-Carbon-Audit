import React, { useState } from 'react';
import { Upload, CheckCircle, RotateCcw, Edit3, X } from 'lucide-react';
import { apiPost } from '../api/client';

interface ExtractedField {
  field_name: string;
  value: string;
  unit: string;
  source_location: string;
  confidence: string;
}

interface ScanResponse {
  filename: string;
  document_type: string;
  esg_category: string;
  reporting_period: string;
  extraction_method?: string;
  fields: ExtractedField[];
}

export const DocumentScannerTab: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [scanning, setScanning] = useState(false);
  const [editing, setEditing] = useState(false);
  const [result, setResult] = useState<ScanResponse | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runFileScan = async (targetFile: File) => {
    setScanning(true);
    setError(null);
    setStatusMsg(null);
    try {
      const formData = new FormData();
      formData.append('file', targetFile);
      const res = await fetch('/api/documents/scan', { method: 'POST', body: formData });
      if (!res.ok) {
        const txt = await res.text();
        throw new Error(txt || `Scan failed (${res.status})`);
      }
      const data: ScanResponse = await res.json();
      setResult(data);
      setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Document scan failed.');
    } finally {
      setScanning(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      setFile(f);
      runFileScan(f);
    }
  };

  const handleFieldChange = (idx: number, key: keyof ExtractedField, val: string) => {
    if (!result) return;
    const updated = [...result.fields];
    updated[idx] = { ...updated[idx], [key]: val };
    setResult({ ...result, fields: updated });
  };

  const handleApprove = async () => {
    if (!result) return;
    setError(null);
    try {
      const res = await apiPost<{ status: string; message?: string }>('/api/documents/approve', {
        filename: result.filename,
        esg_category: result.esg_category,
        reporting_period: result.reporting_period,
        fields: result.fields,
      });
      setStatusMsg(res.status === 'duplicate' ? res.message || 'Duplicate record.' : 'Approved data saved to audit log.');
      setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold">Intelligent ESG Document Scanner</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Supports PDF, Scanned PDF (OCR), JPG, PNG, Excel (XLSX/XLS), and CSV.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium cursor-pointer transition-colors">
            <Upload className="w-4 h-4" />
            <span>{scanning ? 'Scanning...' : 'Upload Document'}</span>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.xlsx,.xls,.csv"
              onChange={handleFileChange}
              className="hidden"
              disabled={scanning}
            />
          </label>
        </div>

        {error && <div className="p-3 rounded-lg bg-rose-50 text-rose-700 text-xs">{error}</div>}
        {statusMsg && <div className="p-3 rounded-lg bg-emerald-50 text-emerald-800 text-xs font-medium">{statusMsg}</div>}
      </div>

      {result && (
        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
            <div>
              <p className="text-xs text-slate-500">Document Name</p>
              <p className="font-semibold truncate">{result.filename}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Detected Type</p>
              <p className="font-semibold">{result.document_type}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">ESG Category</p>
              <p className="font-semibold text-emerald-700 dark:text-emerald-400">{result.esg_category}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Reporting Period</p>
              <p className="font-semibold">{result.reporting_period}</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 uppercase border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2 pr-4">Field Name</th>
                  <th className="py-2 pr-4">Extracted Value</th>
                  <th className="py-2 pr-4">Unit</th>
                  <th className="py-2 pr-4">Source</th>
                  <th className="py-2">Confidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {result.fields.map((f, idx) => (
                  <tr key={idx}>
                    <td className="py-2 pr-4 font-medium">{f.field_name}</td>
                    <td className="py-2 pr-4">
                      {editing ? (
                        <input
                          value={f.value}
                          onChange={(e) => handleFieldChange(idx, 'value', e.target.value)}
                          className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent text-xs w-32"
                        />
                      ) : (
                        f.value
                      )}
                    </td>
                    <td className="py-2 pr-4">
                      {editing ? (
                        <input
                          value={f.unit}
                          onChange={(e) => handleFieldChange(idx, 'unit', e.target.value)}
                          className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent text-xs w-20"
                        />
                      ) : (
                        f.unit || '—'
                      )}
                    </td>
                    <td className="py-2 pr-4 text-xs text-slate-500">{f.source_location}</td>
                    <td className="py-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          f.confidence === 'Low'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {f.confidence}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              onClick={handleApprove}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium"
            >
              <CheckCircle className="w-3.5 h-3.5" />
              Save Approved Data
            </button>
            <button
              onClick={() => setEditing(!editing)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
            >
              <Edit3 className="w-3.5 h-3.5" />
              {editing ? 'Done Editing' : 'Edit Extracted Data'}
            </button>
            {file && (
              <button
                onClick={() => runFileScan(file)}
                disabled={scanning}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Rescan Document
              </button>
            )}
            <button
              onClick={() => {
                setResult(null);
                setFile(null);
                setStatusMsg(null);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-rose-600 text-xs font-medium"
            >
              <X className="w-3.5 h-3.5" />
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
