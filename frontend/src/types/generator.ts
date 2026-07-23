export type JobType = 'weekly' | 'monthly' | 'festival' | 'product' | 'variations';
export type JobStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface BulkGenerationJob {
  id: string;
  clientId: string;
  type: JobType;
  title: string;
  description?: string;
  status: JobStatus;
  progress: number;
  startDate?: string;
  endDate?: string;
  parameters: Record<string, any>;
  totalItems: number;
  completedItems: number;
  createdBy?: string;
  errorMessage?: string;
  createdAt: string;
  completedAt?: string;
  updatedAt: string;
}

export interface ContentVariation {
  id: string;
  clientId: string;
  originalPosterId: string;
  variantType: 'caption' | 'design' | 'copy' | 'hashtag';
  variantName: string;
  testName?: string;
  testGroup?: string;
  metrics?: {
    impressions?: number;
    engagement?: number;
    clicks?: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface GenerationStats {
  total: number;
  pending: number;
  completed: number;
  failed: number;
  successRate: number;
}
