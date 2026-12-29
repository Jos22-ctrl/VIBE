import { useEffect, useRef, useState } from 'react';
import { Phone, PhoneOff, Video, VideoOff, Mic, MicOff, X } from 'lucide-react';
import { hasSupabase, requireSupabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { useCallState } from '@/hooks/useCallState';
import { resetCallState, setCallState } from '@/lib/callStore';
import type { CallMode } from '@/lib/callStore';

type SignalPayload = {
  type: 'invite' | 'accept' | 'reject' | 'offer' | 'answer' | 'ice' | 'end';
  from: string;
  to: string;
  conversationId: string;
  mode?: CallMode;
  name?: string;
  avatar?: string;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
};

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }],
};

function userChannel(userId: string) { return `vibe-user-${userId}`; }

let startCallFn: ((args: { conversationId: string; peerId: string; peerName: string; peerAvatar: string; mode: CallMode }) => void) | null = null;
export function requestStartCall(args: { conversationId: string; peerId: string; peerName: string; peerAvatar: string; mode: CallMode }) {
  startCallFn?.(args);
}

export function CallManager() {
  const { user } = useAuth();
  const call = useCallState();
  const callRef = useRef(call);
  callRef.current = call;

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const channelRef = useRef<any>(null);
  const peerChannelRef = useRef<any>(null);
  const [localVideo, setLocalVideo] = useState<MediaStream | null>(null);
  const [remoteVideo, setRemoteVideo] = useState<MediaStream | null>(null);
  const [notice, setNotice] = useState('');

  const cleanupMedia = () => {
    pcRef.current?.close();
    pcRef.current = null;
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    remoteStreamRef.current = null;
    setLocalVideo(null);
    setRemoteVideo(null);
  };

  const send = async (targetUserId: string, payload: SignalPayload) => {
    if (!hasSupabase()) return;
    const sb = requireSupabase();
    const ch = sb.channel(userChannel(targetUserId));
    // publish on a subscribed channel
    await ch.subscribe((status: string) => {
      if (status === 'SUBSCRIBED') {
        void ch.send({ type: 'broadcast', event: 'call', payload }).then(() => {
          try { sb.removeChannel(ch); } catch { /* noop */ }
        });
      }
    });
  };

  const hangup = async (notifyPeer = true) => {
    const c = callRef.current;
    if (notifyPeer && c.peerId && c.conversationId && user) {
      void send(c.peerId, { type: 'end', from: user.id, to: c.peerId, conversationId: c.conversationId });
    }
    cleanupMedia();
    resetCallState();
  };

  const ensurePeer = (peerId: string, conversationId: string, mode: CallMode) => {
    if (pcRef.current) return pcRef.current;
    const pc = new RTCPeerConnection(RTC_CONFIG);
    pc.onicecandidate = (e) => {
      if (e.candidate && user) {
        void send(peerId, { type: 'ice', from: user.id, to: peerId, conversationId, candidate: e.candidate.toJSON() });
      }
    };
    pc.ontrack = (e) => {
      const stream = e.streams[0] || remoteStreamRef.current || new MediaStream();
      if (!e.streams[0]) stream.addTrack(e.track);
      remoteStreamRef.current = stream;
      setRemoteVideo(stream);
    };
    pc.onconnectionstatechange = () => {
      if (['disconnected', 'failed', 'closed'].includes(pc.connectionState)) {
        void hangup(false);
      }
    };
    pcRef.current = pc;
    return pc;
  };

  const getMedia = async (mode: CallMode) => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: mode === 'video' });
    localStreamRef.current = stream;
    setLocalVideo(stream);
    return stream;
  };

  const beginOutgoing = async (args: { conversationId: string; peerId: string; peerName: string; peerAvatar: string; mode: CallMode }) => {
    if (!user) return;
    if (!hasSupabase()) { setNotice('Las llamadas requieren Supabase configurado.'); window.setTimeout(() => setNotice(''), 2500); return; }
    if (callRef.current.status !== 'idle') return;
    setCallState({ status: 'outgoing', mode: args.mode, conversationId: args.conversationId, peerId: args.peerId, peerName: args.peerName, peerAvatar: args.peerAvatar, muted: false, cameraOff: false });
    try {
      const stream = await getMedia(args.mode);
      const pc = ensurePeer(args.peerId, args.conversationId, args.mode);
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));
      await send(args.peerId, { type: 'invite', from: user.id, to: args.peerId, conversationId: args.conversationId, mode: args.mode, name: user.name, avatar: user.avatar });
    } catch (e: any) {
      setNotice(e?.message?.includes('Permission') ? 'Permiso de cámara/micrófono denegado.' : 'No se pudo iniciar la llamada.');
      window.setTimeout(() => setNotice(''), 2500);
      cleanupMedia();
      resetCallState();
    }
  };

  startCallFn = beginOutgoing;
  useEffect(() => () => { if (startCallFn === beginOutgoing) startCallFn = null; });

  const acceptIncoming = async () => {
    const c = callRef.current;
    if (!user || !c.peerId || !c.conversationId) return;
    try {
      setCallState({ status: 'connecting' });
      const stream = await getMedia(c.mode);
      const pc = ensurePeer(c.peerId, c.conversationId, c.mode);
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));
      await send(c.peerId, { type: 'accept', from: user.id, to: c.peerId, conversationId: c.conversationId, mode: c.mode });
    } catch {
      setNotice('No se pudo acceder a cámara/micrófono.');
      window.setTimeout(() => setNotice(''), 2500);
      await hangup(true);
    }
  };

  const rejectIncoming = async () => {
    const c = callRef.current;
    if (user && c.peerId && c.conversationId) {
      await send(c.peerId, { type: 'reject', from: user.id, to: c.peerId, conversationId: c.conversationId });
    }
    cleanupMedia();
    resetCallState();
  };

  const toggleMute = () => {
    const s = localStreamRef.current;
    if (!s) return;
    const next = !callRef.current.muted;
    s.getAudioTracks().forEach((t) => { t.enabled = !next; });
    setCallState({ muted: next });
  };
  const toggleCamera = () => {
    const s = localStreamRef.current;
    if (!s) return;
    const next = !callRef.current.cameraOff;
    s.getVideoTracks().forEach((t) => { t.enabled = !next; });
    setCallState({ cameraOff: next });
  };

  useEffect(() => {
    if (!user || !hasSupabase()) return;
    const sb = requireSupabase();
    const channel = sb.channel(userChannel(user.id));
    channelRef.current = channel;
    channel.on('broadcast', { event: 'call' }, async ({ payload }: { payload: SignalPayload }) => {
      const p = payload;
      if (!p || p.to !== user.id || p.from === user.id) return;
      const c = callRef.current;

      if (p.type === 'invite') {
        if (c.status !== 'idle') {
          await send(p.from, { type: 'reject', from: user.id, to: p.from, conversationId: p.conversationId });
          return;
        }
        setCallState({ status: 'incoming', mode: p.mode || 'audio', conversationId: p.conversationId, peerId: p.from, peerName: p.name || 'Usuario', peerAvatar: p.avatar || '', muted: false, cameraOff: false });
        return;
      }

      if (p.from !== c.peerId || p.conversationId !== c.conversationId) return;

      if (p.type === 'accept') {
        if (c.status !== 'outgoing') return;
        try {
          setCallState({ status: 'connecting' });
          const pc = ensurePeer(p.from, p.conversationId, c.mode);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          await send(p.from, { type: 'offer', from: user.id, to: p.from, conversationId: p.conversationId, sdp: offer, mode: c.mode });
        } catch { await hangup(true); }
        return;
      }
      if (p.type === 'reject') { setNotice('Llamada rechazada.'); window.setTimeout(() => setNotice(''), 2000); cleanupMedia(); resetCallState(); return; }
      if (p.type === 'offer' && p.sdp) {
        try {
          const pc = ensurePeer(p.from, p.conversationId, c.mode);
          await pc.setRemoteDescription(new RTCSessionDescription(p.sdp));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await send(p.from, { type: 'answer', from: user.id, to: p.from, conversationId: p.conversationId, sdp: answer });
          setCallState({ status: 'active' });
        } catch { await hangup(true); }
        return;
      }
      if (p.type === 'answer' && p.sdp) {
        try {
          const pc = pcRef.current;
          if (!pc) return;
          await pc.setRemoteDescription(new RTCSessionDescription(p.sdp));
          setCallState({ status: 'active' });
        } catch { await hangup(true); }
        return;
      }
      if (p.type === 'ice' && p.candidate) {
        try { await pcRef.current?.addIceCandidate(new RTCIceCandidate(p.candidate)); } catch { /* ignore */ }
        return;
      }
      if (p.type === 'end') {
        setNotice('Llamada finalizada.');
        window.setTimeout(() => setNotice(''), 2000);
        cleanupMedia();
        resetCallState();
      }
    });
    channel.subscribe();
    return () => { try { sb.removeChannel(channel); } catch { /* noop */ } };
  }, [user?.id]);

  // attach streams to media elements via refs
  const localRef = useRef<HTMLVideoElement>(null);
  const remoteRef = useRef<HTMLVideoElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);
  useEffect(() => { if (localRef.current) localRef.current.srcObject = localVideo; }, [localVideo]);
  useEffect(() => {
    if (remoteRef.current) remoteRef.current.srcObject = remoteVideo;
    if (remoteAudioRef.current) remoteAudioRef.current.srcObject = remoteVideo;
  }, [remoteVideo]);

  if (!user) return null;

  const show = call.status !== 'idle';
  return (
    <>
      {notice && <div className="pop-in" style={{ position: 'fixed', top: 14, left: '50%', transform: 'translateX(-50%)', zIndex: 120, background: 'var(--bg-elev)', border: '1px solid var(--border)', color: 'var(--text)', padding: '10px 14px', borderRadius: 12, boxShadow: 'var(--shadow)', fontSize: 13 }}>{notice}</div>}

      {show && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 110, background: 'rgba(0,0,0,0.78)', display: 'grid', placeItems: 'center', padding: 16 }}>
          <div className="pop-in" style={{ width: 'min(520px, 100%)', background: 'var(--bg-elev)', border: '1px solid var(--border)', borderRadius: 20, overflow: 'hidden', boxShadow: 'var(--shadow)' }}>
            <div style={{ padding: 18, display: 'flex', alignItems: 'center', gap: 12, borderBottom: '1px solid var(--border-soft)' }}>
              <img src={call.peerAvatar || 'https://api.dicebear.com/9.x/thumbs/svg?seed=VIBE'} alt="" style={{ width: 48, height: 48, borderRadius: 14, objectFit: 'cover', background: '#2a2a2a' }} className={call.status === 'incoming' || call.status === 'outgoing' ? 'call-pulse' : ''} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontWeight: 800, fontSize: 16, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{call.peerName || 'Llamada'}</div>
                <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 3 }}>
                  {call.status === 'incoming' ? `Llamada ${call.mode === 'video' ? 'de video' : 'de voz'} entrante...` :
                   call.status === 'outgoing' ? 'Llamando...' :
                   call.status === 'connecting' ? 'Conectando...' : `En llamada ${call.mode === 'video' ? 'de video' : 'de voz'}`}
                </div>
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-faint)' }}>{call.mode === 'video' ? <Video size={18} /> : <Phone size={18} />}</div>
            </div>

            <div style={{ padding: 14, background: '#0d0d0d', minHeight: 220, display: 'grid', placeItems: 'center', position: 'relative' }}>
              {call.mode === 'video' ? (
                <>
                  <video ref={remoteRef} autoPlay playsInline style={{ width: '100%', maxHeight: 320, borderRadius: 12, background: '#111', objectFit: 'cover' }} />
                  <video ref={localRef} autoPlay playsInline muted style={{ position: 'absolute', right: 22, bottom: 22, width: 110, height: 78, borderRadius: 10, objectFit: 'cover', border: '1px solid var(--border)', background: '#1a1a1a' }} />
                </>
              ) : (
                <div style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                  <div className={call.status === 'active' ? 'float-y' : 'call-pulse'} style={{ width: 88, height: 88, borderRadius: 28, background: 'var(--bg-elev-2)', border: '1px solid var(--border)', display: 'grid', placeItems: 'center', margin: '0 auto 12px auto' }}>
                    <Phone size={34} />
                  </div>
                  <div style={{ fontSize: 13 }}>{call.status === 'active' ? 'Audio conectado' : 'Audio'}</div>
                  <audio ref={remoteAudioRef} autoPlay />
                </div>
              )}
            </div>

            <div style={{ padding: 14, display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap', borderTop: '1px solid var(--border-soft)' }}>
              {call.status === 'incoming' ? (
                <>
                  <button className="vibe-btn vibe-btn-primary" onClick={() => void acceptIncoming()} style={{ minWidth: 120 }}><Phone size={16} /> Aceptar</button>
                  <button className="vibe-btn vibe-btn-ghost" onClick={() => void rejectIncoming()} style={{ minWidth: 120 }}><X size={16} /> Rechazar</button>
                </>
              ) : (
                <>
                  <button className="vibe-btn vibe-btn-ghost" onClick={toggleMute} title={call.muted ? 'Activar micrófono' : 'Silenciar'}>{call.muted ? <MicOff size={17} /> : <Mic size={17} />}</button>
                  {call.mode === 'video' && <button className="vibe-btn vibe-btn-ghost" onClick={toggleCamera} title={call.cameraOff ? 'Encender cámara' : 'Apagar cámara'}>{call.cameraOff ? <VideoOff size={17} /> : <Video size={17} />}</button>}
                  <button className="vibe-btn vibe-btn-danger" onClick={() => void hangup(true)} style={{ minWidth: 120 }}><PhoneOff size={16} /> Colgar</button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
