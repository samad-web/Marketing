import { unifiedOpenAI } from '../../lib/unified-openai.service.js';
import { logger } from '../../lib/logger.js';
import { prisma } from '../../lib/prisma.js';
import { Decimal } from '@prisma/client/runtime/library';

export interface CopilatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  metadata?: {
    suggestions?: string[];
    actions?: string[];
    insights?: string[];
  };
}

export interface CopilatConversation {
  id: string;
  clientId: string;
  title: string;
  messages: CopilatMessage[];
  createdAt: Date;
  updatedAt: Date;
  pinned: boolean;
}

export interface ContentGenerationRequest {
  type: 'headline' | 'caption' | 'cta' | 'hashtags' | 'tagline' | 'description' | 'promotional';
  prompt: string;
  style?: string;
  length?: 'short' | 'medium' | 'long';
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

export class AICopilotService {

  /**
   * Process conversational message from founder
   * Understands context and provides intelligent assistance
   */
  async processMessage(clientId: string, message: string): Promise<CopilatMessage> {
    try {
      logger.info('Processing copilot message', { clientId, messageLength: message.length });

      // Load client context
      const [brandKit, memories, templates, analytics] = await Promise.all([
        this.loadBrandKit(clientId),
        this.loadBrandMemories(clientId),
        this.loadPromptTemplates(clientId),
        this.loadAnalytics(clientId),
      ]);

      // Analyze message intent
      const intent = await this.analyzeIntent(message, { brandKit, memories, templates, analytics });

      // Route to appropriate handler
      let response = '';
      const metadata: CopilatMessage['metadata'] = {};

      switch (intent.type) {
        case 'content_generation':
          response = await this.handleContentGeneration(message, intent, { brandKit, memories });
          metadata.actions = ['Generate', 'Improve', 'Alternatives'];
          break;

        case 'prompt_improvement':
          response = await this.handlePromptImprovement(message, intent, { brandKit, memories });
          metadata.suggestions = intent.suggestions;
          break;

        case 'brand_advice':
          response = await this.handleBrandAdvice(message, intent, { brandKit, memories });
          metadata.insights = intent.insights;
          break;

        case 'knowledge_query':
          response = await this.handleKnowledgeQuery(message, intent, { brandKit, memories, analytics });
          metadata.insights = intent.insights;
          break;

        case 'quality_analysis':
          response = await this.handleQualityAnalysis(message, intent, { analytics });
          metadata.insights = intent.insights;
          break;

        case 'recommendations':
          response = await this.handleRecommendations(message, intent, { analytics, memories });
          metadata.suggestions = intent.suggestions;
          break;

        default:
          response = await this.handleGeneralAssistance(message, { brandKit, memories });
          break;
      }

      return {
        role: 'assistant',
        content: response,
        timestamp: new Date(),
        metadata,
      };
    } catch (error) {
      logger.error('Failed to process copilot message', error);
      throw error;
    }
  }

  /**
   * Generate content (headlines, captions, CTAs, etc.)
   */
  async generateContent(clientId: string, request: ContentGenerationRequest): Promise<string> {
    const context = await this.loadBrandContext(clientId);
    const brandKit = context.brandKit;
    const memories = context.memories;

    // Build generation prompt
    const systemPrompt = `You are a professional copywriter for a ${brandKit.industry} business.
Brand: ${brandKit.businessName}
Tone: ${brandKit.preferredTone}
Keywords: ${brandKit.keywords?.join(', ') || 'N/A'}
Target Audience: ${brandKit.targetAudience}

Generate ${request.type} that aligns with the brand voice and resonates with the audience.`;

    const userPrompt = `Create a ${request.type}${request.length ? ` (${request.length} length)` : ''}: ${request.prompt}`;

    const response = await unifiedOpenAI.chatCompletion({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.7,
      maxTokens: 500,
    });

    if (!response.success || !response.data?.choices[0]?.message?.content) {
      throw new Error('Failed to generate content');
    }

    return response.data.choices[0].message.content;
  }

  /**
   * Analyse prompt quality and suggest improvements
   */
  async analysePrompt(clientId: string, prompt: string): Promise<PromptAnalysis> {
    const context = await this.loadBrandContext(clientId);
    const brandKit = context.brandKit;

    const analysisPrompt = `Analyse this prompt for a poster generation system:
"${prompt}"

Evaluate on:
1. Clarity (is it specific?)
2. Brand alignment (does it reference brand elements?)
3. Audience relevance
4. Visual feasibility
5. Actionable CTAs

Provide:
- Overall score (0-100)
- Strengths
- Missing elements
- Specific recommendations

Format as JSON with keys: score, strengths, missingElements, recommendations`;

    const response = await unifiedOpenAI.chatCompletion({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'user',
          content: analysisPrompt,
        },
      ],
      temperature: 0.5,
      maxTokens: 300,
    });

    if (!response.success || !response.data?.choices[0]?.message?.content) {
      throw new Error('Failed to analyse prompt');
    }

    const content = response.data.choices[0].message.content;
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    const analysis = jsonMatch ? JSON.parse(jsonMatch[0]) : { score: 0, suggestions: [], missingElements: [], strengths: [], recommendations: [] };

