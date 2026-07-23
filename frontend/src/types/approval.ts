export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'published';

export interface Approval {
  id: string;
  clientId: string;
  posterId: string;
  poster?: {
    id: string;
    fileName: string;
    thumbnailUrl?: string;
    format?: any;
    set?: any;
  };
  status: ApprovalStatus;
  approverId?: string;
  approver?: {
    id: string;
    name: string;
    email: string;
  };
  requiredApprovers: number;
  approvalCount: number;
  approvedAt?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  comments?: ApprovalComment[];
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalComment {
  id: string;
  approvalId: string;
  userId: string;
  user?: {
    id: string;
    name: string;
    email: string;
  };
  comment: string;
  type: 'feedback' | 'suggestion' | 'issue';
  createdAt: string;
  updatedAt: string;
}
