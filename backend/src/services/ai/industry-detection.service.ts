import { z } from 'zod';

const INDUSTRY_KEYWORDS: Record<string, { keywords: string[]; subIndustries: string[] }> = {
  Technology: {
    keywords: [
      'software', 'app', 'development', 'coding', 'tech', 'digital', 'it',
      'saas', 'platform', 'cloud', 'ai', 'ml', 'web', 'mobile'
    ],
    subIndustries: ['SaaS', 'AI/ML', 'Mobile App', 'Web Development', 'Cloud Services', 'Cybersecurity'],
  },
  Healthcare: {
    keywords: [
      'medical', 'health', 'clinic', 'hospital', 'doctor', 'therapy',
      'wellness', 'fitness', 'pharmaceutical', 'nurse', 'patient'
    ],
    subIndustries: ['Clinical', 'Wellness', 'Pharmaceutical', 'Mental Health', 'Fitness', 'Telehealth'],
  },
  Retail: {
    keywords: [
      'store', 'shop', 'retail', 'ecommerce', 'mall', 'boutique',
      'merchandise', 'clothing', 'fashion', 'apparel', 'inventory'
    ],
    subIndustries: ['Fashion', 'Electronics', 'Home & Garden', 'Sports', 'Beauty', 'Online Store'],
  },
  Finance: {
    keywords: [
      'bank', 'finance', 'investment', 'insurance', 'accounting', 'wealth',
      'trading', 'crypto', 'fintech', 'portfolio', 'loan'
    ],
    subIndustries: ['Banking', 'Investment', 'Insurance', 'Accounting', 'Fintech', 'Wealth Management'],
  },
  Education: {
    keywords: [
      'school', 'university', 'course', 'training', 'learning', 'education',
      'academy', 'tutoring', 'elearning', 'student', 'degree'
    ],
    subIndustries: ['K-12', 'Higher Education', 'Online Learning', 'Tutoring', 'Corporate Training', 'Certification'],
  },
  Restaurant: {
    keywords: [
      'restaurant', 'cafe', 'food', 'dining', 'kitchen', 'menu',
      'chef', 'cuisine', 'bar', 'bistro', 'catering', 'delivery'
    ],
    subIndustries: ['Fine Dining', 'Casual', 'Fast Casual', 'Cafe', 'Bar/Pub', 'Catering'],
  },
  Real_Estate: {
    keywords: [
      'property', 'real estate', 'house', 'apartment', 'rental', 'agent',
      'broker', 'development', 'construction', 'land', 'lease'
    ],
    subIndustries: ['Residential', 'Commercial', 'Property Management', 'Development', 'Brokerage', 'Construction'],
  },
  Manufacturing: {
    keywords: [
      'manufacturing', 'factory', 'production', 'industrial', 'equipment',
      'supply chain', 'automation', 'machinery', 'component', 'assembly'
    ],
    subIndustries: ['Heavy Industry', 'Light Manufacturing', 'Automotive', 'Electronics', 'Textiles', 'Chemicals'],
  },
  Construction: {
    keywords: [
      'construction', 'builder', 'contractor', 'building', 'renovation',
      'architecture', 'site', 'foundation', 'development', 'infrastructure'
    ],
    subIndustries: ['General Contractor', 'Residential', 'Commercial', 'Heavy Equipment', 'Renovation', 'Design'],
  },
  Fitness: {
    keywords: [
      'gym', 'fitness', 'workout', 'trainer', 'exercise', 'yoga',
      'sports', 'wellness', 'coaching', 'training', 'athletic'
    ],
    subIndustries: ['Gym', 'Personal Training', 'Yoga', 'CrossFit', 'Sports', 'Wellness Coaching'],
  },
  Logistics: {
    keywords: [
      'logistics', 'shipping', 'delivery', 'freight', 'transportation',
      'warehouse', 'distribution', 'supply', 'tracking', 'courier'
    ],
    subIndustries: ['Last-Mile Delivery', 'Freight', 'Warehouse', 'Supply Chain', 'International Shipping', 'Courier'],
  },
  Interior_Design: {
    keywords: [
      'interior design', 'design', 'home decor', 'furniture', 'renovation',
      'aesthetic', 'styling', 'architecture', 'space planning', 'decoration'
    ],
    subIndustries: ['Residential', 'Commercial', 'Furniture', 'Staging', 'Consultation', 'Styling'],
  },
  Jewelry: {
    keywords: [
      'jewelry', 'jeweler', 'gems', 'diamond', 'gold', 'silver',
      'accessories', 'engagement', 'luxury', 'precious', 'custom'
    ],
    subIndustries: ['Fine Jewelry', 'Fashion Jewelry', 'Custom', 'Luxury', 'Engagement', 'Watch'],
  },
};

const DetectionResultSchema = z.object({
  industry: z.string(),
  subIndustry: z.string().optional().nullable(),
  confidence: z.number().min(0).max(1),
});

export type DetectionResult = z.infer<typeof DetectionResultSchema>;

