import { useSyncExternalStore } from 'react';
import { getCallState, subscribeCall } from '@/lib/callStore';

export function useCallState() {
  return useSyncExternalStore(subscribeCall, getCallState, getCallState);
}
