/**
 * Memory Explorer API Client
 * Interfaces with backend Memory APIs (Phase 7 integration)
 */
import { api } from './api';

export interface BrandMemory {
  id: string;
  clientId: string;
  memoryType: string;
  value: string;
  confidenceScore: number;
  isActive: boolean;
  isPinned: boolean;
  usageCount: number;
  source: 'learning_engine' | 'user_feedback' | 'manual';
  createdAt: Date;
  lastUsedAt?: Date;
  discoveredAt: Date;
  metadata?: Record<string, any>;
}

export interface MemoryApproval {
  id: string;
  clientId: string;
  memoryId: string;
  memoryType: string;
  memoryValue: string;
  source: 'learning_engine' | 'user_feedback' | 'manual';
  suggestedConfidence: number;
  discoveredAt: Date;
  state: 'pending' | 'approved' | 'rejected' | 'ignored';
  founderNotes?: string;
  approvedAt?: Date;
  approvedBy?: string;
}

export interface MemoryVersion {
  id: string;
  memoryId: string;
  version: number;
  value: string;
  confidenceScore: number;
  createdAt: Date;
  createdBy: string;
}

export interface MemorySnapshot {
  id: string;
  clientId: string;
  createdAt: Date;
  description: string;
  memoryCount: number;
  confidenceSnapshot: {
    average: number;
    min: number;
    max: number;
  };
  metadata?: Record<string, any>;
}

export interface MemoryStatistics {
  totalMemories: number;
  activeMemories: number;
  approvedMemories: number;
  pendingMemories: number;
  rejectedMemories: number;
  ignoredMemories: number;
  pinnedMemories: number;
  averageConfidence: number;
  lastLearningDate: Date | null;
  memoryDistribution: Record<string, number>;
  confidenceDistribution: {
    veryHigh: number;    // 0.9-1.0
    high: number;        // 0.7-0.9
    medium: number;      // 0.5-0.7
    low: number;         // 0.3-0.5
    veryLow: number;     // 0-0.3
  };
  topMemories: Array<{
    id: string;
    value: string;
    usageCount: number;
    confidenceScore: number;
  }>;
}

export interface MemoryGrowthTrend {
  date: Date;
  totalMemories: number;
  newMemories: number;
  approvedMemories: number;
  activeMemories: number;
}

export async function getMemories(
  clientId: string,
  options?: {
    type?: string;
    status?: 'approved' | 'pending' | 'rejected' | 'ignored';
    search?: string;
    sortBy?: 'confidence' | 'usage' | 'date' | 'status';
    sortOrder?: 'asc' | 'desc';
    limit?: number;
    offset?: number;
  }
): Promise<BrandMemory[]> {
  const params = new URLSearchParams();
  if (options?.type) params.append('type', options.type);
  if (options?.status) params.append('status', options.status);
  if (options?.search) params.append('search', options.search);
  if (options?.sortBy) params.append('sortBy', options.sortBy);
  if (options?.sortOrder) params.append('sortOrder', options.sortOrder);
  if (options?.limit) params.append('limit', options.limit.toString());
  if (options?.offset) params.append('offset', options.offset.toString());

  const response = await api.get(`/clients/${clientId}/memories?${params.toString()}`);
  return response.data.memories || [];
}

export async function getMemory(memoryId: string): Promise<BrandMemory> {
  const response = await api.get(`/memories/${memoryId}`);
  return response.data;
}

export async function getMemoryStatistics(clientId: string): Promise<MemoryStatistics> {
  const response = await api.get(`/clients/${clientId}/memories/statistics`);
  return response.data;
}

export async function getMemoryGrowthTrend(
  clientId: string,
  days?: number
): Promise<MemoryGrowthTrend[]> {
  const response = await api.get(`/clients/${clientId}/memories/trends?days=${days || 30}`);
  return response.data.trends || [];
}

export async function getPendingApprovals(clientId: string): Promise<MemoryApproval[]> {
  const response = await api.get(`/clients/${clientId}/approvals?state=pending`);
  return response.data.approvals || [];
}

export async function approveMemory(
  clientId: string,
  approvalId: string,
  founderNotes?: string
): Promise<MemoryApproval> {
  const response = await api.post(`/clients/${clientId}/approvals/${approvalId}/approve`, {
    founderNotes,
    founderEmail: 'founder@example.com', // TODO: Get from auth context
  });
  return response.data;
}

export async function rejectMemory(
  clientId: string,
  approvalId: string,
  reason?: string
): Promise<MemoryApproval> {
  const response = await api.post(`/clients/${clientId}/approvals/${approvalId}/reject`, {
    reason,
    founderEmail: 'founder@example.com',
  });
  return response.data;
}

export async function pinMemory(memoryId: string): Promise<BrandMemory> {
  const response = await api.patch(`/memories/${memoryId}`, { isPinned: true });
  return response.data;
}

export async function unpinMemory(memoryId: string): Promise<BrandMemory> {
  const response = await api.patch(`/memories/${memoryId}`, { isPinned: false });
  return response.data;
}

export async function editMemory(
  memoryId: string,
  value: string,
  confidenceScore?: number
): Promise<BrandMemory> {
  const response = await api.patch(`/memories/${memoryId}`, { value, confidenceScore });
  return response.data;
}

export async function deleteMemory(memoryId: string): Promise<void> {
  await api.delete(`/memories/${memoryId}`);
}

export async function getMemoryVersions(memoryId: string): Promise<MemoryVersion[]> {
  const response = await api.get(`/memories/${memoryId}/versions`);
  return response.data.versions || [];
}

export async function getSnapshots(clientId: string): Promise<MemorySnapshot[]> {
  const response = await api.get(`/clients/${clientId}/memory-snapshots`);
  return response.data.snapshots || [];
}

export async function createSnapshot(
  clientId: string,
  description: string
): Promise<MemorySnapshot> {
  const response = await api.post(`/clients/${clientId}/memory-snapshots`, { description });
  return response.data;
}

export async function restoreSnapshot(clientId: string, snapshotId: string): Promise<void> {
  await api.post(`/clients/${clientId}/memory-snapshots/${snapshotId}/restore`);
}

export async function deleteSnapshot(clientId: string, snapshotId: string): Promise<void> {
  await api.delete(`/clients/${clientId}/memory-snapshots/${snapshotId}`);
}

export async function compareSnapshots(
  snapshotId1: string,
  snapshotId2: string
): Promise<{
  added: BrandMemory[];
  removed: BrandMemory[];
  modified: Array<{ before: BrandMemory; after: BrandMemory }>;
}> {
  const response = await api.get(`/memory-snapshots/compare?snapshot1=${snapshotId1}&snapshot2=${snapshotId2}`);
  return response.data;
}

export const MEMORY_TYPES = {
  colours: 'Colours',
  typography: 'Typography',
  cta: 'CTA',
  prompt: 'Prompt',
  keywords: 'Keywords',
  layout: 'Layout',
  imageStyle: 'Image Style',
  tone: 'Tone',
  audience: 'Audience',
  industry: 'Industry',
};

export const MEMORY_STATUS_LABELS: Record<string, string> = {
  approved: 'Approved',
  pending: 'Pending Review',
  rejected: 'Rejected',
  ignored: 'Ignored',
};

export const MEMORY_SOURCE_LABELS: Record<string, string> = {
  learning_engine: 'AI Learned',
  user_feedback: 'User Feedback',
  manual: 'Manual',
};
