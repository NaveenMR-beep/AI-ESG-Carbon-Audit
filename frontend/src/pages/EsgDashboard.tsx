import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts';
import { apiGet } from '../api/client';

interface EsgData {
  filters: { departments: string[]; months: string[]; years: number[] };
  company_analysis: {
    total_carbon_footprint: number;
    total_renewable_kwh: number;
    total_electricity_kwh: number;
    department_emissions: { Department: string; CO2_Emission_Tons: number; Renewable_Energy_kWh: number }[];
    monthly_trends: { Month: string; CO2_Emission_Tons: number; Renewable_Energy_kWh: number }[];
  };
  global_benchmarking: {
    country_comparison: { Country: string; CO2_Emissions: number; Renewable_Energy_Percentage: number }[];
  };
}

export const EsgDashboard: React.FC = () => {
  const [data, setData] = useState<EsgData | null>(null);
  const [department, setDepartment] = useState('All');
  const [month, setMonth] = useState('All');
  const [year, setYear] = useState<string>('');

  useEffect(() => {
    const params = new URLSearchParams();
    if (department !== 'All') params.set('department', department);
    if (month !== 'All') params.set('month', month);
    if (year) params.set('year', year);
    apiGet<EsgData>(`/api/esg?${params.toString()}`).then(setData);
  }, [department, month, year]);

  if (!data) return <div className="text-sm text-slate-500 py-12 text-center">Loading ESG Sustainability data...</div>;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      {/* Filters */}
      <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap gap-4 items-center">
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Department (Company)</label>
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
          >
            <option value="All">All Departments</option>
            {data.filters.departments.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Month (Company)</label>
          <select
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
          >
            <option value="All">All Months</option>
            {data.filters.months.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Benchmark Year (Global)</label>
          <select
            value={year}
            onChange={(e) => setYear(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
          >
            <option value="">All Years</option>
            {data.filters.years.map((y) => (
              <option key={y} value={String(y)}>{y}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Company KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Company Carbon Footprint</p>
          <p className="text-2xl font-bold mt-1">{data.company_analysis.total_carbon_footprint.toLocaleString()} t</p>
        </div>
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Renewable Energy Used</p>
          <p className="text-2xl font-bold mt-1">{data.company_analysis.total_renewable_kwh.toLocaleString()} kWh</p>
        </div>
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 uppercase">Total Electricity</p>
          <p className="text-2xl font-bold mt-1">{data.company_analysis.total_electricity_kwh.toLocaleString()} kWh</p>
        </div>
      </div>

      {/* Company Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold mb-4">Company: Department-wise Emissions &amp; Renewables</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.company_analysis.department_emissions}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="Department" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="CO2_Emission_Tons" name="CO₂ (Tons)" fill="#047857" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold mb-4">Company: Monthly Emission Trends</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.company_analysis.monthly_trends}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="Month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Line type="monotone" dataKey="CO2_Emission_Tons" stroke="#047857" strokeWidth={2} name="CO₂ (Tons)" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Global Country-level Benchmarking */}
      <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold">Global CO₂ Benchmarking (Country-Level Comparison)</h2>
          <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            External Country Benchmark
          </span>
        </div>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.global_benchmarking.country_comparison} layout="vertical" margin={{ left: 40 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" tick={{ fontSize: 12 }} />
              <YAxis dataKey="Country" type="category" width={100} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="CO2_Emissions" name="Avg CO₂ Emissions" fill="#10b981" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </motion.div>
  );
};
