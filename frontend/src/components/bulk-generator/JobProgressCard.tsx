import React, { useState } from 'react';
import { api } from '../../lib/api';
import type { BulkGenerationJob } from '../../types/generator';

interface JobProgressCardProps {
  job: BulkGenerationJob;
  onUpdate: () => void;
}

export default function JobProgressCard({ job, onUpdate }: JobProgressCardProps) {
  const [showDetails, setShowDetails] = useState(false);
  const [canceling, setCanceling] = useState(false);

  const statusColors = {
    pending: 'badge-warning',
    processing: 'badge-info',
    completed: 'badge-success',
    failed: 'badge-error',
  };

  const typeLabels = {
    weekly: '📅 Weekly',
    monthly: '📊 Monthly',
    festival: '🎉 Festival',
    product: '📦 Product',
    variations: '🔄 Variations',
  };

  async function handleCancel() {
    if (!confirm('Cancel this job?')) return;
    setCanceling(true);
    try {
      await api.post(`/clients/${job.clientId}/bulk-generate/${job.id}/fail`, {
        error: 'Cancelled by user',
      });
      onUpdate();
    } catch (error) {
      console.error('Failed to cancel job', error);
    } finally {
      setCanceling(false);
    }
  }

  const completionPercentage = job.totalItems > 0 ? (job.completedItems / job.totalItems) * 100 : 0;
  const elapsedTime = new Date(job.updatedAt).getTime() - new Date(job.createdAt).getTime();
  const elapsedSeconds = Math.round(elapsedTime / 1000);

  return (
    <div className="card bg-base-100 shadow-md hover:shadow-lg transition">
      <div className="card-body">
        <div className="flex justify-between items-start mb-4">
          <div className="flex-1">
            <h3 className="card-title text-lg">{job.title}</h3>
            <div className="flex gap-2 mt-2">
              <span className={`badge ${statusColors[job.status as keyof typeof statusColors]}`}>
                {job.status.charAt(0).toUpperCase() + job.status.slice(1)}
              </span>
              <span className="badge badge-outline">
                {typeLabels[job.type as keyof typeof typeLabels]}
              </span>
            </div>
          </div>
          <div className="text-right text-sm text-gray-600">
            <div>{elapsedSeconds}s</div>
            <div>{new Date(job.createdAt).toLocaleDateString()}</div>
          </div>
        </div>

        {job.description && (
          <p className="text-sm text-gray-600 mb-4">{job.description}</p>
        )}

        <div className="space-y-2 mb-4">
          <div className="flex justify-between text-sm">
            <span>Progress</span>
            <span className="font-semibold">
              {job.completedItems} / {job.totalItems}
            </span>
          </div>
          <progress
            className="progress progress-success w-full"
            value={completionPercentage}
            max="100"
          />
          <div className="text-sm text-gray-600">{Math.round(completionPercentage)}% complete</div>
        </div>

        {job.status === 'failed' && job.errorMessage && (
          <div className="alert alert-error mb-4">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="stroke-current shrink-0 h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M10 14l-2-2m0 0l-2-2m2 2l2-2m-2 2l-2 2m6-6l2 2m0 0l2 2m-2-2l-2-2m2 2l2 2M9 11a4 4 0 118 0 4 4 0 01-8 0z"
              />
            </svg>
            <span>{job.errorMessage}</span>
          </div>
        )}

        <div className="card-actions justify-between">
          <button
            className="btn btn-sm btn-ghost"
            onClick={() => setShowDetails(!showDetails)}
          >
            {showDetails ? 'Hide Details' : 'Show Details'}
          </button>

          {job.status === 'processing' || job.status === 'pending' ? (
            <button
              className="btn btn-sm btn-outline btn-error"
              onClick={handleCancel}
              disabled={canceling}
            >
              {canceling ? 'Canceling...' : 'Cancel'}
            </button>
          ) : null}
        </div>

        {showDetails && (
          <div className="divider my-2" />
        )}

        {showDetails && (
          <div className="space-y-2 text-sm bg-base-200 p-3 rounded">
            <div><span className="font-semibold">Job ID:</span> {job.id}</div>
            <div><span className="font-semibold">Type:</span> {job.type}</div>
            <div><span className="font-semibold">Status:</span> {job.status}</div>
            <div><span className="font-semibold">Created:</span> {new Date(job.createdAt).toLocaleString()}</div>
            {job.completedAt && (
              <div><span className="font-semibold">Completed:</span> {new Date(job.completedAt).toLocaleString()}</div>
            )}
            {job.parameters && (
              <div>
                <span className="font-semibold">Parameters:</span>
                <pre className="text-xs overflow-auto">{JSON.stringify(job.parameters, null, 2)}</pre>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
