import { Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useApp } from '../lib/appContext';
import { Loading } from './Async';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { ready, user } = useApp();
  if (!ready) {
    return <div className="app" style={{ gridTemplateColumns: '1fr', placeItems: 'center' }}><Loading /></div>;
  }
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}
