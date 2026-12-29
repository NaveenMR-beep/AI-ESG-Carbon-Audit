import React, { useState } from 'react';
import { Tabs } from '../components/Tabs';
import { MaintenanceOverviewTab } from './MaintenanceOverviewTab';
import { MachineAnalyticsTab } from './MachineAnalyticsTab';
import { PredictiveMaintenance } from './PredictiveMaintenance';
import { MaintenanceCostTab } from './MaintenanceCostTab';
import { MachineHealthTab } from './MachineHealthTab';

const MAINT_TABS = [
  { id: 'overview', label: 'Maintenance Overview' },
  { id: 'analytics', label: 'Machine Analytics' },
  { id: 'prediction', label: 'Failure Prediction' },
  { id: 'cost', label: 'Maintenance Cost Analysis' },
  { id: 'health', label: 'Machine Health Insights' },
];

export const MaintenanceIntelligencePage: React.FC = () => {
  const [activeTab, setActiveTab] = useState('overview');

  return (
    <div>
      <Tabs tabs={MAINT_TABS} activeTab={activeTab} onChange={setActiveTab} />
      {activeTab === 'overview' && <MaintenanceOverviewTab />}
      {activeTab === 'analytics' && <MachineAnalyticsTab />}
      {activeTab === 'prediction' && <PredictiveMaintenance />}
      {activeTab === 'cost' && <MaintenanceCostTab />}
      {activeTab === 'health' && <MachineHealthTab />}
    </div>
  );
};
