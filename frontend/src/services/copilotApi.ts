const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3000/api';

export interface CopilotMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  metadata?: {
    suggestions?: string[];
    actions?: string[];
    insights?: string[];
  };
}

export interface PromptAnalysis {
  score: number;
  suggestions: string[];
  missingElements: string[];
  strengths: string[];
  recommendations: string[];
}

export interface BrandAlignment {
  score: number;
  issues: Array<{
    type: string;
    severity: 'low' | 'medium' | 'high';
    description: string;
    suggestion: string;
  }>;
  approved: boolean;
}

export interface ContentImprovement {
  original: string;
  improved: string;
  changes: string[];
  reasoning: string;
}

export const copilotApi = {
  async sendMessage(clientId: string, message: string): Promise<CopilotMessage> {
    const response = await fetch(`${API_BASE}/copilot/${clientId}/message`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message }),
    });
    if (!response.ok) throw new Error('Failed to send message');
    return response.json();
  },

  async generateContent(
    clientId: string,
    type: string,
    prompt: string,
    style?: string,
    length?: 'short' | 'medium' | 'long',
  ) {
    const response = await fetch(`${API_BASE}/copilot/${clientId}/generate-content`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, prompt, style, length }),
    });
    if (!response.ok) throw new Error('Failed to generate content');
    return response.json();
  },

  async analysePrompt(clientId: string, prompt: string): Promise<PromptAnalysis> {
    const response = await fetch(`${API_BASE}/copilot/${clientId}/analyse-prompt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
    });
    if (!response.ok) throw new Error('Failed to analyse prompt');
    return response.json();
  },

  async checkBrandAlignment(clientId: string, content: string): Promise<BrandAlignment> {
    const response = await fetch(`${API_BASE}/copilot/${clientId}/check-alignment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content }),
    });
    if (!response.ok) throw new Error('Failed to check brand alignment');
    return response.json();
  },

  async improveContent(
    clientId: string,
    content: string,
    improvement: 'shorten' | 'expand' | 'professional' | 'engaging' | 'clarity',
  ): Promise<ContentImprovement> {
    const response = await fetch(`${API_BASE}/copilot/${clientId}/improve-content`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content, improvement }),
    });
    if (!response.ok) throw new Error('Failed to improve content');
    return response.json();
  },

  async getRecommendations(clientId: string) {
    const response = await fetch(`${API_BASE}/copilot/${clientId}/recommendations`);
    if (!response.ok) throw new Error('Failed to get recommendations');
    return response.json();
  },
};
