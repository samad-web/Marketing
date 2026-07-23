import { Request, Response } from 'express';
import { CompositionEngineService } from '../../services/ai/composition-engine.service.js';

const compositionEngine = new CompositionEngineService();

export const compositionController = {
  async listCompositions(req: Request, res: Response) {
    try {
      const compositions = await compositionEngine.listCompositions();

      res.json({
        count: compositions.length,
        compositions: compositions.map(c => ({
          id: c.id,
          name: c.name,
          description: c.description,
          aspectRatios: c.aspectRatios,
          promptInstructions: c.promptInstructions,
        })),
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getComposition(req: Request, res: Response) {
    try {
      const { compositionId } = req.params;

      const validation = await compositionEngine.validateComposition(
        compositionId
      );
      if (!validation.valid) {
        res.status(404).json({ error: validation.message });
        return;
      }

      const composition = validation.metadata!;
      const preview = await compositionEngine.getCompositionPreview(
        compositionId
      );

      res.json({
        composition: {
          id: composition.id,
          name: composition.name,
          description: composition.description,
          aspectRatios: composition.aspectRatios,
          promptInstructions: composition.promptInstructions,
        },
        preview: preview ? {
          visualGuide: preview.visualGuide,
          useCases: preview.useCases,
          layoutGuidance: `Safe Zone: Top ${preview.safeZone.top}%, Bottom ${preview.safeZone.bottom}%, Left ${preview.safeZone.left}%, Right ${preview.safeZone.right}%`,
        } : null,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async validateComposition(req: Request, res: Response) {
    try {
      const { compositionId } = req.body;

      if (!compositionId) {
        res.status(400).json({ error: 'compositionId is required' });
        return;
      }

      const validation = await compositionEngine.validateComposition(
        compositionId
      );

      res.json({
        valid: validation.valid,
        message: validation.message,
        compositionId,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async applyComposition(req: Request, res: Response) {
    try {
      const { compositionId, basePrompt, aspectRatio } = req.body;

      if (!compositionId || !basePrompt) {
        res.status(400).json({
          error: 'compositionId and basePrompt are required',
        });
        return;
      }

      const validation = await compositionEngine.validateComposition(
        compositionId
      );
      if (!validation.valid) {
        res.status(404).json({ error: validation.message });
        return;
      }

      const composition = validation.metadata!;
      const application = compositionEngine.applyCompositionToPrompt(
        basePrompt,
        composition,
        aspectRatio
      );

      res.json(application);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getCompositionForAspectRatio(req: Request, res: Response) {
    try {
      const { aspectRatio } = req.params;

      if (!aspectRatio) {
        res.status(400).json({
          error: 'aspectRatio parameter is required',
        });
        return;
      }

      const compositions = await compositionEngine.getCompositionForAspectRatio(
        aspectRatio
      );

      res.json({
        aspectRatio,
        count: compositions.length,
        compositions: compositions.map(c => ({
          id: c.id,
          name: c.name,
          description: c.description,
        })),
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async recommendCompositions(req: Request, res: Response) {
    try {
      const { aspectRatio, contentType, textHeavy } = req.body;

      if (!aspectRatio) {
        res.status(400).json({ error: 'aspectRatio is required' });
        return;
      }

      const recommendations =
        await compositionEngine.recommendCompositions(
          aspectRatio,
          contentType,
          textHeavy
        );

      res.json({
        aspectRatio,
        count: recommendations.length,
        recommendations: recommendations.map(c => ({
          id: c.id,
          name: c.name,
          description: c.description,
          aspectRatios: c.aspectRatios,
        })),
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getAspectRatioDetails(req: Request, res: Response) {
    try {
      const { aspectRatio } = req.params;

      if (!aspectRatio) {
        res.status(400).json({ error: 'aspectRatio parameter is required' });
        return;
      }

      const details = compositionEngine.getAspectRatioDetails(aspectRatio);

      if (!details) {
        res.status(404).json({
          error: `Aspect ratio "${aspectRatio}" not found`,
        });
        return;
      }

      res.json(details);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async listAspectRatios(req: Request, res: Response) {
    try {
      const ratios = compositionEngine.listStandardAspectRatios();

      res.json({
        count: ratios.length,
        aspectRatios: ratios,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async calculateResponsiveSize(req: Request, res: Response) {
    try {
      const { aspectRatio, maxWidth } = req.body;

      if (!aspectRatio || maxWidth === undefined) {
        res.status(400).json({
          error: 'aspectRatio and maxWidth are required',
        });
        return;
      }

      const size = compositionEngine.calculateResponsiveSize(
        aspectRatio,
        maxWidth
      );

      res.json({
        aspectRatio,
        maxWidth,
        calculatedSize: size,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getCompositionPreview(req: Request, res: Response) {
    try {
      const { compositionId } = req.params;

      const preview = await compositionEngine.getCompositionPreview(
        compositionId
      );

      if (!preview) {
        res.status(404).json({ error: `Composition "${compositionId}" not found` });
        return;
      }

      res.json(preview);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },
};
