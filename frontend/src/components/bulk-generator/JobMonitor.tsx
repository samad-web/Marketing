import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import type { BulkGenerationJob, GenerationStats } from '../../types/generator';
import JobProgressCard from './JobProgressCard';

export default function JobMonitor() {
  const { clientId } = useParams<{ clientId: string }>();
  const [jobs, setJobs] = useState<BulkGenerationJob[]>([]);
  const [stats, setStats] = useState<GenerationStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'processing' | 'completed' | 'failed'>('all');
  const [refreshInterval, setRefreshInterval] = useState<NodeJS.Timeout | null>(null);

  useEffect(() => {
    fetchJobs();
    const interval = setInterval(fetchJobs, 3000);
    setRefreshInterval(interval);
    return () => clearInterval(interval);
  }, [clientId]);

  async function fetchJobs() {
    try {
      const [jobsRes, statsRes] = await Promise.all([
        api.get(`/clients/${clientId}/bulk-generate`),
        api.get(`/clients/${clientId}/bulk-generate/stats/analytics`),
      ]);
      setJobs(jobsRes.data);
      setStats(statsRes.data);
    } catch (error) {
      console.error('Failed to fetch jobs', error);
    } finally {
      setLoading(false);
    }
  }

  const filteredJobs = filter === 'all'
    ? jobs
    : jobs.filter(j => {
        if (filter === 'pending' || filter === 'processing' || filter === 'completed' || filter === 'failed') {
          return j.status === filter;
        }
        return true;
      });

  if (loading) {
    return <div className="text-center py-12">Loading jobs...</div>;
  }

  return (
    <div className="job-monitor">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Bulk Generation Monitor</h1>
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
          <div className="stat bg-base-100 shadow">
            <div className="stat-title">Total Jobs</div>
            <div className="stat-value text-primary text-2xl">{stats.total}</div>
          </div>
          <div className="stat bg-base-100 shadow">
            <div className="stat-title">Pending</div>
            <div className="stat-value text-warning text-2xl">{stats.pending}</div>
          </div>
          <div className="stat bg-base-100 shadow">
            <div className="stat-title">Completed</div>
            <div className="stat-value text-success text-2xl">{stats.completed}</div>
          </div>
          <div className="stat bg-base-100 shadow">
            <div className="stat-title">Failed</div>
            <div className="stat-value text-error text-2xl">{stats.failed}</div>
          </div>
          <div className="stat bg-base-100 shadow">
            <div className="stat-title">Success Rate</div>
            <div className="stat-value text-info text-2xl">{stats.successRate}%</div>
          </div>
        </div>
      )}

      <div className="tabs tabs-bordered mb-6">
        {(['all', 'pending', 'processing', 'completed', 'failed'] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`tab ${filter === f ? 'tab-active' : ''}`}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {filteredJobs.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          No {filter} jobs found
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredJobs.map(job => (
            <JobProgressCard
              key={job.id}
              job={job}
              onUpdate={fetchJobs}
            />
          ))}
        </div>
      )}
    </div>
  );
}
