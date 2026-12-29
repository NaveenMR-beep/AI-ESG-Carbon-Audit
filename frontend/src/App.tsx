import { useEffect, useState } from 'react';
import { Layout, NAV_ITEMS, type NavKey } from './components/Layout';
import { LandingPage } from './pages/LandingPage';
import { OverviewDashboard } from './pages/OverviewDashboard';
import { EsgManagementPage } from './pages/EsgManagementPage';
import { CarbonIntelligencePage } from './pages/CarbonIntelligencePage';
import { MaintenanceIntelligencePage } from './pages/MaintenanceIntelligencePage';
import { AiInsightsPage } from './pages/AiInsightsPage';
import { ReportsAuditPage } from './pages/ReportsAuditPage';
import { SettingsPage } from './pages/SettingsPage';

function getPageFromPath(pathname: string): NavKey {
  const match = NAV_ITEMS.find((item) => pathname.startsWith(item.path));
  return match ? match.key : 'dashboard';
}

export function App() {
  const [showLanding, setShowLanding] = useState<boolean>(() => window.location.pathname === '/');
  const [activePage, setActivePage] = useState<NavKey>(() => getPageFromPath(window.location.pathname));
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    const onPopState = () => setActivePage(getPageFromPath(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleSelectPage = (key: NavKey) => {
    setActivePage(key);
    const target = NAV_ITEMS.find((item) => item.key === key)?.path || '/dashboard';
    if (window.location.pathname !== target) {
      window.history.pushState({}, '', target);
    }
  };

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <OverviewDashboard />;
      case 'esg':
        return <EsgManagementPage />;
      case 'carbon':
        return <CarbonIntelligencePage />;
      case 'maintenance':
        return <MaintenanceIntelligencePage />;
      case 'ai-insights':
        return <AiInsightsPage />;
      case 'reports':
        return <ReportsAuditPage />;
      case 'settings':
        return <SettingsPage darkMode={darkMode} onToggleDarkMode={() => setDarkMode(!darkMode)} />;
    }
  };

  if (showLanding) {
    return (
      <LandingPage
        onEnter={() => {
          setShowLanding(false);
          handleSelectPage('dashboard');
        }}
      />
    );
  }

  return (
    <Layout
      activePage={activePage}
      onSelectPage={handleSelectPage}
      darkMode={darkMode}
      onToggleDarkMode={() => setDarkMode(!darkMode)}
    >
      {renderPage()}
    </Layout>
  );
}

export default App;
