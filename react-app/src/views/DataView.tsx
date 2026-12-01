import { Experience } from '../data-experience/Experience';
import { Navigate, useLocation } from 'react-router-dom';
export function DataView() {
  const { hash } = useLocation();
  if (hash === '#ligakampen') return <Navigate to="/ligakampen" replace />;
  return <Experience />;
}
