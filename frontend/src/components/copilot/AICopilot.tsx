import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { copilotApi, CopilotMessage } from '../../services/copilotApi';
import { ChatInterface, CopilotDashboard } from './index';

type TabType = 'chat' | 'dashboard' | 'tools';

export const AICopilot: React.FC = () => {
  const { id: clientId } = useParams<{ id: string }>();
  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>('chat');
  const [recommendations, setRecommendations] = useState<string[]>([]);

  if (!clientId) {
    return <div className="p-6 text-center text-red-600">Client ID is required</div>;
  }

  const loadRecommendations = async () => {
    try {
      const data = await copilotApi.getRecommendations(clientId);
      setRecommendations(data.recommendations);
    } catch (error) {
      console.error('Failed to load recommendations', error);
    }
  };

  useEffect(() => {
    loadRecommendations();
  }, [clientId]);

  const handleSendMessage = async (message: string) => {
    try {
      setLoading(true);

      const userMsg: CopilotMessage = {
        role: 'user',
        content: message,
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, userMsg]);

      const response = await copilotApi.sendMessage(clientId, message);
      setMessages(prev => [...prev, response]);
    } catch (error) {
      console.error('Failed to send message', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSuggestionClick = (suggestion: string) => {
    handleSendMessage(suggestion);
  };

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <div className="w-64 bg-white border-r border-gray-200 flex flex-col overflow-hidden">
        <div className="p-4 border-b border-gray-200">
          <h1 className="text-xl font-bold text-gray-900">AI Copilot</h1>
          <p className="text-sm text-gray-600 mt-1">Your intelligent assistant</p>
        </div>

        {/* Quick Actions */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Quick Actions</h3>
          {[
            'Generate Headlines',
            'Improve Prompt',
            'Check Brand Alignment',
            'Rewrite Content',
            'Get Recommendations',
            'Generate Poster',
          ].map(action => (
            <button
              key={action}
              onClick={() => handleSendMessage(action)}
              disabled={loading}
              className="w-full text-left px-3 py-2 text-sm font-medium text-gray-700 rounded-lg hover:bg-gray-100 disabled:opacity-50 transition"
            >
              {action}
            </button>
          ))}
        </div>

        {/* Recommendations */}
        {recommendations.length > 0 && (
          <div className="p-4 border-t border-gray-200 bg-blue-50">
            <h3 className="text-xs font-semibold text-blue-900 uppercase tracking-wide mb-2">Recommendations</h3>
            <ul className="space-y-1 text-xs text-blue-800">
              {recommendations.slice(0, 3).map((rec, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-blue-600">💡</span>
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {/* Tabs */}
        <div className="border-b border-gray-200 bg-white">
          <div className="flex px-6">
            {[
              { id: 'chat' as const, label: '💬 Chat' },
              { id: 'dashboard' as const, label: '📊 Dashboard' },
              { id: 'tools' as const, label: '🛠️ Tools' },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-3 text-sm font-medium border-b-2 transition ${
                  activeTab === tab.id
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-gray-600 hover:text-gray-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden">
          {activeTab === 'chat' && (
            <ChatInterface
              messages={messages}
              loading={loading}
              onSendMessage={handleSendMessage}
              onSuggestionClick={handleSuggestionClick}
            />
          )}

          {activeTab === 'dashboard' && (
            <CopilotDashboard clientId={clientId} conversationCount={messages.length} />
          )}

          {activeTab === 'tools' && (
            <div className="p-6 overflow-y-auto">
              <div className="grid grid-cols-2 gap-4">
                {[
                  { title: 'Content Generator', icon: '✍️', desc: 'Generate headlines, captions, CTAs' },
                  { title: 'Prompt Analyzer', icon: '🔍', desc: 'Improve your prompts' },
                  { title: 'Brand Advisor', icon: '🎨', desc: 'Check brand alignment' },
                  { title: 'Content Improver', icon: '⭐', desc: 'Enhance existing content' },
                ].map((tool, i) => (
                  <button
                    key={i}
                    onClick={() => handleSendMessage(`Using ${tool.title}: `)}
                    className="p-6 bg-white border border-gray-200 rounded-lg hover:shadow-lg transition text-left"
                  >
                    <div className="text-3xl mb-2">{tool.icon}</div>
                    <h3 className="font-semibold text-gray-900">{tool.title}</h3>
                    <p className="text-sm text-gray-600 mt-1">{tool.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AICopilot;
