import React from 'react';
import { motion } from 'framer-motion';
import { Leaf, Cloud, Wrench, ArrowRight } from 'lucide-react';

interface LandingPageProps {
  onEnter: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onEnter }) => {
  const topics = [
    {
      title: 'ESG Sustainability Report',
      desc: 'Track environmental, social, and governance scores, renewable energy share, and sustainability performance.',
      icon: Leaf,
    },
    {
      title: 'Carbon Emission Report',
      desc: 'Analyze Scope 1, 2 & 3 emissions, department-wise hotspots, monthly trends, and ML carbon forecasts.',
      icon: Cloud,
    },
    {
      title: 'Maintenance & Reliability Report',
      desc: 'Monitor machine health, downtime hours, maintenance costs, and predictive failure risk.',
      icon: Wrench,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col items-center justify-center px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-4xl w-full text-center space-y-8"
      >
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold">
            AI ESG &amp; Predictive Maintenance Platform
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900">
            Carbon Footprint Audit Tool
          </h1>
          <p className="text-sm sm:text-base text-slate-600 max-w-2xl mx-auto">
            Enterprise sustainability intelligence, carbon accounting, predictive maintenance, and automated ESG audit reporting.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-left">
          {topics.map((t) => {
            const Icon = t.icon;
            return (
              <div
                key={t.title}
                className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3"
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="text-base font-semibold text-slate-900">{t.title}</h2>
                <p className="text-xs text-slate-500 leading-relaxed">{t.desc}</p>
              </div>
            );
          })}
        </div>

        <div>
          <button
            onClick={onEnter}
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm shadow-md transition-colors"
          >
            <span>Enter Platform</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </motion.div>
    </div>
  );
};
