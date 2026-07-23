import { Request, Response } from 'express';
import { BrandProfileService, CreateBrandProfileInput } from '../../services/ai/brand-profile.service.js';
import { BrandProfileGeneratorService } from '../../services/ai/brand-profile-generator.service.js';

const service = new BrandProfileService();
const generatorService = new BrandProfileGeneratorService();

export const brandProfileController = {
  async create(req: Request, res: Response) {
    try {
      const clientId = req.params.id;
      const data = req.body as CreateBrandProfileInput;

      const profile = await service.createBrandProfile(clientId, data);
      res.status(201).json(profile);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        res.status(400).json({ error: 'Validation failed', details: error.errors });
      } else {
        res.status(500).json({ error: error.message });
      }
    }
  },

  async get(req: Request, res: Response) {
    try {
      const clientId = req.params.id;

      const profile = await service.getBrandProfile(clientId);
      if (!profile) {
        res.status(404).json({ error: 'Brand profile not found' });
        return;
      }

      res.json(profile);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async update(req: Request, res: Response) {
    try {
      const clientId = req.params.id;
      const data = req.body as Partial<CreateBrandProfileInput>;

      const profile = await service.updateBrandProfile(clientId, data);
      res.json(profile);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        res.status(400).json({ error: 'Validation failed', details: error.errors });
      } else {
        res.status(500).json({ error: error.message });
      }
    }
  },

  async delete(req: Request, res: Response) {
    try {
      const clientId = req.params.id;

      const profile = await service.deleteBrandProfile(clientId);
      res.json(profile);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async generateAI(req: Request, res: Response) {
    try {
      const { businessName, description } = req.body;

      if (!businessName || businessName.trim().length === 0) {
        res.status(400).json({ error: 'Business name is required' });
        return;
      }

      const generated = await generatorService.generateBrandProfile({
        businessName: businessName.trim(),
        description: description?.trim(),
      });

      const validation = await generatorService.validateGeneratedProfile(generated);
      if (!validation.valid) {
        res.status(400).json({ error: 'Generated profile validation failed', details: validation.errors });
        return;
      }

      res.json(generated);
    } catch (error: any) {
      if (error.message.includes('Non-retryable error') || error.message.includes('API key not configured')) {
        res.status(400).json({ error: error.message });
      } else if (error.message.includes('rate limit')) {
        res.status(429).json({ error: 'Rate limited. Please try again later.' });
      } else {
        res.status(500).json({ error: error.message || 'Failed to generate brand profile' });
      }
    }
  },
};
