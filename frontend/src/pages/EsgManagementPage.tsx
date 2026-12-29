import React, { useState } from 'react';
import { Tabs } from '../components/Tabs';
import { EsgDashboard } from './EsgDashboard';
import { EsgScoring } from './EsgScoring';
import { EnvironmentalTab } from './EnvironmentalTab';
import { SocialTab } from './SocialTab';
import { GovernanceTab } from './GovernanceTab';
import { SupplierTab } from './SupplierTab';

const ESG_TABS = [
  { id: 'overview', label: 'ESG Overview' },
  { id: 'scoring', label: 'ESG Scoring' },
  { id: 'environmental', label: 'Environmental Performance' },
  { id: 'social', label: 'Social Performance' },
  { id: 'governance', label: 'Governance Performance' },
  { id: 'suppliers', label: 'Supplier Sustainability' },
];

export const EsgManagementPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState('overview');

  return (
    <div>
      <Tabs tabs={ESG_TABS} activeTab={activeTab} onChange={setActiveTab} />
      {activeTab === 'overview' && <EsgDashboard />}
      {activeTab === 'scoring' && <EsgScoring />}
      {activeTab === 'environmental' && <EnvironmentalTab />}
      {activeTab === 'social' && <SocialTab />}
      {activeTab === 'governance' && <GovernanceTab />}
      {activeTab === 'suppliers' && <SupplierTab />}
    </div>
  );
};
