import { Request, Response } from 'express';
import { StyleEngineService } from '../../services/ai/style-engine.service.js';

const styleEngine = new StyleEngineService();

export const styleController = {
  async listStyles(req: Request, res: Response) {
    try {
      const styles = await styleEngine.listStyles();

      res.json({
        count: styles.length,
        styles: styles.map(s => ({
          id: s.id,
          name: s.name,
          description: s.description,
          colorTone: s.colorTone,
          photographyStyle: s.photographyStyle,
          composition: s.composition,
          applicableIndustries: s.applicableIndustries,
          promptKeywords: s.promptKeywords,
        })),
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getStyle(req: Request, res: Response) {
    try {
      const { styleId } = req.params;

      const validation = await styleEngine.validateStyle(styleId);
      if (!validation.valid) {
        res.status(404).json({ error: validation.message });
        return;
      }

      const style = validation.metadata!;
      const metadata = await styleEngine.getStyleMetadata(styleId);

      res.json({
        style: {
          id: style.id,
          name: style.name,
          description: style.description,
          colorTone: style.colorTone,
          photographyStyle: style.photographyStyle,
          composition: style.composition,
          applicableIndustries: style.applicableIndustries,
          promptKeywords: style.promptKeywords,
        },
        metadata: {
          usageStats: metadata?.usageStats,
          relatedStyles: metadata?.relatedStyles,
          description: styleEngine.getStyleDescription(style),
        },
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async validateStyle(req: Request, res: Response) {
    try {
      const { styleId } = req.body;

      if (!styleId) {
        res.status(400).json({ error: 'styleId is required' });
        return;
      }

      const validation = await styleEngine.validateStyle(styleId);

      res.json({
        valid: validation.valid,
        message: validation.message,
        styleId,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async applyStyle(req: Request, res: Response) {
    try {
      const { styleId, basePrompt, industry, brandPersonality } = req.body;

      if (!styleId || !basePrompt) {
        res
          .status(400)
          .json({ error: 'styleId and basePrompt are required' });
        return;
      }

      const validation = await styleEngine.validateStyle(styleId);
      if (!validation.valid) {
        res.status(404).json({ error: validation.message });
        return;
      }

      const style = validation.metadata!;
      const application = styleEngine.applyStyleToPrompt(basePrompt, style, {
        industry,
        brandPersonality,
      });

      res.json(application);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async recommendStyles(req: Request, res: Response) {
    try {
      const clientId = req.params.id;
      const { userPrompt, industryKeywords } = req.body;

      if (!userPrompt) {
        res.status(400).json({ error: 'userPrompt is required' });
        return;
      }

      // TODO: Fetch actual brand profile for the client
      const brandProfile = req.body.brandProfile;

      const recommendations = await styleEngine.recommendStyles(
        userPrompt,
        brandProfile,
        industryKeywords
      );

      res.json({
        count: recommendations.length,
        recommendations: recommendations.slice(0, 5), // Return top 5
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getStylesForIndustry(req: Request, res: Response) {
    try {
      const { industry } = req.params;

      if (!industry) {
        res.status(400).json({ error: 'industry parameter is required' });
        return;
      }

      const styles = await styleEngine.getStylesForIndustry(industry);

      res.json({
        industry,
        count: styles.length,
        styles: styles.map(s => ({
          id: s.id,
          name: s.name,
          description: s.description,
          applicableIndustries: s.applicableIndustries,
        })),
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async compareStyles(req: Request, res: Response) {
    try {
      const { styleIds } = req.body;

      if (!styleIds || !Array.isArray(styleIds) || styleIds.length < 2) {
        res
          .status(400)
          .json({
            error: 'styleIds array with at least 2 styles is required',
          });
        return;
      }

      const comparison = await styleEngine.getStyleComparison(
        styleIds.slice(0, 5)
      ); // Limit to 5 styles

      res.json({
        count: comparison.length,
        comparison,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async createCustomStyle(req: Request, res: Response) {
    try {
      const { name, description, colorTone, photographyStyle, composition, promptKeywords, applicableIndustries } = req.body;

      if (!name || !description || !colorTone || !photographyStyle || !composition) {
        res.status(400).json({
          error: 'name, description, colorTone, photographyStyle, and composition are required',
        });
        return;
      }

      const style = await styleEngine.createCustomStyle({
        name,
        description,
        colorTone,
        photographyStyle,
        composition,
        promptKeywords,
        applicableIndustries,
      });

      res.status(201).json({
        id: style.id,
        name: style.name,
        description: style.description,
        message: 'Custom style created successfully',
      });
    } catch (error: any) {
      if (error.message.includes('already exists')) {
        res.status(409).json({ error: error.message });
      } else {
        res.status(500).json({ error: error.message });
      }
    }
  },

  async getStyleMetadata(req: Request, res: Response) {
    try {
      const { styleId } = req.params;

      const metadata = await styleEngine.getStyleMetadata(styleId);

      if (!metadata) {
        res.status(404).json({ error: `Style "${styleId}" not found` });
        return;
      }

      res.json({
        styleId,
        description: styleEngine.getStyleDescription(metadata.style),
        usageStats: metadata.usageStats,
        relatedStyles: metadata.relatedStyles,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },
};
