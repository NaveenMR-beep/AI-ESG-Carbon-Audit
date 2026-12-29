import React, { useState } from 'react';
import { Tabs } from '../components/Tabs';
import { SustainabilityAdvisor } from './SustainabilityAdvisor';
import { ShapExplainability } from './ShapExplainability';
import { EsgCopilotChat } from '../components/EsgCopilotChat';

const AI_TABS = [
  { id: 'advisor', label: 'AI Advisor' },
  { id: 'shap', label: 'SHAP Explainability' },
  { id: 'copilot', label: 'ESG Copilot' },
  { id: 'recommendations', label: 'Sustainability Recommendations' },
];

export const AiInsightsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState('copilot');

  return (
    <div>
      <Tabs tabs={AI_TABS} activeTab={activeTab} onChange={setActiveTab} />
      {(activeTab === 'advisor' || activeTab === 'recommendations') && <SustainabilityAdvisor />}
      {activeTab === 'shap' && <ShapExplainability />}
      {activeTab === 'copilot' && <EsgCopilotChat />}
    </div>
  );
};
