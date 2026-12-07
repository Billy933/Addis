import { useContext } from 'react';
import { SessionContext } from '../providers/session-context';

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) {
    throw new Error('Session provider required');
  }
  return value;
}
