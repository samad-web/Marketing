import { useState } from 'react';
import { BrandProfileForm } from './BrandProfileForm';
import { BrandProfileCard } from './BrandProfileCard';

interface BrandProfileSectionProps {
  clientId: string;
}

export function BrandProfileSection({ clientId }: BrandProfileSectionProps) {
  const [showForm, setShowForm] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const handleSaved = () => {
    setShowForm(false);
    setRefreshTrigger(prev => prev + 1);
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--gap)', alignItems: 'start' }}>
      <div key={refreshTrigger}>
        <BrandProfileCard clientId={clientId} />
      </div>

      {showForm && (
        <div>
          <BrandProfileForm clientId={clientId} onSaved={handleSaved} />
        </div>
      )}

      {!showForm && (
        <button
          onClick={() => setShowForm(true)}
          className="btn btn-primary"
          style={{ width: '100%' }}
        >
          Edit Brand Profile
        </button>
      )}
    </div>
  );
}
