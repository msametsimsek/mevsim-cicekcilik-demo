import { useSyncExternalStore } from 'react';
import { getUser, subscribe } from './session';
export function useAuth() {
  return useSyncExternalStore(subscribe, getUser, getUser);
}
