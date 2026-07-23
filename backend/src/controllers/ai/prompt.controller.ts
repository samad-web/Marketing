import { Request, Response } from 'express';
import { PromptOptimizerService } from '../../services/ai/prompt-optimizer.service.js';
import { BrandProfileService } from '../../services/ai/brand-profile.service.js';
import { PresetService } from '../../services/ai/preset.service.js';

const promptService = new PromptOptimizerService();
const brandService = new BrandProfileService();
const presetService = new PresetService();

export const promptController = {
  async optimizePrompt(req: Request, res: Response) {
    try {
      const clientId = req.params.id;
      const { userPrompt, styleId, compositionId } = req.body;

      if (!userPrompt || userPrompt.trim().length === 0) {
        res.status(400).json({ error: 'User prompt is required' });
        return;
      }

      // Validate prompt length
      const validation = promptService.validatePromptLength(userPrompt);
      if (!validation.valid) {
        res.status(400).json({ error: validation.message });
        return;
      }

      // Fetch brand profile
      const brandProfile = await brandService.getBrandProfile(clientId);

      // Fetch presets if IDs provided
      let stylePreset = null;
      let compositionPreset = null;

      if (styleId) {
        stylePreset = await presetService.getStylePresetById(styleId);
      }

      if (compositionId) {
        compositionPreset = await presetService.getCompositionPresetById(compositionId);
      }

      // Optimize prompt
      const optimized = promptService.optimizePrompt(
        userPrompt,
        brandProfile,
        {
          stylePreset,
          compositionPreset,
        }
      );

      res.json(optimized);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async buildSystemPrompt(req: Request, res: Response) {
    try {
      const clientId = req.params.id;
      const { industryPresets } = req.body;

      // Fetch brand profile
      const brandProfile = await brandService.getBrandProfile(clientId);

      const systemPrompt = promptService.buildSystemPrompt(
        brandProfile,
        industryPresets
      );

      res.json({ systemPrompt });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async validatePrompt(req: Request, res: Response) {
    try {
      const { prompt } = req.body;

      if (!prompt) {
        res.status(400).json({ error: 'Prompt is required' });
        return;
      }

      const validation = promptService.validatePromptLength(prompt);

      res.json({
        valid: validation.valid,
        length: validation.length,
        message: validation.message,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },
};
