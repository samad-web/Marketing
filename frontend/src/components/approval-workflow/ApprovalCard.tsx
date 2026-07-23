import React, { useState } from 'react';
import type { Approval } from '../../types/approval';
import { api } from '../../lib/api';
import { Icon } from '../Icon';
import { Spinner } from '../Spinner';
import { useApp } from '../../lib/appContext';
import CommentsPanel from './CommentsPanel';

interface ApprovalCardProps {
  approval: Approval;
  onUpdate: () => void;
}

export default function ApprovalCard({ approval, onUpdate }: ApprovalCardProps) {
  const { user } = useApp();
  const [loading, setLoading] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectModal, setShowRejectModal] = useState(false);

  async function handleApprove() {
    if (!user?.id) return;
    setLoading(true);
    try {
      await api.post(`/clients/${approval.clientId}/approvals/${approval.id}/approve`, {
        userId: user.id,
      });
      onUpdate();
    } catch (error) {
      console.error('Failed to approve', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleReject() {
    if (!rejectReason.trim() || !user?.id) return;
    setLoading(true);
    try {
      await api.post(`/clients/${approval.clientId}/approvals/${approval.id}/reject`, {
        userId: user.id,
        reason: rejectReason,
      });
      setShowRejectModal(false);
      onUpdate();
    } catch (error) {
      console.error('Failed to reject', error);
    } finally {
      setLoading(false);
    }
  }

  const statusColors = {
    pending: 'badge-warning',
    approved: 'badge-success',
    rejected: 'badge-error',
    published: 'badge-info',
  };

  return (
    <div className="card bg-base-100 shadow-md">
      <div className="card-body">
        <div className="flex justify-between items-start">
          <div className="flex-1">
            <h3 className="card-title text-lg">{approval.poster?.fileName || 'Untitled'}</h3>
            <span className={`badge ${statusColors[approval.status as keyof typeof statusColors]}`}>
              {approval.status}
            </span>
          </div>
          <div className="text-sm text-gray-500">
            {new Date(approval.createdAt).toLocaleDateString()}
          </div>
        </div>

        {approval.poster && (
          <div className="my-4">
            {approval.poster.thumbnailUrl && (
              <img
                src={approval.poster.thumbnailUrl}
                alt="Preview"
                className="max-w-xs rounded"
              />
            )}
          </div>
        )}

        {approval.status === 'pending' && (
          <div className="card-actions justify-end gap-2 mt-4">
            <button
              onClick={() => setShowComments(!showComments)}
              className="btn btn-sm btn-outline"
              disabled={loading}
            >
              <Icon name="message-circle" size={14} />Comments
            </button>
            <button
              onClick={() => setShowRejectModal(true)}
              className="btn btn-sm btn-error"
              disabled={loading}
            >
              <Icon name="x" size={14} />Reject
            </button>
            <button
              onClick={handleApprove}
              className="btn btn-sm btn-success"
              disabled={loading}
            >
              {loading ? <Spinner size={14} /> : <Icon name="check" size={14} />}
              {loading ? 'Approving...' : 'Approve'}
            </button>
          </div>
        )}

        {approval.status === 'approved' && (
          <div className="card-actions justify-end gap-2 mt-4">
            <button
              className="btn btn-sm btn-primary"
              disabled={loading}
            >
              <Icon name="send" size={14} />Publish Now
            </button>
          </div>
        )}

        {showComments && (
          <CommentsPanel approvalId={approval.id} clientId={approval.clientId} />
        )}

        {showRejectModal && (
          <div className="modal modal-open">
            <div className="modal-box">
              <h3 className="font-bold text-lg">Reject Content</h3>
              <textarea
                className="textarea textarea-bordered w-full mt-4"
                placeholder="Reason for rejection..."
                value={rejectReason}
                onChange={e => setRejectReason(e.target.value)}
              />
              <div className="modal-action">
                <button
                  className="btn"
                  onClick={() => setShowRejectModal(false)}
                  disabled={loading}
                >
                  Cancel
                </button>
                <button
                  className="btn btn-error"
                  onClick={handleReject}
                  disabled={loading || !rejectReason.trim()}
                >
                  Reject
                </button>
              </div>
            </div>
            <div className="modal-backdrop" onClick={() => setShowRejectModal(false)} />
          </div>
        )}
      </div>
    </div>
  );
}
