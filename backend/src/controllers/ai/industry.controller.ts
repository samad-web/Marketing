import { Request, Response } from 'express';
import { IndustryDetectionService } from '../../services/ai/industry-detection.service.js';
import { PresetService } from '../../services/ai/preset.service.js';

const industryService = new IndustryDetectionService();
const presetService = new PresetService();

export const industryController = {
  async detectIndustry(req: Request, res: Response) {
    try {
      const { businessName, description } = req.body;

      if (!businessName) {
        res.status(400).json({ error: 'Business name is required' });
        return;
      }

      const result = industryService.detectIndustry({
        businessName,
        description,
      });

      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async listIndustries(req: Request, res: Response) {
    try {
      const industries = Object.keys({
        Technology: {},
        Healthcare: {},
        Retail: {},
        Finance: {},
        Education: {},
        Restaurant: {},
        Real_Estate: {},
        Manufacturing: {},
        Construction: {},
        Fitness: {},
        Logistics: {},
        Interior_Design: {},
        Jewelry: {},
      }).map(id => ({
        id: id.toLowerCase(),
        name: id.replace('_', ' '),
      }));

      res.json(industries);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getIndustryPresets(req: Request, res: Response) {
    try {
      const { industryId } = req.params;

      const presets = industryService.getIndustryPresets(industryId);

      res.json(presets);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },
};

export const presetController = {
  async listStyles(req: Request, res: Response) {
    try {
      const presets = await presetService.getStylePresets();

      res.json(presets);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async listCompositions(req: Request, res: Response) {
    try {
      const presets = await presetService.getCompositionPresets();

      res.json(presets);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getStyle(req: Request, res: Response) {
    try {
      const { styleId } = req.params;

      const preset = await presetService.getStylePresetById(styleId);

      if (!preset) {
        res.status(404).json({ error: 'Style not found' });
        return;
      }

      res.json(preset);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getComposition(req: Request, res: Response) {
    try {
      const { compositionId } = req.params;

      const preset = await presetService.getCompositionPresetById(compositionId);

      if (!preset) {
        res.status(404).json({ error: 'Composition not found' });
        return;
      }

      res.json(preset);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },
};
