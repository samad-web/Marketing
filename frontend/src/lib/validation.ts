import { z } from 'zod';

// Approval Workflow Schemas
export const approvalCommentSchema = z.object({
  userId: z.string().min(1, 'User ID is required'),
  comment: z.string().min(1, 'Comment is required').max(1000, 'Comment is too long'),
  type: z.enum(['feedback', 'suggestion', 'issue']),
});

export const rejectApprovalSchema = z.object({
  userId: z.string().min(1, 'User ID is required'),
  reason: z.string().min(10, 'Reason must be at least 10 characters').max(500, 'Reason is too long'),
});

// Brand Kit Schemas
export const brandAssetSchema = z.object({
  type: z.enum(['logo', 'image', 'icon']),
  name: z.string().min(1, 'Name is required').max(100),
  fileId: z.string().min(1, 'File ID is required'),
  mimeType: z.string(),
  fileSizeBytes: z.number().positive(),
  isPrimary: z.boolean().optional(),
});

export const colorPaletteSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  primary: z.string().regex(/^#[0-9A-F]{6}$/i, 'Invalid hex color'),
  secondary: z.string().regex(/^#[0-9A-F]{6}$/i, 'Invalid hex color').optional(),
  accent: z.string().regex(/^#[0-9A-F]{6}$/i, 'Invalid hex color').optional(),
  neutral: z.string().regex(/^#[0-9A-F]{6}$/i, 'Invalid hex color').optional(),
  background: z.string().regex(/^#[0-9A-F]{6}$/i, 'Invalid hex color'),
  text: z.string().regex(/^#[0-9A-F]{6}$/i, 'Invalid hex color'),
});

export const fontConfigSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  headingFont: z.string().min(1, 'Heading font is required'),
  bodyFont: z.string().min(1, 'Body font is required'),
  accentFont: z.string().optional(),
  h1Size: z.number().int().positive().max(200),
  h2Size: z.number().int().positive().max(200),
  h3Size: z.number().int().positive().max(200),
  bodySize: z.number().int().positive().max(200),
  captionSize: z.number().int().positive().max(200),
  headingWeight: z.string(),
  bodyWeight: z.string(),
});

export const toneOfVoiceSchema = z.object({
  personality: z.enum(['professional', 'friendly', 'casual', 'formal', 'playful']),
  descriptors: z.array(z.string().min(1).max(50)).max(10),
  tone: z.array(z.string().min(1).max(50)).optional(),
  doList: z.array(z.string().min(1).max(100)).optional(),
  dontList: z.array(z.string().min(1).max(100)).optional(),
  examples: z.array(z.string().min(1).max(500)).optional(),
});

export const companyInfoSchema = z.object({
  companyName: z.string().min(1, 'Company name is required').max(200),
  bio: z.string().max(500).optional(),
  website: z.string().url('Invalid URL').optional().or(z.literal('')),
  instagram: z.string().max(100).optional(),
  linkedin: z.string().max(100).optional(),
  twitter: z.string().max(100).optional(),
  tiktok: z.string().max(100).optional(),
  youtube: z.string().max(100).optional(),
});

// Calendar Schemas
export const scheduledContentSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200),
  description: z.string().max(1000).optional(),
  scheduledDate: z.string().refine(val => !isNaN(Date.parse(val)), 'Invalid date'),
  scheduledTime: z.string().optional(),
  contentType: z.enum(['poster', 'story', 'reel', 'carousel']),
  platforms: z.array(z.string()).min(1, 'At least one platform is required'),
  tags: z.array(z.string().max(50)).optional(),
});

export const recurringPostSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200),
  description: z.string().max(1000).optional(),
  frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
  dayOfWeek: z.number().int().min(0).max(6).optional(),
  dayOfMonth: z.number().int().min(1).max(31).optional(),
  platforms: z.array(z.string()).min(1, 'At least one platform is required'),
  tags: z.array(z.string().max(50)).optional(),
  startDate: z.string().refine(val => !isNaN(Date.parse(val)), 'Invalid date'),
  endDate: z.string().refine(val => !isNaN(Date.parse(val)), 'Invalid date').optional(),
});

export const holidayEventSchema = z.object({
  name: z.string().min(1, 'Name is required').max(200),
  date: z.string().refine(val => !isNaN(Date.parse(val)), 'Invalid date'),
  country: z.string().max(100).optional(),
  suggestedContentTypes: z.array(z.string()).optional(),
  suggestedCaptions: z.array(z.string()).optional(),
});

// Bulk Generation Schemas
export const bulkJobSchema = z.object({
  type: z.enum(['weekly', 'monthly', 'festival', 'product', 'variations']),
  title: z.string().min(1, 'Title is required').max(200),
  description: z.string().max(1000).optional(),
  startDate: z.string().refine(val => !isNaN(Date.parse(val)), 'Invalid date').optional(),
  endDate: z.string().refine(val => !isNaN(Date.parse(val)), 'Invalid date').optional(),
  parameters: z.record(z.string(), z.any()).default({}),
});

export const contentVariationSchema = z.object({
  originalPosterId: z.string().min(1, 'Original poster ID is required'),
  variantType: z.enum(['caption', 'design', 'copy', 'hashtag']),
  variantName: z.string().min(1, 'Variant name is required').max(200),
  testName: z.string().max(200).optional(),
  testGroup: z.string().max(100).optional(),
});

// Type exports
export type ApprovalComment = z.infer<typeof approvalCommentSchema>;
export type RejectApproval = z.infer<typeof rejectApprovalSchema>;
export type BrandAsset = z.infer<typeof brandAssetSchema>;
export type ColorPalette = z.infer<typeof colorPaletteSchema>;
export type FontConfig = z.infer<typeof fontConfigSchema>;
export type ToneOfVoice = z.infer<typeof toneOfVoiceSchema>;
export type CompanyInfo = z.infer<typeof companyInfoSchema>;
export type ScheduledContent = z.infer<typeof scheduledContentSchema>;
export type RecurringPost = z.infer<typeof recurringPostSchema>;
export type HolidayEvent = z.infer<typeof holidayEventSchema>;
export type BulkJob = z.infer<typeof bulkJobSchema>;
export type ContentVariation = z.infer<typeof contentVariationSchema>;