export class IndustryDetectionService {
  detectIndustry(businessData: {
    businessName?: string;
    description?: string;
    industry?: string;
  }): DetectionResult {
    // If industry is already specified, return it with high confidence
    if (businessData.industry) {
      return {
        industry: businessData.industry,
        confidence: 0.95,
      };
    }

    const text = [businessData.businessName, businessData.description]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    if (!text) {
      return {
        industry: 'General',
        confidence: 0.5,
      };
    }

    const scores: Record<string, number> = {};

    // Score each industry based on keyword matches
    Object.entries(INDUSTRY_KEYWORDS).forEach(([industry, { keywords }]) => {
      const matches = keywords.filter(kw => text.includes(kw)).length;
      scores[industry] = matches;
    });

    // Find the best match
    const bestMatch = Object.entries(scores).reduce((best, [industry, score]) => {
      return score > best.score ? { industry, score } : best;
    }, { industry: 'General', score: 0 });

    // Calculate confidence based on match strength
    const totalKeywords = Object.values(INDUSTRY_KEYWORDS).reduce((sum, obj) => sum + obj.keywords.length, 0);
    const confidence = bestMatch.score > 0 ? Math.min((bestMatch.score / 5) * 0.9 + 0.1, 0.95) : 0.5;

    return {
      industry: bestMatch.industry.replace('_', ' '),
      confidence: Math.round(confidence * 100) / 100,
    };
  }

  detectCampaignType(brandProfile: any, userPrompt?: string): string {
    const text = [
      brandProfile?.preferredTone,
      brandProfile?.personality,
      userPrompt,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    if (text.includes('sale') || text.includes('offer') || text.includes('promotion')) return 'Promotional';
    if (text.includes('brand') || text.includes('awareness')) return 'Brand Awareness';
    if (text.includes('lead') || text.includes('contact') || text.includes('engagement')) return 'Lead Generation';
    if (text.includes('product') || text.includes('feature') || text.includes('highlight')) return 'Product Launch';

    return 'General';
  }

  getIndustryPresets(industry: string): {
    styles: string[];
    compositions: string[];
    keywords: string[];
  } {
    const industryKey = Object.keys(INDUSTRY_KEYWORDS).find(
      key => key.replace('_', ' ').toLowerCase() === industry.toLowerCase()
    );

    if (!industryKey) {
      return {
        styles: ['Professional', 'Modern'],
        compositions: ['CenterFocus', 'LeftTextSpace'],
        keywords: [],
      };
    }

    const keywords = INDUSTRY_KEYWORDS[industryKey].keywords;

    // Map industries to recommended styles
    const styleMap: Record<string, string[]> = {
      Technology: ['Modern', 'Premium', 'Corporate'],
      Healthcare: ['Professional', 'Elegant', 'Corporate'],
      Retail: ['Modern', 'Playful', 'Premium'],
      Finance: ['Corporate', 'Elegant', 'Luxury'],
      Education: ['Professional', 'Corporate', 'Modern'],
      Restaurant: ['Playful', 'Editorial', 'Modern'],
      Real_Estate: ['Elegant', 'Premium', 'Corporate'],
      Manufacturing: ['Industrial', 'Corporate', 'Professional'],
      Construction: ['Industrial', 'Professional', 'Corporate'],
      Fitness: ['Modern', 'Playful', 'Corporate'],
      Logistics: ['Professional', 'Corporate', 'Modern'],
      Interior_Design: ['Elegant', 'Editorial', 'Modern'],
      Jewelry: ['Luxury', 'Elegant', 'Premium'],
    };

    // Map industries to recommended compositions
    const compositionMap: Record<string, string[]> = {
      Technology: ['CenterFocus', 'RightTextSpace', 'TopFocus'],
      Healthcare: ['CenterFocus', 'LeftTextSpace', 'TopFocus'],
      Retail: ['CenterFocus', 'RightTextSpace', 'BottomFocus'],
      Finance: ['LeftTextSpace', 'CenterFocus', 'TopFocus'],
      Education: ['TopFocus', 'CenterFocus', 'LeftTextSpace'],
      Restaurant: ['BottomFocus', 'CenterFocus', 'RightTextSpace'],
      Real_Estate: ['CenterFocus', 'RightTextSpace', 'TopFocus'],
      Manufacturing: ['CenterFocus', 'LeftTextSpace', 'TopFocus'],
      Construction: ['LeftTextSpace', 'CenterFocus', 'TopFocus'],
      Fitness: ['CenterFocus', 'BottomFocus', 'RightTextSpace'],
      Logistics: ['LeftTextSpace', 'CenterFocus', 'TopFocus'],
      Interior_Design: ['CenterFocus', 'RightTextSpace', 'TopFocus'],
      Jewelry: ['CenterFocus', 'RightTextSpace', 'Landscape'],
    };

    return {
      styles: styleMap[industryKey] || ['Professional', 'Modern'],
      compositions: compositionMap[industryKey] || ['CenterFocus', 'LeftTextSpace'],
      keywords: keywords.slice(0, 7),
    };
  }
}
