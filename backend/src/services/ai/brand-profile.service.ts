import { BrandProfileRepository } from '../../repositories/ai/brand-profile.repository.js';
import type { ClientBrandProfile } from '@prisma/client';
import { z } from 'zod';

const BrandProfileSchema = z.object({
  businessName: z.string().min(1).max(255),
  industry: z.string().min(1).max(100),
  subIndustry: z.string().max(100).optional().nullable(),
  businessDescription: z.string().max(2000).optional().nullable(),
  personality: z.string().max(100).optional().nullable(),
  preferredStyle: z.string().max(100).optional().nullable(),
  preferredTone: z.string().max(100).optional().nullable(),
  colorPalette: z.any().optional().nullable(),
  preferredImagery: z.array(z.string()).optional().nullable(),
  preferredComposition: z.string().max(100).optional().nullable(),
  targetAudience: z.string().max(500).optional().nullable(),
  campaignGoals: z.array(z.string()).optional().nullable(),
  keywords: z.array(z.string()).optional().nullable(),
  negativeKeywords: z.array(z.string()).optional().nullable(),
  visualQuality: z.enum(['draft', 'professional', 'premium']).optional().nullable(),
  lightingPreference: z.string().max(100).optional().nullable(),
  aspectRatioPreference: z.string().max(20).optional().nullable(),
});

export type CreateBrandProfileInput = z.infer<typeof BrandProfileSchema>;

export class BrandProfileService {
  private repository: BrandProfileRepository;

  constructor() {
    this.repository = new BrandProfileRepository();
  }

  async createBrandProfile(
    clientId: string,
    data: CreateBrandProfileInput
  ): Promise<ClientBrandProfile> {
    const validated = BrandProfileSchema.parse(data);

    const existing = await this.repository.findByClientId(clientId);
    if (existing) {
      return this.repository.update(clientId, validated as any);
    }

    return this.repository.create(clientId, { clientId, ...validated } as any);
  }

  async getBrandProfile(clientId: string): Promise<ClientBrandProfile | null> {
    return this.repository.findByClientId(clientId);
  }

  async updateBrandProfile(
    clientId: string,
    data: Partial<CreateBrandProfileInput>
  ): Promise<ClientBrandProfile> {
    const validated = BrandProfileSchema.partial().parse(data);
    return this.repository.update(clientId, validated as any);
  }

  async deleteBrandProfile(clientId: string): Promise<ClientBrandProfile> {
    return this.repository.delete(clientId);
  }

  async validateBrandProfile(data: CreateBrandProfileInput): Promise<boolean> {
    try {
      BrandProfileSchema.parse(data);
      return true;
    } catch {
      return false;
    }
  }

  async incrementGenerationCount(clientId: string): Promise<void> {
    await this.repository.incrementGenerationCount(clientId);
  }
}