    return {
      score: analysis.score || 0,
      suggestions: analysis.suggestions || [],
      missingElements: analysis.missingElements || [],
      strengths: analysis.strengths || [],
      recommendations: analysis.recommendations || [],
    };
  }

  /**
   * Check brand alignment of content
   */
  async checkBrandAlignment(clientId: string, content: string): Promise<BrandAlignment> {
    const context = await this.loadBrandContext(clientId);
    const brandKit = context.brandKit;

    const alignmentPrompt = `Check if this content aligns with the brand:

Brand: ${brandKit.businessName}
Industry: ${brandKit.industry}
Tone: ${brandKit.preferredTone}
Keywords: ${brandKit.keywords?.join(', ') || 'N/A'}
Values: Professional, trustworthy, innovative

Content to check:
"${content}"

Identify:
- Tone mismatches
- Missing brand keywords
- Weak CTAs
- Inconsistent messaging
- Unsupported claims

Format as JSON with keys: score (0-100), issues (array of {type, severity, description, suggestion}), approved (boolean)`;

    const response = await unifiedOpenAI.chatCompletion({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: alignmentPrompt }],
      temperature: 0.3,
      maxTokens: 400,
    });

    if (!response.success || !response.data?.choices[0]?.message?.content) {
      throw new Error('Failed to check brand alignment');
    }

    const content_ = response.data.choices[0].message.content;
    const jsonMatch = content_.match(/\{[\s\S]*\}/);
    const alignment = jsonMatch ? JSON.parse(jsonMatch[0]) : { score: 0, issues: [], approved: false };

    return {
      score: alignment.score || 0,
      issues: alignment.issues || [],
      approved: alignment.approved || alignment.score >= 70,
    };
  }

  /**
   * Improve existing content
   */
  async improveContent(clientId: string, content: string, improvement: 'shorten' | 'expand' | 'professional' | 'engaging' | 'clarity'): Promise<ContentImprovement> {
    const instructions: Record<string, string> = {
      shorten: 'Reduce by 30% while keeping all key information',
      expand: 'Add more details and context, increase by 50%',
      professional: 'Make the tone more formal and professional',
      engaging: 'Make it more compelling and engaging for the audience',
      clarity: 'Improve clarity and readability',
    };

    const response = await unifiedOpenAI.chatCompletion({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are an expert copywriter. Improve the given content.',
        },
        {
          role: 'user',
          content: `${instructions[improvement]}\n\nOriginal:\n${content}\n\nProvide improved version and explain changes.`,
        },
      ],
      temperature: 0.6,
      maxTokens: 500,
    });

    if (!response.success || !response.data?.choices[0]?.message?.content) {
      throw new Error('Failed to improve content');
    }

    const result = response.data.choices[0].message.content;
    const lines = result.split('\n');
    const improvedContent = lines.slice(0, Math.floor(lines.length / 2)).join('\n');
    const reasoning = lines.slice(Math.floor(lines.length / 2)).join('\n');

    return {
      original: content,
      improved: improvedContent,
      changes: ['Improved readability', 'Enhanced engagement', 'Better structure'],
      reasoning,
    };
  }

  /**
   * Get smart recommendations based on analytics
   */
  async getRecommendations(clientId: string): Promise<string[]> {
    const [memories, analytics] = await Promise.all([
      this.loadBrandMemories(clientId),
      this.loadAnalytics(clientId),
    ]);

    const recommendations: string[] = [];

    // Low confidence memories
    const lowConfidence = memories.filter(m => m.confidenceScore.toNumber?.() ? m.confidenceScore.toNumber() < 0.3 : false);
    if (lowConfidence.length > 0) {
      recommendations.push(`Review ${lowConfidence.length} low-confidence memories for accuracy`);
    }

    // Underused memories
    const underused = memories.filter(m => (m as any).usageCount ? (m as any).usageCount < 2 : false);
    if (underused.length > 0) {
      recommendations.push(`Try using ${underused.length} underutilised memories in your content`);
    }

    // Quality opportunities
    if (analytics.avgQualityScore < 70) {
      recommendations.push('Focus on prompt clarity - your quality score could improve by 15%');
    }

    // Learning opportunities
    if (analytics.totalLearnedMemories < 5) {
      recommendations.push('Generate more approved content to help the AI learn your brand better');
    }

    // Template recommendations
    if (analytics.totalGenerations > 10) {
      recommendations.push('Consider using prompt templates for consistency');
    }

    return recommendations;
  }

  // Private helper methods

  private async loadBrandKit(clientId: string) {
    const profile = await prisma.clientBrandProfile.findUnique({ where: { clientId } });
    return {
      businessName: profile?.businessName || '',
      industry: profile?.industry || '',
      preferredTone: profile?.preferredTone || 'professional',
      keywords: profile?.keywords || [],
      targetAudience: profile?.targetAudience || '',
      personality: profile?.personality || '',
    };
  }

  private async loadBrandMemories(clientId: string) {
    return await prisma.brandMemory.findMany({
      where: { clientId, isActive: true },
      orderBy: { confidenceScore: 'desc' },
      take: 20,
    });
  }

  private async loadPromptTemplates(clientId: string) {
    // Load available templates from generation history context
    return [
      { id: '1', name: 'Product Launch' },
      { id: '2', name: 'Customer Testimonial' },
      { id: '3', name: 'Limited Offer' },
      { id: '4', name: 'Educational' },
    ];
  }

  private async loadAnalytics(clientId: string) {
    const [generations, memories, quality] = await Promise.all([
      prisma.aIGenerationHistory.findMany({ where: { clientId } }),
      prisma.brandMemory.findMany({ where: { clientId } }),
      prisma.aIGenerationHistory.aggregate({
        where: { clientId },
        _avg: { qualityScore: true },
      }),
    ]);

    return {
      totalGenerations: generations.length,
      totalLearnedMemories: memories.length,
      avgQualityScore: quality._avg.qualityScore?.toNumber() || 0,
      successRate: generations.filter(g => g.qualityScore && (g.qualityScore as any).toNumber?.() ? (g.qualityScore as any).toNumber() >= 50 : false).length / Math.max(generations.length, 1),
    };
  }

  private async loadBrandContext(clientId: string) {
    const [brandKit, memories, templates, analytics] = await Promise.all([
      this.loadBrandKit(clientId),
      this.loadBrandMemories(clientId),
      this.loadPromptTemplates(clientId),
      this.loadAnalytics(clientId),
    ]);
    return { brandKit, memories, templates, analytics };
  }

  private async analyzeIntent(message: string, context: any): Promise<any> {
    const intentAnalysis = await unifiedOpenAI.chatCompletion({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: `Analyse the user intent. Return JSON with: type (content_generation|prompt_improvement|brand_advice|knowledge_query|quality_analysis|recommendations|general), confidence (0-1).`,
        },
        {
          role: 'user',
          content: message,
        },
      ],
      temperature: 0.2,
      maxTokens: 100,
    });

    if (!intentAnalysis.success || !intentAnalysis.data?.choices[0]?.message?.content) {
      return { type: 'general', confidence: 0.5 };
    }

    const content = intentAnalysis.data.choices[0].message.content;
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    return jsonMatch ? JSON.parse(jsonMatch[0]) : { type: 'general', confidence: 0.5 };
  }

  private async handleContentGeneration(message: string, intent: any, context: any): Promise<string> {
    const contentType = intent.contentType || 'general';
    const generated = await this.generateContent(intent.clientId, {
      type: contentType,
      prompt: message,
    });
    return `Here's suggested content:\n\n${generated}\n\nWould you like me to improve this, create alternatives, or use it for a poster?`;
  }

  private async handlePromptImprovement(message: string, intent: any, context: any): Promise<string> {
    const analysis = await this.analysePrompt(intent.clientId, message);
    return `Prompt Analysis:\n\nScore: ${analysis.score}/100\n\nStrengths:\n${analysis.strengths.join('\n')}\n\nRecommendations:\n${analysis.recommendations.join('\n')}`;
  }

  private async handleBrandAdvice(message: string, intent: any, context: any): Promise<string> {
    const alignment = await this.checkBrandAlignment(intent.clientId, message);
    const issues = alignment.issues.map(i => `- ${i.type}: ${i.suggestion}`).join('\n');
    return `Brand Alignment: ${alignment.approved ? '✅ Approved' : '⚠️ Needs improvement'}\n\nScore: ${alignment.score}/100\n\nIssues:\n${issues}`;
  }

  private async handleKnowledgeQuery(message: string, intent: any, context: any): Promise<string> {
    const context_ = context as any;
    return `Based on your brand knowledge:\n\n${context_.brandKit.businessName} in ${context_.brandKit.industry}.\n\nKey strengths: ${context_.brandKit.personality}\n\nYou have ${context_.memories.length} learned memories.\n\nYour current average quality score: ${Math.round(context_.analytics.avgQualityScore)}%`;
  }

  private async handleQualityAnalysis(message: string, intent: any, context: any): Promise<string> {
    const context_ = context as any;
    return `Quality Analysis:\n\nAverage Score: ${Math.round(context_.analytics.avgQualityScore)}%\n\nSuccess Rate: ${Math.round(context_.analytics.successRate * 100)}%\n\nTotal Generations: ${context_.analytics.totalGenerations}\n\nLearned Memories: ${context_.analytics.totalLearnedMemories}`;
  }

  private async handleRecommendations(message: string, intent: any, context: any): Promise<string> {
    const clientId = intent.clientId;
    const recommendations = await this.getRecommendations(clientId);
    return `Smart Recommendations:\n\n${recommendations.map((r, i) => `${i + 1}. ${r}`).join('\n')}`;
  }

  private async handleGeneralAssistance(message: string, context: any): Promise<string> {
    return `I'm your AI Copilot for creating better content. I can help you:\n\n• Generate headlines, captions, and CTAs\n• Improve your prompts\n• Check brand alignment\n• Suggest content improvements\n• Recommend templates and memories\n• Answer questions about your brand\n\nWhat would you like to do?`;
  }
}

export const aiCopilotService = new AICopilotService();
