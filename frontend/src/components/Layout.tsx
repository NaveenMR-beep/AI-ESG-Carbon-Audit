import React, { useState } from 'react';
import {
  LayoutDashboard,
  Leaf,
  Cloud,
  Wrench,
  Sparkles,
  FileText,
  Settings,
  Bell,
  Sun,
  Moon,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';

export type NavKey =
  | 'dashboard'
  | 'esg'
  | 'carbon'
  | 'maintenance'
  | 'ai-insights'
  | 'reports'
  | 'settings';

export const NAV_ITEMS: { key: NavKey; path: string; label: string; icon: React.FC<{ className?: string }> }[] = [
  { key: 'dashboard', path: '/dashboard', label: 'Overview Dashboard', icon: LayoutDashboard },
  { key: 'esg', path: '/esg', label: 'ESG Management', icon: Leaf },
  { key: 'carbon', path: '/carbon', label: 'Carbon Intelligence', icon: Cloud },
  { key: 'maintenance', path: '/maintenance', label: 'Maintenance Intelligence', icon: Wrench },
  { key: 'ai-insights', path: '/ai-insights', label: 'AI Insights', icon: Sparkles },
  { key: 'reports', path: '/reports', label: 'Reports & Audit', icon: FileText },
  { key: 'settings', path: '/settings', label: 'Settings', icon: Settings },
];

interface LayoutProps {
  activePage: NavKey;
  onSelectPage: (key: NavKey) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({
  activePage,
  onSelectPage,
  darkMode,
  onToggleDarkMode,
  children,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const currentTitle = NAV_ITEMS.find((item) => item.key === activePage)?.label || 'Overview Dashboard';

  return (
    <div className={`min-h-screen flex ${darkMode ? 'dark bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 transform transition-all duration-200 ease-in-out lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'lg:w-20' : 'lg:w-64'} w-64 ${
          darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        } border-r flex flex-col`}
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-8 h-8 rounded-lg bg-emerald-700 flex items-center justify-center text-white font-bold shrink-0">
              E
            </div>
            {!collapsed && (
              <div className="truncate">
                <p className="text-sm font-semibold tracking-tight">EcoAudit AI</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">ESG &amp; Maintenance</p>
              </div>
            )}
          </div>
          <button
            className="hidden lg:flex p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            onClick={() => setCollapsed(!collapsed)}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
          <button
            className="lg:hidden p-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.key;
            return (
              <button
                key={item.key}
                onClick={() => {
                  onSelectPage(item.key);
                  setSidebarOpen(false);
                }}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center ${collapsed ? 'justify-center' : 'gap-3'} px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  active
                    ? 'bg-emerald-700 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {!collapsed && (
          <div className="p-3 border-t border-slate-200 dark:border-slate-800">
            <a
              href="https://share.streamlit.io/?utm_source=streamlit&utm_medium=referral&utm_campaign=main&utm_content=-ss-streamlit-io-topright"
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors"
            >
              <span>Deployed Streamlit App</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header
          className={`h-16 sticky top-0 z-20 flex items-center justify-between px-4 sm:px-6 border-b ${
            darkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white/90 border-slate-200'
          } backdrop-blur-md`}
        >
          <div className="flex items-center gap-3">
            <button
              className="lg:hidden p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-lg font-semibold tracking-tight">{currentTitle}</h1>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onToggleDarkMode}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Toggle theme"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
            </button>
            <button
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors relative"
              title="Notifications"
            >
              <Bell className="w-4 h-4 text-slate-600 dark:text-slate-300" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-500" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {children}
        </main>

        {/* Floating Bottom-Right ESG Copilot Button */}
        {activePage !== 'ai-insights' && (
          <button
            onClick={() => onSelectPage('ai-insights')}
            className="fixed bottom-5 right-5 z-30 flex items-center gap-2 px-4 py-3 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white shadow-lg transition-all text-sm font-medium"
            title="Open ESG Copilot Chat"
          >
            <Sparkles className="w-4 h-4" />
            <span>ESG Copilot</span>
          </button>
        )}
      </div>
    </div>
  );
};
