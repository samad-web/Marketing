import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import type { JobType } from '../../types/generator';

export default function JobCreationForm() {
  const { clientId } = useParams<{ clientId: string }>();
  const [showForm, setShowForm] = useState(false);
  const [creating, setCreating] = useState(false);

  const [formData, setFormData] = useState({
    type: 'weekly' as JobType,
    title: '',
    description: '',
    startDate: new Date().toISOString().split('T')[0],
    endDate: '',
    parameters: {} as Record<string, any>,
  });

  const [paramFields, setParamFields] = useState<Array<{ key: string; value: string }>>([
    { key: '', value: '' },
  ]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const parameters = paramFields.reduce((acc, field) => {
      if (field.key.trim()) {
        acc[field.key] = field.value || '';
      }
      return acc;
    }, {} as Record<string, any>);

    if (!formData.title) {
      alert('Title is required');
      return;
    }

    setCreating(true);
    try {
      await api.post(`/clients/${clientId}/bulk-generate`, {
        type: formData.type,
        title: formData.title,
        description: formData.description,
        startDate: formData.startDate ? new Date(formData.startDate).toISOString() : undefined,
        endDate: formData.endDate ? new Date(formData.endDate).toISOString() : undefined,
        parameters,
      });

      setFormData({
        type: 'weekly',
        title: '',
        description: '',
        startDate: new Date().toISOString().split('T')[0],
        endDate: '',
        parameters: {},
      });
      setParamFields([{ key: '', value: '' }]);
      setShowForm(false);
      alert('Job created successfully!');
    } catch (error) {
      console.error('Failed to create job', error);
      alert('Failed to create job');
    } finally {
      setCreating(false);
    }
  }

  const typeDescriptions = {
    weekly: 'Generate content weekly - ideal for recurring campaigns',
    monthly: 'Generate content monthly - for monthly themes or products',
    festival: 'Generate content for upcoming festivals and holidays',
    product: 'Generate variations for product launches',
    variations: 'Create A/B testing variations of existing content',
  };

  return (
    <div className="space-y-4 mb-6">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-bold">Create New Bulk Generation Job</h2>
        <button
          className="btn btn-primary"
          onClick={() => setShowForm(!showForm)}
        >
          {showForm ? '✕ Cancel' : '+ New Job'}
        </button>
      </div>

      {showForm && (
        <div className="card bg-base-100 shadow-lg">
          <div className="card-body">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="label text-sm font-semibold">Job Type</label>
                <select
                  className="select select-bordered w-full"
                  value={formData.type}
                  onChange={e => setFormData({ ...formData, type: e.target.value as JobType })}
                >
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                  <option value="festival">Festival</option>
                  <option value="product">Product</option>
                  <option value="variations">Variations</option>
                </select>
                <p className="text-xs text-gray-600 mt-1">
                  {typeDescriptions[formData.type as keyof typeof typeDescriptions]}
                </p>
              </div>

              <div>
                <label className="label text-sm font-semibold">Title</label>
                <input
                  type="text"
                  className="input input-bordered w-full"
                  placeholder="e.g., Summer Collection Campaign"
                  value={formData.title}
                  onChange={e => setFormData({ ...formData, title: e.target.value })}
                  required
                />
              </div>

              <div>
                <label className="label text-sm font-semibold">Description</label>
                <textarea
                  className="textarea textarea-bordered w-full"
                  placeholder="Describe this bulk generation job"
                  value={formData.description}
                  onChange={e => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                />
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="label text-sm font-semibold">Start Date</label>
                  <input
                    type="date"
                    className="input input-bordered w-full"
                    value={formData.startDate}
                    onChange={e => setFormData({ ...formData, startDate: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label text-sm font-semibold">End Date (Optional)</label>
                  <input
                    type="date"
                    className="input input-bordered w-full"
                    value={formData.endDate}
                    onChange={e => setFormData({ ...formData, endDate: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="label text-sm font-semibold">Parameters</label>
                <p className="text-xs text-gray-600 mb-2">Add custom parameters for this job</p>
                <div className="space-y-2">
                  {paramFields.map((field, i) => (
                    <div key={i} className="flex gap-2">
                      <input
                        type="text"
                        className="input input-bordered input-sm flex-1"
                        placeholder="Parameter name"
                        value={field.key}
                        onChange={e => {
                          const newFields = [...paramFields];
                          newFields[i].key = e.target.value;
                          setParamFields(newFields);
                        }}
                      />
                      <input
                        type="text"
                        className="input input-bordered input-sm flex-1"
                        placeholder="Value"
                        value={field.value}
                        onChange={e => {
                          const newFields = [...paramFields];
                          newFields[i].value = e.target.value;
                          setParamFields(newFields);
                        }}
                      />
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => setParamFields(paramFields.filter((_, idx) => idx !== i))}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => setParamFields([...paramFields, { key: '', value: '' }])}
                  >
                    + Add Parameter
                  </button>
                </div>
              </div>

              <div className="flex gap-2 justify-end pt-4">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setShowForm(false)}
                  disabled={creating}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={creating || !formData.title}
                >
                  {creating ? 'Creating...' : 'Create Job'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
