/** Website-only route helpers for the app features (App.tsx). */
import React from 'react';
import { Navigate, generatePath, useParams } from 'react-router-dom';
import { usePlayAuth } from '../context/PlayAuthContext';
import { ScreenLoader } from '../shared/ui/basics';

/** My home is for signed-in players (a guest counts); everyone else gets the website's home page. */
export function SignedInOnly({ children }: { children: React.ReactNode }) {
  const { user, loading } = usePlayAuth();
  if (loading) return <ScreenLoader />;
  if (!user) return <Navigate to="/" replace />;
  return <>{children}</>;
}

/** <Navigate> that fills in :params, e.g. /playzone/:game -> /play-zone/:game. */
export function RedirectWithParams({ to }: { to: string }) {
  const params = useParams();
  return <Navigate to={generatePath(to, params)} replace />;
}
