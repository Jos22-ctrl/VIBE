export type CallMode = 'audio' | 'video';
export type CallStatus = 'idle' | 'incoming' | 'outgoing' | 'connecting' | 'active';

export type CallState = {
  status: CallStatus;
  mode: CallMode;
  conversationId: string | null;
  peerId: string | null;
  peerName: string;
  peerAvatar: string;
  muted: boolean;
  cameraOff: boolean;
};

type Listener = () => void;

const initial: CallState = {
  status: 'idle',
  mode: 'audio',
  conversationId: null,
  peerId: null,
  peerName: '',
  peerAvatar: '',
  muted: false,
  cameraOff: false,
};

let state: CallState = { ...initial };
const listeners = new Set<Listener>();

export function getCallState() { return state; }
export function setCallState(patch: Partial<CallState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}
export function resetCallState() {
  state = { ...initial };
  listeners.forEach((l) => l());
}
export function subscribeCall(listener: Listener) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
