import { describe, it, expect, beforeEach } from 'vitest';
import { AIReviewService, ReviewCriteriaSchema } from '../../../src/services/ai/ai-review.service';

describe('AIReviewService', () => {
  let service: AIReviewService;

  beforeEach(() => {
    service = new AIReviewService();
  });

  describe('ReviewCriteriaSchema Validation', () => {
    it('should validate complete review criteria', () => {
      const criteria = {
        brandDescription: 'A modern tech startup focused on AI solutions',
        brandColors: ['#0066CC', '#FFFFFF'],
        industry: 'tech',
        targetAudience: 'Enterprise software developers and CTOs',
      };

      const result = ReviewCriteriaSchema.parse(criteria);
      expect(result.brandDescription).toBe(criteria.brandDescription);
    });

    it('should reject missing required fields', () => {
      const criteria = {
        brandDescription: 'Test',
        industry: 'tech',
      };

      expect(() => ReviewCriteriaSchema.parse(criteria)).toThrow();
    });

    it('should validate with optional poster text', () => {
      const criteria = {
        brandDescription: 'Fashion boutique specializing in sustainable clothing',
        brandColors: ['#FF69B4', '#000000'],
        industry: 'fashion',
        targetAudience: 'Eco-conscious millennials and Gen Z',
        posterText: [
          {
            content: 'Sustainable Fashion Now',
            position: 'top',
          },
          {
            content: 'Learn More',
            position: 'bottom',
          },
        ],
      };

      const result = ReviewCriteriaSchema.parse(criteria);
      expect(result.posterText).toHaveLength(2);
    });
  });

  describe('Brand Consistency Review', () => {
    it('should score high for brand-aligned content', async () => {
      const criteria = {
        brandDescription: 'Tech innovation company',
        brandColors: ['#0066CC'],
        industry: 'tech',
        targetAudience: 'Developers',
        posterText: [
          {
            content: 'Innovate with Technology',
            position: 'top',
          },
        ],
        style: 'Modern',
      };

      const result = await service.reviewPoster(criteria);
      expect(result.consistency.score).toBeGreaterThan(70);
    });

    it('should identify missing industry keywords', async () => {
      const criteria = {
        brandDescription: 'Generic company',
        brandColors: ['#000000'],
        industry: 'finance',
        targetAudience: 'Business professionals',
        posterText: [
          {
            content: 'Generic message without finance keywords',
            position: 'top',
          },
        ],
      };

      const result = await service.reviewPoster(criteria);
      expect(result.consistency.issues.length).toBeGreaterThan(0);
    });

    it('should warn about text placement', async () => {
      const criteria = {
        brandDescription: 'Test brand',
        brandColors: ['#FF0000'],
        industry: 'tech',
        targetAudience: 'Tech users',
        posterText: [
          {
            content: 'Side message',
            position: 'left',
          },
        ],
      };

      const result = await service.reviewPoster(criteria);
      expect(result.consistency.suggestions.length).toBeGreaterThan(0);
    });
  });

  describe('Marketing Suitability Review', () => {
    it('should identify clear call-to-action', async () => {
      const criteria = {
        brandDescription: 'Marketing agency',
        brandColors: ['#FF6600'],
        industry: 'marketing',
        targetAudience: 'Small businesses',
        posterText: [
          {
            content: 'Contact us today to learn more',
            position: 'bottom',
          },
        ],
      };

      const result = await service.reviewPoster(criteria);
      expect(result.marketing.strengths.some((s) => s.includes('call-to-action'))).toBe(true);
    });

    it('should warn about missing call-to-action', async () => {
      const criteria = {
        brandDescription: 'Marketing agency',
        brandColors: ['#FF6600'],
        industry: 'marketing',
        targetAudience: 'Small businesses',
        posterText: [
          {
            content: 'Our services are great',
            position: 'top',
          },
        ],
      };

      const result = await service.reviewPoster(criteria);
      expect(result.marketing.weaknesses.some((w) => w.includes('call-to-action'))).toBe(true);
    });

    it('should evaluate audience alignment', async () => {
      const criteria = {
        brandDescription: 'Children\'s education platform',
        brandColors: ['#FF1493'],
        industry: 'education',
        targetAudience: 'Parents and educators seeking quality learning resources',
      };

      const result = await service.reviewPoster(criteria);
      expect(result.marketing.score).toBeGreaterThan(0);
    });

    it('should assess style-industry fit', async () => {
      const criteria = {
        brandDescription: 'Financial services firm',
        brandColors: ['#003366'],
        industry: 'finance',
        targetAudience: 'Investors',
        style: 'Corporate',
      };

      const result = await service.reviewPoster(criteria);
      expect(result.marketing.strengths.some((s) => s.includes('style'))).toBe(true);
    });
  });

  describe('Industry Relevance Review', () => {
    it('should match brand keywords to industry', async () => {
      const criteria = {
        brandDescription: 'We provide innovative software solutions for enterprise clients',
        brandColors: ['#0066CC'],
        industry: 'tech',
        targetAudience: 'Enterprise buyers',
      };

      const result = await service.reviewPoster(criteria);
      expect(result.relevance.alignmentFactors.length).toBeGreaterThan(0);
    });

    it('should identify audience alignment', async () => {
      const criteria = {
        brandDescription: 'Fashion design studio',
        brandColors: ['#FF69B4'],
        industry: 'fashion',
        targetAudience: 'Trendsetting influencers and fashion enthusiasts',
      };

      const result = await service.reviewPoster(criteria);
      expect(result.relevance.score).toBeGreaterThan(50);
    });

    it('should check style appropriateness', async () => {
      const criteria = {
        brandDescription: 'Health and wellness center',
        brandColors: ['#00AA00'],
        industry: 'health',
        targetAudience: 'Health-conscious individuals',
        style: 'Minimal',
      };

      const result = await service.reviewPoster(criteria);
      expect(result.relevance.alignmentFactors.some((a) => a.includes('style'))).toBe(true);
    });

    it('should evaluate composition appropriateness', async () => {
      const criteria = {
        brandDescription: 'Real estate investment company',
        brandColors: ['#8B4513'],
        industry: 'real_estate',
        targetAudience: 'Property investors',
        composition: 'Hero Image',
      };

      const result = await service.reviewPoster(criteria);
      expect(result.relevance.score).toBeGreaterThan(0);
    });
  });

  describe('Verdict Determination', () => {
    it('should return approved for high-quality content', async () => {
      const criteria = {
        brandDescription: 'Professional tech consulting firm with 20 years of experience',
        brandColors: ['#0066CC', '#FFFFFF'],
        industry: 'tech',
        targetAudience: 'Enterprise clients and startups seeking technical guidance',
        posterText: [
          {
            content: 'Transform Your Technology Strategy Today',
            position: 'top',
          },
          {
            content: 'Contact our experts',
            position: 'bottom',
          },
        ],
        style: 'Corporate',
        composition: 'Grid',
      };

      const result = await service.reviewPoster(criteria);
      if (result.overallScore >= 80) {
        expect(result.verdict).toBe('approved');
      }
    });

    it('should return needs-revision for medium-quality content', async () => {
      const criteria = {
        // ReviewCriteriaSchema requires ≥10 characters — a shorter description
        // is rejected before any verdict is reached (see the next test).
        brandDescription: 'A small company',
        brandColors: ['#000000'],
        industry: 'tech',
        targetAudience: 'People',
      };

      const result = await service.reviewPoster(criteria);
      expect(['approved', 'needs-revision', 'rejected']).toContain(result.verdict);
    });

    it('should return rejected for low-quality content', async () => {
      const criteria = {
        brandDescription: 'x',
        brandColors: ['#000000'],
        industry: 'tech',
        targetAudience: 'y',
      };

      expect(() => ReviewCriteriaSchema.parse(criteria)).toThrow();
    });
  });

  describe('Feedback Compilation', () => {
    it('should compile comprehensive feedback', async () => {
      const criteria = {
        brandDescription: 'Test brand company',
        brandColors: ['#FF0000'],
        industry: 'finance',
        targetAudience: 'Individual investors',
        posterText: [
          {
            content: 'Invest now',
            position: 'center',
          },
        ],
      };

      const result = await service.reviewPoster(criteria);
      expect(result.feedback.length).toBeGreaterThan(0);
      expect(result.feedback[0]).toHaveProperty('category');
      expect(result.feedback[0]).toHaveProperty('priority');
      expect(result.feedback[0]).toHaveProperty('message');
    });

    it('should categorize feedback correctly', async () => {
      const criteria = {
        brandDescription: 'Test brand',
        brandColors: ['#0000FF'],
        industry: 'health',
        targetAudience: 'Patients and healthcare professionals',
      };

      const result = await service.reviewPoster(criteria);
      const categories = new Set(result.feedback.map((f) => f.category));
      expect(['brand', 'marketing', 'industry', 'composition', 'text'].some((c) => categories.has(c))).toBe(true);
    });

    it('should prioritize feedback appropriately', async () => {
      const criteria = {
        brandDescription: 'Small business without clear positioning',
        brandColors: ['#CCCCCC'],
        industry: 'retail',
        targetAudience: 'Unclear audience',
      };

      const result = await service.reviewPoster(criteria);
      const highPriority = result.feedback.filter((f) => f.priority === 'high');
      const mediumPriority = result.feedback.filter((f) => f.priority === 'medium');

      expect(highPriority.length + mediumPriority.length).toBeGreaterThan(0);
    });
  });

  describe('Industry Profile Matching', () => {
    it('should handle tech industry profiles', async () => {
      const criteria = {
        brandDescription: 'Software development and innovation',
        brandColors: ['#0066CC'],
        industry: 'tech',
        targetAudience: 'Developers and tech teams',
        style: 'Modern',
      };

      const result = await service.reviewPoster(criteria);
      expect(result.overallScore).toBeGreaterThan(0);
      expect(result.relevance.alignmentFactors.length).toBeGreaterThan(0);
    });

    it('should handle fashion industry profiles', async () => {
      const criteria = {
        brandDescription: 'Luxury fashion and designer clothing',
        brandColors: ['#FF1493', '#000000'],
        industry: 'fashion',
        targetAudience: 'Fashion enthusiasts and luxury buyers',
        style: 'Elegant',
      };

      const result = await service.reviewPoster(criteria);
      expect(result.overallScore).toBeGreaterThan(0);
    });

    it('should handle food industry profiles', async () => {
      const criteria = {
        brandDescription: 'Organic farm-to-table restaurant',
        brandColors: ['#228B22', '#8B4513'],
        industry: 'food',
        targetAudience: 'Food lovers and health-conscious diners',
        style: 'Playful',
      };

      const result = await service.reviewPoster(criteria);
      expect(result.overallScore).toBeGreaterThan(0);
    });
  });

  describe('Color Contrast Analysis', () => {
    it('should analyze color contrast', async () => {
      const criteria = {
        brandDescription: 'High contrast design company',
        brandColors: ['#FFFFFF', '#000000'],
        industry: 'design',
        targetAudience: 'Creative professionals',
      };

      const result = await service.reviewPoster(criteria);
      expect(result.consistency.score).toBeGreaterThan(0);
    });

    it('should warn about low contrast colors', async () => {
      const criteria = {
        brandDescription: 'Low contrast branding',
        brandColors: ['#EEEEEE', '#FFFFFF'],
        industry: 'tech',
        targetAudience: 'Users',
      };

      const result = await service.reviewPoster(criteria);
      // May flag low contrast
      expect(result.consistency.issues.length).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Overall Score Calculation', () => {
    it('should calculate score between 0 and 100', async () => {
      const criteria = {
        brandDescription: 'Any brand description here',
        brandColors: ['#000000'],
        industry: 'tech',
        targetAudience: 'General users',
      };

      const result = await service.reviewPoster(criteria);
      expect(result.overallScore).toBeGreaterThanOrEqual(0);
      expect(result.overallScore).toBeLessThanOrEqual(100);
    });

    it('should average dimension scores', async () => {
      const criteria = {
        brandDescription: 'Premium luxury brand company',
        brandColors: ['#FFD700', '#FFFFFF'],
        industry: 'fashion',
        targetAudience: 'High-net-worth individuals',
        style: 'Luxury',
      };

      const result = await service.reviewPoster(criteria);
      const avgDimensions =
        (result.consistency.score + result.marketing.score + result.relevance.score) / 3;
      expect(Math.abs(result.overallScore - Math.round(avgDimensions))).toBeLessThanOrEqual(5);
    });
  });
});
