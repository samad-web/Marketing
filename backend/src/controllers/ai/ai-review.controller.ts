import { Request, Response } from 'express';
import { AIReviewService, ReviewCriteriaSchema } from '../../services/ai/ai-review.service.js';

const aiReview = new AIReviewService();

export const aiReviewController = {
  async reviewPoster(req: Request, res: Response) {
    try {
      const {
        brandDescription,
        brandColors,
        industry,
        targetAudience,
        posterText,
        style,
        composition,
      } = req.body;

      if (!brandDescription || !brandColors || !industry || !targetAudience) {
        res.status(400).json({
          error: 'brandDescription, brandColors, industry, and targetAudience are required',
        });
        return;
      }

      const criteria = {
        brandDescription,
        brandColors,
        industry,
        targetAudience,
        posterText: posterText || [],
        style,
        composition,
      };

      // Validate criteria
      try {
        ReviewCriteriaSchema.parse(criteria);
      } catch (validationError: any) {
        res.status(400).json({
          error: 'Invalid criteria',
          details: validationError.errors,
        });
        return;
      }

      const result = await aiReview.reviewPoster(criteria);

      res.json({
        success: true,
        review: {
          overallScore: result.overallScore,
          consistency: result.consistency,
          marketing: result.marketing,
          relevance: result.relevance,
          verdict: result.verdict,
          feedback: result.feedback,
          timestamp: result.timestamp,
        },
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async quickReview(req: Request, res: Response) {
    try {
      const { industry, style, composition } = req.body;

      if (!industry) {
        res.status(400).json({ error: 'industry is required' });
        return;
      }

      // Quick review without detailed feedback
      const criteria = {
        brandDescription: 'Quick review mode',
        brandColors: ['#000000', '#FFFFFF'],
        industry,
        targetAudience: 'General audience',
        style,
        composition,
      };

      const result = await aiReview.reviewPoster(criteria);

      res.json({
        success: true,
        score: result.overallScore,
        verdict: result.verdict,
        recommendations: result.marketing.recommendations.slice(0, 3),
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async batchReview(req: Request, res: Response) {
    try {
      const { reviews } = req.body;

      if (!Array.isArray(reviews)) {
        res.status(400).json({ error: 'reviews must be an array' });
        return;
      }

      const results = await Promise.all(
        reviews.map((review: any) =>
          aiReview
            .reviewPoster({
              brandDescription: review.brandDescription || '',
              brandColors: review.brandColors || ['#000000'],
              industry: review.industry || 'tech',
              targetAudience: review.targetAudience || 'general',
              posterText: review.posterText || [],
              style: review.style,
              composition: review.composition,
            })
            .then((result) => ({
              id: review.id,
              score: result.overallScore,
              verdict: result.verdict,
              feedbackCount: result.feedback.length,
            }))
            .catch((err) => ({
              id: review.id,
              error: err.message,
            })),
        ),
      );

      const approved = results.filter((r: any) => r.verdict === 'approved').length;
      const needsRevision = results.filter((r: any) => r.verdict === 'needs-revision').length;
      const rejected = results.filter((r: any) => r.verdict === 'rejected').length;
      const errors = results.filter((r: any) => r.error).length;

      res.json({
        success: true,
        totalReviewed: reviews.length,
        summary: {
          approved,
          needsRevision,
          rejected,
          errors,
        },
        results,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },
};
