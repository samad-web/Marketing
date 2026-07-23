import React, { useState } from 'react';
import { api } from '../../lib/api';

interface LogoUploaderProps {
  clientId: string;
  onUpdate: () => void;
}

export default function LogoUploader({ clientId, onUpdate }: LogoUploaderProps) {
  const [uploading, setUploading] = useState(false);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('name', file.name);
      formData.append('type', 'logo');

      await api.post(`/clients/${clientId}/brand-kit/assets`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      onUpdate();
    } catch (error) {
      console.error('Failed to upload logo', error);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="card bg-base-100 shadow">
      <div className="card-body">
        <h3 className="card-title">Upload Logo</h3>
        <input
          type="file"
          className="file-input file-input-bordered w-full"
          accept="image/*"
          onChange={handleFileUpload}
          disabled={uploading}
        />
        {uploading && <progress className="progress w-full mt-2" />}
      </div>
    </div>
  );
}
