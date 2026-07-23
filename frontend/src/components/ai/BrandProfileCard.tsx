import { useAsync, AsyncState } from '../../lib/useAsync';
import { useState } from 'react';

interface BrandProfileCardProps {
  clientId: string;
}

export function BrandProfileCard({ clientId }: BrandProfileCardProps) {
  const [isEditing, setIsEditing] = useState(false);

  const profileState = useAsync(async () => {
    const response = await fetch(`/api/clients/${clientId}/ai/brand-profile`);
    if (response.status === 404) return null;
    if (!response.ok) throw new Error('Failed to fetch brand profile');
    return response.json();
  }, [clientId], { key: `profile:${clientId}` });

  const { data: profile, loading } = profileState;

  const handleEdit = () => {
    setIsEditing(!isEditing);
  };

  if (loading) {
    return <div className="p-4 text-gray-500">Loading brand profile...</div>;
  }

  if (!profile) {
    return (
      <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <p className="text-blue-900">No brand profile set up yet.</p>
        <button
          onClick={() => setIsEditing(true)}
          className="mt-2 text-blue-600 hover:text-blue-700 font-medium"
        >
          Create Brand Profile
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-lg p-4 shadow">
        <div className="flex justify-between items-start mb-4">
          <h3 className="text-lg font-bold text-gray-900">{profile.businessName}</h3>
          <button
            onClick={handleEdit}
            className="text-blue-600 hover:text-blue-700 font-medium text-sm"
          >
            Edit
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-sm text-gray-600">Industry</p>
            <p className="font-medium text-gray-900">{profile.industry}</p>
          </div>

          {profile.subIndustry && (
            <div>
              <p className="text-sm text-gray-600">Sub-Industry</p>
              <p className="font-medium text-gray-900">{profile.subIndustry}</p>
            </div>
          )}

          {profile.personality && (
            <div>
              <p className="text-sm text-gray-600">Personality</p>
              <p className="font-medium text-gray-900">{profile.personality}</p>
            </div>
          )}

          {profile.preferredTone && (
            <div>
              <p className="text-sm text-gray-600">Preferred Tone</p>
              <p className="font-medium text-gray-900">{profile.preferredTone}</p>
            </div>
          )}
        </div>

        {profile.businessDescription && (
          <div className="mt-4">
            <p className="text-sm text-gray-600">Description</p>
            <p className="text-gray-900">{profile.businessDescription}</p>
          </div>
        )}
      </div>

      {isEditing && (
        <div className="border-t pt-4">
          <p className="text-sm text-gray-600 mb-2">Use the form below to update your brand profile.</p>
        </div>
      )}
    </div>
  );
}
