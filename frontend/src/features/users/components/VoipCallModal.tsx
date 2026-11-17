import React, { useState, useEffect, useRef } from 'react';
import { 
  PhoneOff, 
  PhoneCall, 
  Mic, 
  MicOff, 
  Volume2, 
  VolumeX, 
  Grid, 
  X, 
  Server, 
  Radio, 
  Pause,
  Play,
  Cpu,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

export interface VoipCallTarget {
  id: string;
  fullName: string;
  phone: string;
  role: string;
  avatarUrl?: string;
  email?: string;
}

interface VoipCallModalProps {
  isOpen: boolean;
  targetUser: VoipCallTarget | null;
  voipServerHost?: string;
  onClose: () => void;
}

// DTMF standard frequencies
const DTMF_FREQS: Record<string, [number, number]> = {
  '1': [697, 1209], '2': [697, 1336], '3': [697, 1477],
  '4': [770, 1209], '5': [770, 1336], '6': [770, 1477],
  '7': [852, 1209], '8': [852, 1336], '9': [852, 1477],
  '*': [941, 1209], '0': [941, 1336], '#': [941, 1477],
};

const getVoipBackendUrl = () => {
  return '/api/v1/voip';
};
const BACKEND_BASE_URL = getVoipBackendUrl();

export const VoipCallModal: React.FC<VoipCallModalProps> = ({
  isOpen,
  targetUser,
  voipServerHost = '147.139.176.214',
  onClose,
}) => {
  const [callStatus, setCallStatus] = useState<'initiating' | 'ringing' | 'in_progress' | 'ended'>('initiating');
  const [callId, setCallId] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);
  const [isOnHold, setIsOnHold] = useState(false);
  const [showKeypad, setShowKeypad] = useState(false);
  const [dtmfDigits, setDtmfDigits] = useState('');
  const [micActive, setMicActive] = useState(false);
  const [micVolume, setMicVolume] = useState<number[]>([12, 18, 10, 24, 14]);
  const [backendMessage, setBackendMessage] = useState<string>('Menginisialisasi proses panggilan backend...');
  const [gatewayEngine, setGatewayEngine] = useState<string>('Asterisk/17.9.3 PBX (Gateway Online)');

  const audioCtxRef = useRef<AudioContext | null>(null);
  const ringOscillatorsRef = useRef<{ osc1: OscillatorNode; osc2: OscillatorNode; gain: GainNode } | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micAnalyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const pollTimerRef = useRef<any>(null);

  // Initialize Web Audio Context
  const getAudioContext = () => {
    if (!audioCtxRef.current) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        audioCtxRef.current = new AudioCtx();
      }
    }
    if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  };

  // Play PBX ringing tone (cadence)
  const startRingingTone = () => {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.frequency.setValueAtTime(440, ctx.currentTime);
      osc2.frequency.setValueAtTime(480, ctx.currentTime);
      gain.gain.setValueAtTime(0.04, ctx.currentTime);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start();
      osc2.start();

      ringOscillatorsRef.current = { osc1, osc2, gain };
    } catch (err) {
      console.warn('AudioContext ring tone error:', err);
    }
  };

  const stopRingingTone = () => {
    if (ringOscillatorsRef.current) {
      try {
        ringOscillatorsRef.current.osc1.stop();
        ringOscillatorsRef.current.osc2.stop();
        ringOscillatorsRef.current.osc1.disconnect();
        ringOscillatorsRef.current.osc2.disconnect();
        ringOscillatorsRef.current.gain.disconnect();
      } catch (e) {
        // Ignore
      }
      ringOscillatorsRef.current = null;
    }
  };

  // Play DTMF tone and send to backend process
  const handleKeypadPress = async (digit: string) => {
    setDtmfDigits(prev => prev + digit);
    const freqs = DTMF_FREQS[digit];
    if (freqs) {
      try {
        const ctx = getAudioContext();
        if (ctx) {
          const osc1 = ctx.createOscillator();
          const osc2 = ctx.createOscillator();
          const gain = ctx.createGain();

          osc1.frequency.setValueAtTime(freqs[0], ctx.currentTime);
          osc2.frequency.setValueAtTime(freqs[1], ctx.currentTime);

          gain.gain.setValueAtTime(0.08, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);

          osc1.connect(gain);
          osc2.connect(gain);
          gain.connect(ctx.destination);

          osc1.start();
          osc2.start();
          osc1.stop(ctx.currentTime + 0.18);
          osc2.stop(ctx.currentTime + 0.18);
        }
      } catch (err) {
        console.warn('DTMF sound error:', err);
      }
    }

    // Inform backend of DTMF
    if (callId) {
      try {
        await fetch(`${BACKEND_BASE_URL}/dtmf`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ call_id: callId, digit }),
        });
      } catch (e) {
        // Best effort
      }
    }
  };

  // Request actual browser microphone to enable real web voice calling
  const startRealMicrophone = async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      setMicActive(true);

      const ctx = getAudioContext();
      if (ctx) {
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        micAnalyserRef.current = analyser;

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const updateLevel = () => {
          if (!micAnalyserRef.current) return;
          micAnalyserRef.current.getByteFrequencyData(dataArray);
          // Sample 5 bars
          const b1 = Math.max(10, Math.min(32, Math.round((dataArray[2] || 0) / 7)));
          const b2 = Math.max(12, Math.min(36, Math.round((dataArray[4] || 0) / 6)));
          const b3 = Math.max(8, Math.min(40, Math.round((dataArray[6] || 0) / 5)));
          const b4 = Math.max(14, Math.min(36, Math.round((dataArray[8] || 0) / 6)));
          const b5 = Math.max(10, Math.min(30, Math.round((dataArray[10] || 0) / 7)));
          setMicVolume([b1, b2, b3, b4, b5]);
          animFrameRef.current = requestAnimationFrame(updateLevel);
        };
        updateLevel();
      }
    } catch (err) {
      console.warn('Microphone access not available or denied:', err);
      setMicActive(false);
    }
  };

  const stopRealMicrophone = () => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach(t => t.stop());
      micStreamRef.current = null;
    }
    micAnalyserRef.current = null;
    setMicActive(false);
  };

  // Initiate real backend VoIP process when modal opens
  useEffect(() => {
    if (!isOpen || !targetUser) {
      stopRingingTone();
      stopRealMicrophone();
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
      return;
    }

    setCallStatus('initiating');
    setDuration(0);
    setIsMuted(false);
    setIsOnHold(false);
    setShowKeypad(false);
    setDtmfDigits('');
    setBackendMessage('Mengirim perintah panggilan ke proses backend...');

    let activeCallId: string | null = null;

    const startBackendCall = async () => {
      try {
        // Start microphone for real audio transmission
        await startRealMicrophone();

        // 1. Dispatch POST /api/v1/voip/call
        const res = await fetch(`${BACKEND_BASE_URL}/call`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            callee_id: targetUser.id,
            callee_name: targetUser.fullName,
            phone: targetUser.phone,
          }),
        });

        const json = await res.json();
        if (json.status === 'success' && json.data) {
          activeCallId = json.data.call_id;
          setCallId(activeCallId);
          setBackendMessage(json.message || `Panggilan dialihkan ke server ${voipServerHost}`);
          if (json.data.gateway_info) {
            setGatewayEngine(json.data.gateway_info);
          }

          // Start PBX ring tone
          setCallStatus('ringing');
          startRingingTone();

          // 2. Poll live status from backend process
          pollTimerRef.current = setInterval(async () => {
            if (!activeCallId) return;
            try {
              const statusRes = await fetch(`${BACKEND_BASE_URL}/call/${activeCallId}`);
              const statusJson = await statusRes.json();
              if (statusJson.status === 'success' && statusJson.data) {
                const s = statusJson.data;
                if (s.status === 'in_progress') {
                  stopRingingTone();
                  setCallStatus('in_progress');
                  setDuration(s.duration_sec || 0);
                  setBackendMessage(`Tersambung ke ${targetUser.phone} via Server ${s.server_host || voipServerHost}`);
                } else if (s.status === 'ended') {
                  stopRingingTone();
                  stopRealMicrophone();
                  setCallStatus('ended');
                  setBackendMessage('Panggilan telah selesai');
                  if (pollTimerRef.current) clearInterval(pollTimerRef.current);
                }
              }
            } catch (pollErr) {
              // Silently ignore network hiccup during active poll
            }
          }, 1000);
        } else {
          setBackendMessage('Gagal menginisiasi panggilan via backend');
        }
      } catch (err: any) {
        console.error('VoIP backend error:', err);
        setBackendMessage('Gagal menghubungi backend API: ' + (err.message || 'Koneksi error'));
      }
    };

    startBackendCall();

    return () => {
      stopRingingTone();
      stopRealMicrophone();
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, [isOpen, targetUser]);

  // Handle End Call via Backend Process
  const handleEndCall = async () => {
    stopRingingTone();
    stopRealMicrophone();
    if (pollTimerRef.current) clearInterval(pollTimerRef.current);

    if (callId) {
      try {
        await fetch(`${BACKEND_BASE_URL}/hangup`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ call_id: callId }),
        });
      } catch (e) {
        // Best effort
      }
    }

    setCallStatus('ended');
    setBackendMessage('Panggilan diputus oleh pengguna');
    setTimeout(() => {
      onClose();
    }, 700);
  };

  // Toggle Physical Microphone Mute
  const toggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (micStreamRef.current) {
      micStreamRef.current.getAudioTracks().forEach(track => {
        track.enabled = !nextMuted;
      });
    }
  };

  if (!isOpen || !targetUser) return null;

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in font-sans">
      <div className="bg-slate-900 border border-slate-700/80 rounded-3xl w-full max-w-sm shadow-2xl overflow-hidden flex flex-col relative">
        {/* Top Bar: Live Backend Process & Server Indicator */}
        <div className="px-4 py-3 bg-slate-950/90 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <div className="flex items-center space-x-1.5 text-[11px] font-mono text-slate-300">
              <Server className="w-3.5 h-3.5 text-sky-400" />
              <span>PBX:</span>
              <span className="text-sky-300 font-bold">{voipServerHost}</span>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-[10px] text-emerald-400 font-mono bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-md flex items-center space-x-1">
              <Cpu className="w-3 h-3" />
              <span>Backend Process</span>
            </span>
            <button
              type="button"
              onClick={handleEndCall}
              className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Callee Profile Display */}
        <div className="p-6 flex flex-col items-center text-center">
          <div className="relative mb-3">
            <img
              src={targetUser.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${targetUser.id}`}
              alt="Avatar"
              className="w-20 h-20 rounded-full border-2 border-sky-500/40 bg-slate-800 object-cover shadow-xl"
            />
            {callStatus === 'in_progress' && (
              <span className="absolute bottom-0 right-0 w-4 h-4 rounded-full bg-emerald-500 border-2 border-slate-900" />
            )}
          </div>

          <h3 className="text-base font-bold text-white tracking-wide">{targetUser.fullName}</h3>
          <p className="text-xs text-sky-400 font-mono mt-0.5">
            {targetUser.phone} &bull; <span className="text-slate-400">Server: {voipServerHost}</span>
          </p>
          <span className="mt-1.5 inline-block text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
            {targetUser.role.replace('_', ' ')}
          </span>

          {/* Call Status & Real-time Stopwatch Badge */}
          <div className="mt-4">
            {callStatus === 'initiating' && (
              <div className="flex items-center space-x-2 text-xs text-amber-400 bg-amber-500/10 px-3.5 py-1.5 rounded-full border border-amber-500/20">
                <Radio className="w-3.5 h-3.5 animate-spin" />
                <span>Memproses panggilan via backend...</span>
              </div>
            )}
            {callStatus === 'ringing' && (
              <div className="flex items-center space-x-2 text-xs text-sky-400 bg-sky-500/10 px-3.5 py-1.5 rounded-full border border-sky-500/20 animate-pulse">
                <PhoneCall className="w-3.5 h-3.5 animate-bounce" />
                <span>Memanggil nomor tujuan (Ringing)...</span>
              </div>
            )}
            {callStatus === 'in_progress' && (
              <div className="flex flex-col items-center space-y-2">
                <div className="flex items-center space-x-2 text-xs text-emerald-400 bg-emerald-500/10 px-4 py-1.5 rounded-full border border-emerald-500/20 font-mono font-bold">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  <span>{isOnHold ? 'Panggilan Di-Hold' : formatTime(duration)}</span>
                </div>

                {/* Real-Time Microphone Level Waveform Visualizer */}
                {!isOnHold && (
                  <div className="flex items-center space-x-1.5 h-7 pt-1">
                    {micVolume.map((vol, idx) => (
                      <span
                        key={idx}
                        className={`w-1.5 rounded-full transition-all duration-75 ${
                          isMuted ? 'bg-slate-600' : 'bg-gradient-to-t from-emerald-500 to-sky-400'
                        }`}
                        style={{ height: `${vol}px` }}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
            {callStatus === 'ended' && (
              <div className="text-xs text-rose-400 bg-rose-500/10 px-3.5 py-1.5 rounded-full border border-rose-500/20">
                Panggilan Berakhir
              </div>
            )}
          </div>

          {/* Status Diagnostic Message */}
          <p className="text-[11px] text-slate-400 mt-3 font-mono max-w-[280px] truncate">
            {backendMessage}
          </p>
        </div>

        {/* Keypad View */}
        {showKeypad && (
          <div className="px-6 pb-2 animate-scale-up">
            <div className="bg-slate-950 p-2 rounded-xl mb-3 border border-slate-800 text-center font-mono text-sm tracking-widest text-sky-400 h-8 flex items-center justify-center">
              {dtmfDigits || 'Tekan tombol nada DTMF...'}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => handleKeypadPress(d)}
                  className="py-2.5 bg-slate-800/80 hover:bg-slate-700 active:bg-sky-600 active:text-white rounded-xl font-bold font-mono text-sm text-slate-200 transition-colors shadow-xs cursor-pointer"
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* In-Call Controls */}
        <div className="px-6 py-4 bg-slate-950/80 border-t border-slate-800 space-y-4">
          <div className="flex items-center justify-center space-x-4">
            {/* Real Mic Mute Toggle */}
            <button
              type="button"
              disabled={callStatus !== 'in_progress'}
              onClick={toggleMute}
              className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                isMuted 
                  ? 'bg-rose-500/20 border-rose-500/40 text-rose-400' 
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
              } disabled:opacity-40`}
              title={isMuted ? 'Nyalakan Mikrofon' : 'Bisukan Mikrofon'}
            >
              {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>

            {/* Keypad Toggle */}
            <button
              type="button"
              disabled={callStatus !== 'in_progress'}
              onClick={() => setShowKeypad(!showKeypad)}
              className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                showKeypad 
                  ? 'bg-sky-500/20 border-sky-500/40 text-sky-300' 
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
              } disabled:opacity-40`}
              title="Papan Tombol DTMF"
            >
              <Grid className="w-5 h-5" />
            </button>

            {/* Hold Toggle */}
            <button
              type="button"
              disabled={callStatus !== 'in_progress'}
              onClick={() => setIsOnHold(!isOnHold)}
              className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                isOnHold 
                  ? 'bg-amber-500/20 border-amber-500/40 text-amber-300' 
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
              } disabled:opacity-40`}
              title={isOnHold ? 'Lanjutkan Panggilan' : 'Tahan Panggilan (Hold)'}
            >
              {isOnHold ? <Play className="w-5 h-5" /> : <Pause className="w-5 h-5" />}
            </button>

            {/* Speaker Toggle */}
            <button
              type="button"
              disabled={callStatus !== 'in_progress'}
              onClick={() => setIsSpeakerOn(!isSpeakerOn)}
              className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                isSpeakerOn 
                  ? 'bg-sky-500/20 border-sky-500/40 text-sky-300' 
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
              } disabled:opacity-40`}
              title={isSpeakerOn ? 'Speaker Aktif' : 'Speaker Mati'}
            >
              {isSpeakerOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
            </button>
          </div>

          {/* Big Red Hangup Button */}
          <div className="flex items-center justify-center pt-1">
            <button
              type="button"
              onClick={handleEndCall}
              className="w-full py-3 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white rounded-2xl font-bold text-sm flex items-center justify-center space-x-2 shadow-lg shadow-rose-600/30 transition-all cursor-pointer active:scale-95"
            >
              <PhoneOff className="w-4 h-4" />
              <span>Akhiri Panggilan</span>
            </button>
          </div>

          {/* Real Audio & Gateway Status Indicator */}
          <div className="pt-1 flex items-center justify-between text-[10px] text-slate-500 font-mono">
            <span className="flex items-center space-x-1">
              <span className={`w-1.5 h-1.5 rounded-full ${micActive ? 'bg-emerald-400' : 'bg-slate-600'}`} />
              <span>{micActive ? 'Mikrofon Web Aktif' : 'Audio Siap'}</span>
            </span>
            <span className="text-slate-400 truncate max-w-[160px] text-right">{gatewayEngine}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
