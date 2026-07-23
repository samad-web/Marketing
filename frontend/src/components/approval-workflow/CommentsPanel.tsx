import React, { useEffect, useState } from 'react';
import { api } from '../../lib/api';

interface Comment {
  id: string;
  userId: string;
  user?: { name: string };
  comment: string;
  type: 'feedback' | 'suggestion' | 'issue';
  createdAt: string;
}

interface CommentsPanelProps {
  approvalId: string;
  clientId: string;
}

export default function CommentsPanel({ approvalId, clientId }: CommentsPanelProps) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [commentType, setCommentType] = useState<'feedback' | 'suggestion' | 'issue'>('feedback');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchComments();
  }, [approvalId]);

  async function fetchComments() {
    try {
      const res = await api.get(`/clients/${clientId}/approvals/${approvalId}`);
      setComments(res.data.comments || []);
    } catch (error) {
      console.error('Failed to fetch comments', error);
    }
  }

  async function handleAddComment() {
    if (!newComment.trim()) return;

    setLoading(true);
    try {
      await api.post(`/clients/${clientId}/approvals/${approvalId}/comments`, {
        userId: 'current-user-id',
        comment: newComment,
        type: commentType,
      });
      setNewComment('');
      fetchComments();
    } catch (error) {
      console.error('Failed to add comment', error);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-gray-50 p-4 rounded-lg mt-4">
      <h4 className="font-semibold mb-3">Comments & Feedback</h4>

      <div className="space-y-3 mb-4 max-h-64 overflow-y-auto">
        {comments.length === 0 ? (
          <p className="text-gray-500 text-sm">No comments yet</p>
        ) : (
          comments.map(c => (
            <div key={c.id} className="bg-white p-3 rounded border-l-2 border-blue-400">
              <div className="flex justify-between items-start mb-1">
                <span className="font-medium text-sm">{c.user?.name || 'Unknown'}</span>
                <span className={`badge badge-sm ${
                  c.type === 'feedback' ? 'badge-info' :
                  c.type === 'suggestion' ? 'badge-warning' :
                  'badge-error'
                }`}>
                  {c.type}
                </span>
              </div>
              <p className="text-sm text-gray-700">{c.comment}</p>
              <time className="text-xs text-gray-400">
                {new Date(c.createdAt).toLocaleString()}
              </time>
            </div>
          ))
        )}
      </div>

      <div className="space-y-2">
        <select
          className="select select-sm select-bordered w-full"
          value={commentType}
          onChange={e => setCommentType(e.target.value as any)}
        >
          <option value="feedback">Feedback</option>
          <option value="suggestion">Suggestion</option>
          <option value="issue">Issue</option>
        </select>

        <textarea
          className="textarea textarea-bordered w-full text-sm"
          placeholder="Add a comment..."
          value={newComment}
          onChange={e => setNewComment(e.target.value)}
          rows={3}
        />

        <button
          className="btn btn-sm btn-primary w-full"
          onClick={handleAddComment}
          disabled={loading || !newComment.trim()}
        >
          Post Comment
        </button>
      </div>
    </div>
  );
}
