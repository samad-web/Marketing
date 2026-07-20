/* Mock quality reports and checks for Phase 12 Brand Quality Checker */

export interface QualityIssue {
  id: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  title: string;
  description: string;
  affectedElements: string[];
  impact: string;
}

export interface QualitySuggestion {
  id: string;
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  estimatedTime: string;
}

export interface QualityCheck {
  id: string;
  dimension: 'logo' | 'contrast' | 'alignment' | 'readability' | 'cta' | 'accessibility';
  name: string;
  description: string;
  status: 'pass' | 'warning' | 'fail';
  score: number;
  issues: QualityIssue[];
  suggestions: QualitySuggestion[];
}

export interface ComplianceStatus {
  wcagAA: boolean;
  wcagAAA: boolean;
  brandCompliant: boolean;
  mobileOptimized: boolean;
}

export interface QualityReport {
  id: string;
  posterName: string;
  overallScore: number;
  timestamp: string;
  checks: QualityCheck[];
  compliance: ComplianceStatus;
  criticalIssues: number;
  highPriorityIssues: number;
}

export const MOCK_QUALITY_REPORTS: QualityReport[] = [
  {
    id: 'qr_001',
    posterName: 'Summer Vibes - Instagram Feed',
    overallScore: 82,
    timestamp: '2026-07-20T10:00:00Z',
    checks: [
      {
        id: 'qc_logo',
        dimension: 'logo',
        name: 'Logo Compliance',
        description: 'Brand logo visibility and positioning',
        status: 'pass',
        score: 100,
        issues: [],
        suggestions: []
      },
      {
        id: 'qc_contrast',
        dimension: 'contrast',
        name: 'Contrast Validation',
        description: 'Text contrast ratios (WCAG compliance)',
        status: 'pass',
        score: 95,
        issues: [],
        suggestions: []
      },
      {
        id: 'qc_alignment',
        dimension: 'alignment',
        name: 'Alignment & Spacing',
        description: 'Element positioning and consistency',
        status: 'warning',
        score: 78,
        issues: [
          {
            id: 'issue_001',
            severity: 'medium',
            title: 'Headline alignment inconsistent',
            description: 'Headline is slightly offset from the grid (±3px)',
            affectedElements: ['headline'],
            impact: 'Minor visual inconsistency that affects professional appearance'
          }
        ],
        suggestions: [
          {
            id: 'sug_001',
            title: 'Align headline to grid',
            description: 'Center headline using grid alignment',
            priority: 'medium',
            estimatedTime: '< 1 minute'
          }
        ]
      },
      {
        id: 'qc_readability',
        dimension: 'readability',
        name: 'Readability Analysis',
        description: 'Text size, line height, and legibility',
        status: 'pass',
        score: 88,
        issues: [],
        suggestions: []
      },
      {
        id: 'qc_cta',
        dimension: 'cta',
        name: 'CTA Effectiveness',
        description: 'Call-to-action visibility and impact',
        status: 'fail',
        score: 65,
        issues: [
          {
            id: 'issue_002',
            severity: 'high',
            title: 'CTA button size below minimum',
            description: 'Button height is 40px, recommended minimum is 44px (touch target)',
            affectedElements: ['cta-button'],
            impact: 'Poor mobile usability, reduces conversion on touchscreen devices'
          },
          {
            id: 'issue_003',
            severity: 'medium',
            title: 'CTA contrast could be improved',
            description: 'Button contrast is 4.7:1, WCAG AAA recommends 7:1',
            affectedElements: ['cta-button'],
            impact: 'Reduces accessibility for users with low vision'
          }
        ],
        suggestions: [
          {
            id: 'sug_002',
            title: 'Increase CTA button size to 44px',
            description: 'Resize button to meet touch target standards',
            priority: 'high',
            estimatedTime: '< 1 minute'
          },
          {
            id: 'sug_003',
            title: 'Darken button background color',
            description: 'Increase color contrast to 7:1 for AAA compliance',
            priority: 'medium',
            estimatedTime: '< 1 minute'
          }
        ]
      },
      {
        id: 'qc_accessibility',
        dimension: 'accessibility',
        name: 'Accessibility Audit',
        description: 'WCAG compliance and accessible design',
        status: 'pass',
        score: 92,
        issues: [],
        suggestions: []
      }
    ],
    compliance: {
      wcagAA: true,
      wcagAAA: false,
      brandCompliant: true,
      mobileOptimized: false
    },
    criticalIssues: 0,
    highPriorityIssues: 1
  },

  {
    id: 'qr_002',
    posterName: 'Product Launch - YouTube Thumbnail',
    overallScore: 91,
    timestamp: '2026-07-20T11:15:00Z',
    checks: [
      {
        id: 'qc_logo_2',
        dimension: 'logo',
        name: 'Logo Compliance',
        description: 'Brand logo visibility and positioning',
        status: 'pass',
        score: 100,
        issues: [],
        suggestions: []
      },
      {
        id: 'qc_contrast_2',
        dimension: 'contrast',
        name: 'Contrast Validation',
        description: 'Text contrast ratios (WCAG compliance)',
        status: 'pass',
        score: 98,
        issues: [],
        suggestions: []
      },
      {
        id: 'qc_alignment_2',
        dimension: 'alignment',
        name: 'Alignment & Spacing',
        description: 'Element positioning and consistency',
        status: 'pass',
        score: 92,
        issues: [],
        suggestions: []
      },
      {
        id: 'qc_readability_2',
        dimension: 'readability',
        name: 'Readability Analysis',
        description: 'Text size, line height, and legibility',
        status: 'pass',
        score: 90,
        issues: [],
        suggestions: []
      },
      {
        id: 'qc_cta_2',
        dimension: 'cta',
        name: 'CTA Effectiveness',
        description: 'Call-to-action visibility and impact',
        status: 'pass',
        score: 88,
        issues: [],
        suggestions: []
      },
      {
        id: 'qc_accessibility_2',
        dimension: 'accessibility',
        name: 'Accessibility Audit',
        description: 'WCAG compliance and accessible design',
        status: 'pass',
        score: 95,
        issues: [],
        suggestions: []
      }
    ],
    compliance: {
      wcagAA: true,
      wcagAAA: true,
      brandCompliant: true,
      mobileOptimized: true
    },
    criticalIssues: 0,
    highPriorityIssues: 0
  },

  {
    id: 'qr_003',
    posterName: 'Email Banner - Newsletter',
    overallScore: 74,
    timestamp: '2026-07-20T09:30:00Z',
    checks: [
      {
        id: 'qc_logo_3',
        dimension: 'logo',
        name: 'Logo Compliance',
        description: 'Brand logo visibility and positioning',
        status: 'fail',
        score: 45,
        issues: [
          {
            id: 'issue_004',
            severity: 'critical',
            title: 'Logo is missing',
            description: 'Brand logo is not present in the design',
            affectedElements: ['logo'],
            impact: 'Major brand compliance violation, reduces brand recognition'
          }
        ],
        suggestions: [
          {
            id: 'sug_004',
            title: 'Add logo to top-left corner',
            description: 'Place brand logo in top-left corner (standard position)',
            priority: 'high',
            estimatedTime: '2 minutes'
          }
        ]
      },
      {
        id: 'qc_contrast_3',
        dimension: 'contrast',
        name: 'Contrast Validation',
        description: 'Text contrast ratios (WCAG compliance)',
        status: 'warning',
        score: 76,
        issues: [
          {
            id: 'issue_005',
            severity: 'high',
            title: 'Body text contrast insufficient',
            description: 'Body text has 3.8:1 contrast, WCAG AA requires 4.5:1',
            affectedElements: ['body-text'],
            impact: 'Fails WCAG AA accessibility standard, difficult to read for some users'
          }
        ],
        suggestions: [
          {
            id: 'sug_005',
            title: 'Darken body text color',
            description: 'Change text color to achieve 4.5:1 contrast ratio',
            priority: 'high',
            estimatedTime: '< 1 minute'
          }
        ]
      },
      {
        id: 'qc_alignment_3',
        dimension: 'alignment',
        name: 'Alignment & Spacing',
        description: 'Element positioning and consistency',
        status: 'pass',
        score: 85,
        issues: [],
        suggestions: []
      },
      {
        id: 'qc_readability_3',
        dimension: 'readability',
        name: 'Readability Analysis',
        description: 'Text size, line height, and legibility',
        status: 'warning',
        score: 80,
        issues: [
          {
            id: 'issue_006',
            severity: 'medium',
            title: 'Line length exceeds recommended maximum',
            description: 'Email body text line length is 85 characters (recommended: < 70)',
            affectedElements: ['body-text'],
            impact: 'Reduces readability, users have to follow long lines across screen'
          }
        ],
        suggestions: [
          {
            id: 'sug_006',
            title: 'Reduce line width',
            description: 'Format text in narrower column (max 70 characters)',
            priority: 'medium',
            estimatedTime: '2 minutes'
          }
        ]
      },
      {
        id: 'qc_cta_3',
        dimension: 'cta',
        name: 'CTA Effectiveness',
        description: 'Call-to-action visibility and impact',
        status: 'pass',
        score: 86,
        issues: [],
        suggestions: []
      },
      {
        id: 'qc_accessibility_3',
        dimension: 'accessibility',
        name: 'Accessibility Audit',
        description: 'WCAG compliance and accessible design',
        status: 'fail',
        score: 62,
        issues: [
          {
            id: 'issue_007',
            severity: 'high',
            title: 'Missing alt text for decorative image',
            description: 'Image does not have alt text for screen readers',
            affectedElements: ['decorative-image'],
            impact: 'Inaccessible to blind users using screen readers'
          }
        ],
        suggestions: [
          {
            id: 'sug_007',
            title: 'Add descriptive alt text',
            description: 'Add alt text describing the image content',
            priority: 'high',
            estimatedTime: '1 minute'
          }
        ]
      }
    ],
    compliance: {
      wcagAA: false,
      wcagAAA: false,
      brandCompliant: false,
      mobileOptimized: true
    },
    criticalIssues: 1,
    highPriorityIssues: 3
  }
];

