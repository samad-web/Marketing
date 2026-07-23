import React, { useState } from 'react';
import { api } from '../../lib/api';
import type { ScheduledContent } from '../../types/calendar';

interface CalendarDayProps {
  content: ScheduledContent;
  onUpdate: () => void;
}

export default function CalendarDay({ content, onUpdate }: CalendarDayProps) {
  const [showDetails, setShowDetails] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const statusColors = {
    draft: 'badge-warning',
    scheduled: 'badge-info',
    published: 'badge-success',
    failed: 'badge-error',
  };

  const typeIcons = {
    poster: '📸',
    story: '📖',
    reel: '🎬',
    carousel: '📚',
  };

  async function handleDelete() {
    setDeleting(true);
    try {
      await api.delete(`/clients/${content.clientId}/calendar/scheduled/${content.id}`);
      onUpdate();
    } catch (error) {
      console.error('Failed to delete content', error);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <div
        className="badge badge-sm cursor-pointer hover:opacity-75"
        onClick={() => setShowDetails(true)}
      >
        {typeIcons[content.contentType as keyof typeof typeIcons]}
      </div>

      {showDetails && (
        <div className="modal modal-open modal-middle">
          <div className="modal-box">
            <h3 className="font-bold text-lg">{content.title}</h3>

            <div className="py-4 space-y-3">
              {content.description && (
                <p className="text-sm text-gray-600">{content.description}</p>
              )}

              <div>
                <span className="text-sm font-semibold">Status:</span>
                <span className={`badge ml-2 ${statusColors[content.status as keyof typeof statusColors]}`}>
                  {content.status}
                </span>
              </div>

              <div>
                <span className="text-sm font-semibold">Type:</span>
                <span className="badge badge-outline ml-2">{content.contentType}</span>
              </div>

              <div>
                <span className="text-sm font-semibold">Scheduled:</span>
                <span className="text-sm ml-2">
                  {new Date(content.scheduledDate).toLocaleDateString()}
                  {content.scheduledTime && ` at ${content.scheduledTime}`}
                </span>
              </div>

              <div>
                <span className="text-sm font-semibold">Platforms:</span>
                <div className="flex flex-wrap gap-1 mt-1">
                  {content.platforms.map(p => (
                    <span key={p} className="badge badge-sm">
                      {p}
                    </span>
                  ))}
                </div>
              </div>

              {content.tags && content.tags.length > 0 && (
                <div>
                  <span className="text-sm font-semibold">Tags:</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {content.tags.map(t => (
                      <span key={t} className="badge badge-sm badge-outline">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="modal-action">
              <button
                className="btn btn-sm"
                onClick={() => setShowDetails(false)}
                disabled={deleting}
              >
                Close
              </button>
              <button
                className="btn btn-sm btn-error"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
          <div className="modal-backdrop" onClick={() => setShowDetails(false)} />
        </div>
      )}
    </>
  );
}
