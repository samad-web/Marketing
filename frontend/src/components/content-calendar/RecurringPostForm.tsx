import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import type { RecurringPost, Frequency } from '../../types/calendar';

export default function RecurringPostForm() {
  const { clientId } = useParams<{ clientId: string }>();
  const [posts, setPosts] = useState<RecurringPost[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    frequency: 'weekly' as Frequency,
    dayOfWeek: 0,
    platforms: ['instagram'],
    tags: '',
    startDate: new Date().toISOString().split('T')[0],
  });

  useEffect(() => {
    fetchRecurringPosts();
  }, [clientId]);

  async function fetchRecurringPosts() {
    try {
      const res = await api.get(`/clients/${clientId}/calendar/recurring`);
      setPosts(res.data);
    } catch (error) {
      console.error('Failed to fetch recurring posts', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post(`/clients/${clientId}/calendar/recurring`, {
        ...formData,
        tags: formData.tags.split(',').map(t => t.trim()).filter(Boolean),
        startDate: new Date(formData.startDate).toISOString(),
      });
      setFormData({
        title: '',
        description: '',
        frequency: 'weekly',
        dayOfWeek: 0,
        platforms: ['instagram'],
        tags: '',
        startDate: new Date().toISOString().split('T')[0],
      });
      setShowForm(false);
      fetchRecurringPosts();
    } catch (error) {
      console.error('Failed to create recurring post', error);
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(postId: string, active: boolean) {
    try {
      await api.patch(`/clients/${clientId}/calendar/recurring/${postId}`, {
        isActive: !active,
      });
      fetchRecurringPosts();
    } catch (error) {
      console.error('Failed to toggle recurring post', error);
    }
  }

  if (loading) {
    return <div className="text-center py-8">Loading recurring posts...</div>;
  }

  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Recurring Posts</h2>
        <button
          className="btn btn-primary"
          onClick={() => setShowForm(!showForm)}
        >
          {showForm ? '✕ Cancel' : '+ Add Recurring Post'}
        </button>
      </div>

      {showForm && (
        <div className="card bg-base-100 shadow-lg">
          <div className="card-body">
            <h3 className="card-title">Create Recurring Post</h3>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="label text-sm">Title</label>
                <input
                  type="text"
                  className="input input-bordered w-full"
                  placeholder="e.g., Weekly Monday Motivation"
                  value={formData.title}
                  onChange={e => setFormData({ ...formData, title: e.target.value })}
                  required
                />
              </div>

              <div>
                <label className="label text-sm">Description</label>
                <textarea
                  className="textarea textarea-bordered w-full"
                  placeholder="Description for this recurring series"
                  value={formData.description}
                  onChange={e => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                />
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="label text-sm">Frequency</label>
                  <select
                    className="select select-bordered w-full"
                    value={formData.frequency}
                    onChange={e => setFormData({ ...formData, frequency: e.target.value as Frequency })}
                  >
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>

                {formData.frequency === 'weekly' && (
                  <div>
                    <label className="label text-sm">Day of Week</label>
                    <select
                      className="select select-bordered w-full"
                      value={formData.dayOfWeek}
                      onChange={e => setFormData({ ...formData, dayOfWeek: parseInt(e.target.value) })}
                    >
                      {dayNames.map((day, i) => (
                        <option key={i} value={i}>
                          {day}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="label text-sm">Platforms</label>
                <div className="space-y-2">
                  {['instagram', 'facebook', 'linkedin', 'twitter', 'tiktok'].map(p => (
                    <label key={p} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        className="checkbox checkbox-sm"
                        checked={formData.platforms.includes(p)}
                        onChange={e => {
                          if (e.target.checked) {
                            setFormData({ ...formData, platforms: [...formData.platforms, p] });
                          } else {
                            setFormData({
                              ...formData,
                              platforms: formData.platforms.filter(pl => pl !== p),
                            });
                          }
                        }}
                      />
                      <span className="capitalize">{p}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="label text-sm">Start Date</label>
                <input
                  type="date"
                  className="input input-bordered w-full"
                  value={formData.startDate}
                  onChange={e => setFormData({ ...formData, startDate: e.target.value })}
                  required
                />
              </div>

              <div>
                <label className="label text-sm">Tags (comma-separated)</label>
                <input
                  type="text"
                  className="input input-bordered w-full"
                  placeholder="e.g., motivational, series"
                  value={formData.tags}
                  onChange={e => setFormData({ ...formData, tags: e.target.value })}
                />
              </div>

              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setShowForm(false)}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={saving || !formData.title}
                >
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="grid gap-4">
        {posts.length === 0 ? (
          <p className="text-center text-gray-500 py-8">No recurring posts yet</p>
        ) : (
          posts.map(post => (
            <div key={post.id} className="card bg-base-100 shadow-sm">
              <div className="card-body">
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <h4 className="card-title">{post.title}</h4>
                    {post.description && <p className="text-sm text-gray-600">{post.description}</p>}
                  </div>
                  <label className="label cursor-pointer">
                    <input
                      type="checkbox"
                      className="toggle"
                      checked={post.isActive}
                      onChange={() => handleToggle(post.id, post.isActive)}
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-2 mt-2">
                  <span className="badge badge-sm">
                    {post.frequency.charAt(0).toUpperCase() + post.frequency.slice(1)}
                  </span>
                  {post.dayOfWeek !== undefined && (
                    <span className="badge badge-sm badge-outline">{dayNames[post.dayOfWeek]}</span>
                  )}
                  {post.platforms.map(p => (
                    <span key={p} className="badge badge-sm badge-outline">
                      {p}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
