import { env } from '../../config/env.js';
import { z } from 'zod';
import { unifiedOpenAI } from '../../lib/unified-openai.service.js';

const GeneratedProfileSchema = z.object({
  businessName: z.string().min(1).max(255),
  industry: z.string().min(1).max(100),
  subIndustry: z.string().max(100).optional().nullable(),
  personality: z.string().max(100).optional().nullable(),
  preferredStyle: z.string().max(100).optional().nullable(),
  preferredTone: z.string().max(100).optional().nullable(),
  targetAudience: z.string().max(500).optional().nullable(),
  businessDescription: z.string().max(2000).optional().nullable(),
  campaignGoals: z.array(z.string()).optional().nullable(),
  keywords: z.array(z.string()).optional().nullable(),
});

export type GeneratedBrandProfile = z.infer<typeof GeneratedProfileSchema>;

export class BrandProfileGeneratorService {
  async generateBrandProfile(businessData: {
    businessName: string;
    description?: string;
  }): Promise<GeneratedBrandProfile> {
    if (!env.openai.apiKey) {
      throw new Error('OpenAI API key not configured. Set OPENAI_API_KEY in environment variables.');
    }

    const prompt = this.buildPrompt(businessData);

    try {
      // Use unified wrapper (includes retry logic)
      const result = await unifiedOpenAI.chatCompletion({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'You are an expert marketing strategist. Analyze business information and generate a comprehensive brand profile. Respond ONLY with valid JSON.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 0.7,
        maxTokens: 1500,
      });

      if (!result.success || !result.data) {
        throw new Error(result.error?.message || 'Failed to generate brand profile');
      }

      const content = result.data.choices?.[0]?.message?.content;
      if (!content) throw new Error('Empty response from OpenAI');

      return this.parseAIResponse(content, businessData.businessName);
    } catch (error: any) {
      const errorMsg = error.message || 'Unknown error';
      throw new Error(`Failed to generate brand profile: ${errorMsg}`);
    }
  }

  private buildPrompt(businessData: { businessName: string; description?: string }): string {
    return `
Analyze this business and generate a comprehensive brand profile in JSON format.

Business Name: ${businessData.businessName}
${businessData.description ? `Description: ${businessData.description}` : ''}

Generate a JSON object with the following structure (all fields except businessName and industry are optional):

{
  "businessName": "string",
  "industry": "string (e.g., Technology, Healthcare, Retail, Finance, Fitness, Restaurant, Real Estate)",
  "subIndustry": "string (specific segment within the industry)",
  "personality": "string (e.g., Professional, Playful, Sophisticated, Casual, Bold)",
  "preferredStyle": "string (e.g., Luxury, Premium, Corporate, Minimal, Editorial, Industrial, Elegant, Modern, Playful)",
  "preferredTone": "string (e.g., Friendly, Formal, Casual, Inspiring, Authoritative)",
  "targetAudience": "string (describe the ideal customer)",
  "businessDescription": "string (refined business description)",
  "campaignGoals": ["string", "string"] (up to 3 goals like 'Increase brand awareness', 'Drive sales', etc.),
  "keywords": ["string", "string"] (5-7 relevant keywords)
}

Respond ONLY with valid JSON, no additional text.
`;
  }

  private parseAIResponse(content: string, businessName: string): GeneratedBrandProfile {
    try {
      const parsed = JSON.parse(content);

      // Ensure businessName is set
      if (!parsed.businessName) {
        parsed.businessName = businessName;
      }

      // Validate against schema
      const validated = GeneratedProfileSchema.parse(parsed);
      return validated;
    } catch (error: any) {
      throw new Error(`Failed to parse AI response: ${error.message}`);
    }
  }

  async validateGeneratedProfile(profile: GeneratedBrandProfile): Promise<{ valid: boolean; errors: string[] }> {
    const errors: string[] = [];

    if (!profile.businessName || profile.businessName.trim().length === 0) {
      errors.push('Business name is required');
    }

    if (!profile.industry || profile.industry.trim().length === 0) {
      errors.push('Industry is required');
    }

    if (profile.businessName && profile.businessName.length > 255) {
      errors.push('Business name is too long (max 255 characters)');
    }

    if (profile.industry && profile.industry.length > 100) {
      errors.push('Industry is too long (max 100 characters)');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}
