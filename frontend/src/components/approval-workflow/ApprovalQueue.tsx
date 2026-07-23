import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import type { Approval } from '../../types/approval';
import { api } from '../../lib/api';
import ApprovalCard from './ApprovalCard';

export default function ApprovalQueue() {
  const { clientId } = useParams<{ clientId: string }>();
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [loading, setLoading] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');

  useEffect(() => {
    fetchApprovals();
    const interval = setInterval(fetchApprovals, 5000);
    return () => clearInterval(interval);
  }, [clientId]);

  async function fetchApprovals() {
    try {
      const [queueRes, countRes] = await Promise.all([
        api.get(`/clients/${clientId}/approvals`),
        api.get(`/clients/${clientId}/approvals/stats/pending`),
      ]);
      setApprovals(queueRes.data);
      setPendingCount(countRes.data.pendingCount);
    } catch (error) {
      console.error('Failed to fetch approvals', error);
    } finally {
      setLoading(false);
    }
  }

  const filtered = filter === 'all' ? approvals : approvals.filter(a => {
    if (filter === 'pending') return a.status === 'pending';
    return a.status === filter;
  });

  if (loading) return <div className="text-center py-8">Loading...</div>;

  return (
    <div className="approval-queue">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Approval Queue</h1>
        <span className="badge badge-primary">{pendingCount} Pending</span>
      </div>

      <div className="tabs mb-6">
        {(['all', 'pending', 'approved', 'rejected'] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`tab tab-lg ${filter === f ? 'tab-active' : ''}`}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          No {filter} approvals found
        </div>
      ) : (
        <div className="grid gap-4">
          {filtered.map(approval => (
            <ApprovalCard
              key={approval.id}
              approval={approval}
              onUpdate={fetchApprovals}
            />
          ))}
        </div>
      )}
    </div>
  );
}