export function getQualityReport(id: string): QualityReport | undefined {
  return MOCK_QUALITY_REPORTS.find(r => r.id === id);
}

export function getLatestReport(): QualityReport {
  return MOCK_QUALITY_REPORTS.reduce((latest, current) => {
    return new Date(current.timestamp) > new Date(latest.timestamp) ? current : latest;
  });
}

export function getReportsByScore(minScore: number = 0): QualityReport[] {
  return MOCK_QUALITY_REPORTS.filter(r => r.overallScore >= minScore);
}

export function getSeverityColor(severity: string): string {
  const colors: Record<string, string> = {
    critical: '#E23B3B',
    high: '#E08A18',
    medium: '#6B2BF2',
    low: '#8B7355'
  };
  return colors[severity] || '#8B7355';
}

export function getSeverityIcon(severity: string): string {
  const icons: Record<string, string> = {
    critical: 'alert-circle',
    high: 'alert',
    medium: 'info',
    low: 'help-circle'
  };
  return icons[severity] || 'help-circle';
}

export function getTotalIssues(report: QualityReport): number {
  return report.checks.reduce((total, check) => total + check.issues.length, 0);
}

export function getScoreColor(score: number): string {
  if (score >= 90) return '#1F9D6B'; // Green
  if (score >= 80) return '#93CACA'; // Teal
  if (score >= 70) return '#E08A18'; // Orange
  if (score >= 60) return '#E6197C'; // Pink
  return '#E23B3B'; // Red
}

export function getScoreLabel(score: number): string {
  if (score >= 90) return 'Excellent';
  if (score >= 80) return 'Good';
  if (score >= 70) return 'Fair';
  if (score >= 60) return 'Poor';
  return 'Critical';
}
