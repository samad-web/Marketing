import React, { useState } from 'react';
import { api } from '../../lib/api';

interface SchedulingModalProps {
  clientId: string;
  initialDate?: Date | null;
  onClose: () => void;
  onSuccess: () => void;
}

export default function SchedulingModal({
  clientId,
  initialDate,
  onClose,
  onSuccess,
}: SchedulingModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [platforms, setPlatforms] = useState<string[]>(['instagram']);
  const [contentType, setContentType] = useState<'poster' | 'story' | 'reel' | 'carousel'>('poster');
  const [scheduledDate, setScheduledDate] = useState(
    initialDate ? initialDate.toISOString().split('T')[0] : ''
  );
  const [scheduledTime, setScheduledTime] = useState('09:00');
  const [tags, setTags] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title || !scheduledDate) return;

    setSaving(true);
    try {
      await api.post(`/clients/${clientId}/calendar/schedule`, {
        title,
        description,
        scheduledDate: new Date(scheduledDate).toISOString(),
        scheduledTime,
        contentType,
        platforms,
        tags: tags.split(',').map(t => t.trim()).filter(Boolean),
        status: 'draft',
      });
      onSuccess();
    } catch (error) {
      console.error('Failed to schedule content', error);
    } finally {
      setSaving(false);
    }
  }

  const platformOptions = [
    { label: 'Instagram', value: 'instagram' },
    { label: 'Facebook', value: 'facebook' },
    { label: 'LinkedIn', value: 'linkedin' },
    { label: 'Twitter', value: 'twitter' },
    { label: 'TikTok', value: 'tiktok' },
  ];

  return (
    <div className="modal modal-open">
      <div className="modal-box w-11/12 max-w-2xl">
        <h3 className="font-bold text-lg">Schedule Content</h3>

        <form onSubmit={handleSubmit} className="space-y-4 mt-4">
          <div>
            <label className="label text-sm">Title</label>
            <input
              type="text"
              className="input input-bordered w-full"
              placeholder="Content title"
              value={title}
              onChange={e => setTitle(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="label text-sm">Description</label>
            <textarea
              className="textarea textarea-bordered w-full"
              placeholder="Content description"
              value={description}
              onChange={e => setDescription(e.target.value)}
              rows={3}
            />
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="label text-sm">Date</label>
              <input
                type="date"
                className="input input-bordered w-full"
                value={scheduledDate}
                onChange={e => setScheduledDate(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="label text-sm">Time</label>
              <input
                type="time"
                className="input input-bordered w-full"
                value={scheduledTime}
                onChange={e => setScheduledTime(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="label text-sm">Content Type</label>
            <select
              className="select select-bordered w-full"
              value={contentType}
              onChange={e => setContentType(e.target.value as any)}
            >
              <option value="poster">Poster</option>
              <option value="story">Story</option>
              <option value="reel">Reel</option>
              <option value="carousel">Carousel</option>
            </select>
          </div>

          <div>
            <label className="label text-sm">Platforms</label>
            <div className="space-y-2">
              {platformOptions.map(p => (
                <label key={p.value} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="checkbox checkbox-sm"
                    checked={platforms.includes(p.value)}
                    onChange={e => {
                      if (e.target.checked) {
                        setPlatforms([...platforms, p.value]);
                      } else {
                        setPlatforms(platforms.filter(pl => pl !== p.value));
                      }
                    }}
                  />
                  <span>{p.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="label text-sm">Tags (comma-separated)</label>
            <input
              type="text"
              className="input input-bordered w-full"
              placeholder="e.g., promo, product-launch, seasonal"
              value={tags}
              onChange={e => setTags(e.target.value)}
            />
          </div>

          <div className="modal-action">
            <button type="button" className="btn" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving || !title || !scheduledDate}>
              Schedule
            </button>
          </div>
        </form>
      </div>
      <div className="modal-backdrop" onClick={onClose} />
    </div>
  );
}
