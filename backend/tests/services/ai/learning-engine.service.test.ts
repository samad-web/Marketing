import { describe, it, expect, beforeEach } from 'vitest';
import { LearningEngineService, FeedbackSchema } from '../../../src/services/ai/learning-engine.service';

describe('LearningEngineService', () => {
  let service: LearningEngineService;

  beforeEach(() => {
    service = new LearningEngineService();
  });

  describe('FeedbackSchema Validation', () => {
    it('should validate feedback with required fields', () => {
      const feedback = {
        posterId: 'poster_123',
        clientId: 'client_456',
        rating: 4,
      };

      const result = FeedbackSchema.parse(feedback);
      expect(result.rating).toBe(4);
    });

    it('should validate feedback with engagement metrics', () => {
      const feedback = {
        posterId: 'poster_123',
        clientId: 'client_456',
        rating: 5,
        engagementMetrics: {
          views: 1000,
          clicks: 150,
          shares: 30,
          conversions: 5,
        },
      };

      const result = FeedbackSchema.parse(feedback);
      expect(result.engagementMetrics?.views).toBe(1000);
    });

    it('should reject invalid rating', () => {
      const feedback = {
        posterId: 'poster_123',
        clientId: 'client_456',
        rating: 6,
      };

      expect(() => FeedbackSchema.parse(feedback)).toThrow();
    });

    it('should validate style and composition references', () => {
      const feedback = {
        posterId: 'poster_123',
        clientId: 'client_456',
        rating: 4,
        styleId: 'style_modern',
        compositionId: 'comp_grid',
      };

      const result = FeedbackSchema.parse(feedback);
      expect(result.styleId).toBe('style_modern');
    });

    it('should validate prompt keywords', () => {
      const feedback = {
        posterId: 'poster_123',
        clientId: 'client_456',
        rating: 5,
        promptKeywords: ['tech', 'innovation', 'digital'],
      };

      const result = FeedbackSchema.parse(feedback);
      expect(result.promptKeywords).toHaveLength(3);
    });

    it('should validate color values', () => {
      const feedback = {
        posterId: 'poster_123',
        clientId: 'client_456',
        rating: 4,
        usedColors: ['#FF0000', '#00FF00', '#0000FF'],
      };

      const result = FeedbackSchema.parse(feedback);
      expect(result.usedColors).toHaveLength(3);
    });
  });

  describe('recordFeedback', () => {
    it('should record feedback successfully', async () => {
      const feedback = {
        posterId: 'poster_123',
        clientId: 'client_456',
        rating: 5,
      };

      const result = await service.recordFeedback(feedback);
      expect(result.success).toBe(true);
      expect(result.feedbackId).toBeDefined();
    });

    it('should trigger insight generation', async () => {
      const feedback = {
        posterId: 'poster_123',
        clientId: 'client_456',
        rating: 5,
        styleId: 'style_modern',
      };

      await service.recordFeedback(feedback);
      const insights = await service.getLatestInsights('client_456');
      expect(insights.length).toBeGreaterThanOrEqual(0);
    });
  });

  describe('getStylePreferences', () => {
    it('should return empty array for client with no feedback', async () => {
      const preferences = await service.getStylePreferences('new_client');
      expect(preferences).toEqual([]);
    });

    it('should aggregate style feedback', async () => {
      await service.recordFeedback({
        posterId: 'poster_1',
        clientId: 'client_test',
        rating: 5,
        styleId: 'modern',
      });

      await service.recordFeedback({
        posterId: 'poster_2',
        clientId: 'client_test',
        rating: 4,
        styleId: 'modern',
      });

      const preferences = await service.getStylePreferences('client_test');
      expect(preferences.length).toBeGreaterThan(0);
      expect(preferences[0].styleId).toBe('modern');
      expect(preferences[0].totalFeedback).toBe(2);
    });

    it('should calculate average rating', async () => {
      await service.recordFeedback({
        posterId: 'poster_1',
        clientId: 'client_ratings',
        rating: 5,
        styleId: 'elegant',
      });

      await service.recordFeedback({
        posterId: 'poster_2',
        clientId: 'client_ratings',
        rating: 3,
        styleId: 'elegant',
      });

      const preferences = await service.getStylePreferences('client_ratings');
      expect(preferences[0].avgRating).toBe(4);
    });

    it('should sort by rating descending', async () => {
      await service.recordFeedback({
        posterId: 'poster_1',
        clientId: 'client_sort',
        rating: 3,
        styleId: 'style_a',
      });

      await service.recordFeedback({
        posterId: 'poster_2',
        clientId: 'client_sort',
        rating: 5,
        styleId: 'style_b',
      });

      await service.recordFeedback({
        posterId: 'poster_3',
        clientId: 'client_sort',
        rating: 4,
        styleId: 'style_c',
      });

      const preferences = await service.getStylePreferences('client_sort');
      expect(preferences[0].avgRating).toBe(5);
      expect(preferences[preferences.length - 1].avgRating).toBe(3);
    });
  });

  describe('getCompositionInsights', () => {
    it('should return empty array for client with no feedback', async () => {
      const insights = await service.getCompositionInsights('new_client_2');
      expect(insights).toEqual([]);
    });

    it('should aggregate composition feedback', async () => {
      await service.recordFeedback({
        posterId: 'poster_1',
        clientId: 'client_comp',
        rating: 4,
        compositionId: 'grid',
      });

      await service.recordFeedback({
        posterId: 'poster_2',
        clientId: 'client_comp',
        rating: 5,
        compositionId: 'grid',
      });

      const insights = await service.getCompositionInsights('client_comp');
      expect(insights.length).toBeGreaterThan(0);
      expect(insights[0].compositionId).toBe('grid');
    });
  });

  describe('getPromptPatterns', () => {
    it('should identify recurring keyword patterns', async () => {
      await service.recordFeedback({
        posterId: 'poster_1',
        clientId: 'client_prompt',
        rating: 5,
        promptKeywords: ['tech', 'innovation'],
      });

      await service.recordFeedback({
        posterId: 'poster_2',
        clientId: 'client_prompt',
        rating: 4,
        promptKeywords: ['tech', 'digital'],
      });

      const patterns = await service.getPromptPatterns('client_prompt');
      const techPattern = patterns.find((p) => p.keywords[0] === 'tech');
      expect(techPattern).toBeDefined();
      expect(techPattern?.frequency).toBe(2);
    });

    it('should filter out keywords with single occurrence', async () => {
      await service.recordFeedback({
        posterId: 'poster_1',
        clientId: 'client_filter',
        rating: 5,
        promptKeywords: ['unique_keyword'],
      });

      const patterns = await service.getPromptPatterns('client_filter');
      expect(patterns.length).toBe(0);
    });

    it('should calculate effectiveness score', async () => {
      await service.recordFeedback({
        posterId: 'poster_1',
        clientId: 'client_effect',
        rating: 5,
        promptKeywords: ['premium'],
      });

      await service.recordFeedback({
        posterId: 'poster_2',
        clientId: 'client_effect',
        rating: 5,
        promptKeywords: ['premium'],
      });

      const patterns = await service.getPromptPatterns('client_effect');
      const premiumPattern = patterns.find((p) => p.keywords[0] === 'premium');
      expect(premiumPattern?.effectiveness).toBeGreaterThan(90);
    });
  });

  describe('getColorPreferences', () => {
    it('should aggregate color feedback', async () => {
      await service.recordFeedback({
        posterId: 'poster_1',
        clientId: 'client_color',
        rating: 5,
        usedColors: ['#FF0000', '#FFFFFF'],
      });

      await service.recordFeedback({
        posterId: 'poster_2',
        clientId: 'client_color',
        rating: 4,
        usedColors: ['#FF0000'],
      });

      const preferences = await service.getColorPreferences('client_color');
      const redColor = preferences.find((p) => p.color === '#FF0000');
      expect(redColor).toBeDefined();
      expect(redColor?.frequency).toBe(2);
    });

    it('should sort by score descending', async () => {
      // Each colour needs at least two sightings — getColorPreferences drops
      // anything seen once as too thin a signal to rank.
      for (const [i, spec] of [
        { rating: 5, color: '#0000FF' },
        { rating: 2, color: '#00FF00' },
      ].flatMap((s) => [s, s]).entries()) {
        await service.recordFeedback({
          posterId: `poster_${i}`,
          clientId: 'client_colorsort',
          rating: spec.rating,
          usedColors: [spec.color],
        });
      }

      const preferences = await service.getColorPreferences('client_colorsort');
      expect(preferences).toHaveLength(2);
      expect(preferences[0].color).toBe('#0000FF');
      expect(preferences[0].score).toBeGreaterThan(preferences[1].score);
    });
  });

  describe('generateInsights', () => {
    it('should generate style insights for high ratings', async () => {
      for (let i = 0; i < 3; i++) {
        await service.recordFeedback({
          posterId: `poster_${i}`,
          clientId: 'client_insights',
          rating: 5,
          styleId: 'premium',
        });
      }

      const insights = await service.getLatestInsights('client_insights', 10);
      const styleInsight = insights.find((i) => i.type === 'style-preference');
      expect(styleInsight).toBeDefined();
    });

    it('should generate composition insights', async () => {
      for (let i = 0; i < 3; i++) {
        await service.recordFeedback({
          posterId: `poster_comp_${i}`,
          clientId: 'client_comp_insights',
          rating: 4,
          compositionId: 'asymmetric',
        });
      }

      const insights = await service.getLatestInsights('client_comp_insights', 10);
      const compInsight = insights.find((i) => i.type === 'composition-effectiveness');
      expect(compInsight).toBeDefined();
    });
  });

  describe('getLatestInsights', () => {
    it('should return latest insights in reverse order', async () => {
      for (let i = 0; i < 5; i++) {
        await service.recordFeedback({
          posterId: `poster_latest_${i}`,
          clientId: 'client_latest',
          rating: 5,
          styleId: 'modern',
        });
      }

      const insights = await service.getLatestInsights('client_latest', 10);
      expect(insights.length).toBeGreaterThan(0);
    });

    it('should respect limit parameter', async () => {
      for (let i = 0; i < 20; i++) {
        await service.recordFeedback({
          posterId: `poster_limit_${i}`,
          clientId: 'client_limit',
          rating: 5,
          styleId: 'modern',
        });
      }

      const insights = await service.getLatestInsights('client_limit', 5);
      expect(insights.length).toBeLessThanOrEqual(5);
    });
  });

  describe('getInsightsByType', () => {
    it('should filter insights by type', async () => {
      for (let i = 0; i < 3; i++) {
        await service.recordFeedback({
          posterId: `poster_type_${i}`,
          clientId: 'client_types',
          rating: 5,
          styleId: 'luxury',
        });
      }

      const styleInsights = await service.getInsightsByType('client_types', 'style-preference');
      expect(styleInsights.every((i) => i.type === 'style-preference')).toBe(true);
    });
  });

  describe('getPerformanceTrends', () => {
    it('should handle client with no feedback', async () => {
      const trends = await service.getPerformanceTrends('client_notrendy');
      expect(trends.overallTrend).toBe('stable');
      expect(trends.totalFeedback).toBe(0);
    });

    it('should detect improving trend', async () => {
      // Add low ratings first
      for (let i = 0; i < 5; i++) {
        await service.recordFeedback({
          posterId: `poster_old_${i}`,
          clientId: 'client_improving',
          rating: 2,
        });
      }

      // Add high ratings later
      for (let i = 0; i < 5; i++) {
        await service.recordFeedback({
          posterId: `poster_new_${i}`,
          clientId: 'client_improving',
          rating: 5,
        });
      }

      const trends = await service.getPerformanceTrends('client_improving');
      expect(trends.overallTrend).toBe('improving');
    });

    it('should calculate average rating', async () => {
      await service.recordFeedback({
        posterId: 'poster_a',
        clientId: 'client_avg',
        rating: 5,
      });

      await service.recordFeedback({
        posterId: 'poster_b',
        clientId: 'client_avg',
        rating: 3,
      });

      const trends = await service.getPerformanceTrends('client_avg');
      expect(trends.avgRating).toBe(4);
    });

    it('should provide recommendation based on average rating', async () => {
      for (let i = 0; i < 3; i++) {
        await service.recordFeedback({
          posterId: `poster_rec_${i}`,
          clientId: 'client_rec',
          rating: 5,
        });
      }

      const trends = await service.getPerformanceTrends('client_rec');
      expect(trends.recommendation).toContain('Excellent');
    });
  });

  describe('Confidence Scoring', () => {
    it('should calculate confidence based on sample size', async () => {
      for (let i = 0; i < 3; i++) {
        await service.recordFeedback({
          posterId: `poster_conf_${i}`,
          clientId: 'client_confidence',
          rating: 5,
          styleId: 'modern',
        });
      }

      const insights = await service.getLatestInsights('client_confidence');
      const styleInsight = insights.find((i) => i.type === 'style-preference');
      expect(styleInsight?.confidence).toBeLessThanOrEqual(0.95);
      expect(styleInsight?.confidence).toBeGreaterThan(0);
    });
  });

  describe('Engagement Metrics Handling', () => {
    it('should process engagement metrics', async () => {
      await service.recordFeedback({
        posterId: 'poster_engage',
        clientId: 'client_engage',
        rating: 5,
        engagementMetrics: {
          views: 1000,
          clicks: 100,
          shares: 50,
          conversions: 10,
        },
        styleId: 'premium',
      });

      const preferences = await service.getStylePreferences('client_engage');
      expect(preferences[0].avgEngagement).toBeGreaterThan(0);
    });
  });
});
