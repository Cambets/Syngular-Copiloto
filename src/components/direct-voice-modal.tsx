import React from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, Mic, MicOff, PhoneOff, Play, Settings2, VolumeX } from 'lucide-react';
import type { Product, CustomRule } from '../contexts/AppContext';
import { BrandMark, BrandTile } from './chat/BrandMark';
import { iconButton } from './chat/styles';
import { inputClass, labelClass, secondaryButton } from './ui/fields';
import { useVoiceCall } from './voice/useVoiceCall';
import type { CallState, VoiceConversationTurn } from './voice/types';

export type { VoiceConversationTurn } from './voice/types';

interface DirectVoiceModalProps {
  isOpen: boolean;
  onClose: (turns: VoiceConversationTurn[]) => void;
  knowledgeBase: Product[];
  customRules?: CustomRule[];
  geminiApiKey: string;
}

const STATUS: Record<CallState, string> = {
  idle: 'Conectando…',
  listening: 'Ouvindo. Pode falar.',
  thinking: 'Pensando…',
  speaking: 'Falando. Toque no círculo para interromper.',
  paused: 'Microfone desligado',
};

const RATES = [0.9, 1.05, 1.25, 1.4];

const formatTimer = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

/** Nome legível da voz do sistema, sem prefixos de fabricante. */
const formatVoiceName = (voice: SpeechSynthesisVoice) => {
  const lower = voice.name.toLowerCase();
  const label = voice.name
    .replace(/microsoft|google|portuguese|\(brazil\)|brasil/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-–]+|[\s\-–]+$/g, '');
  if (lower.includes('natural') || lower.includes('online')) return `${label || 'Natural'} (natural)`;
  if (lower.includes('google')) return `${label || 'Google'} (Google)`;
  return label || voice.name;
};

/** Círculo central com o emblema; o anel e a animação mostram o estado da chamada. */
const CallOrb: React.FC<{ state: CallState; onInterrupt: () => void }> = ({ state, onInterrupt }) => {
  const ring =
    state === 'listening'
      ? 'ring-4 ring-syngular-purple/30 dark:ring-violet-400/30 motion-safe:animate-pulse'
      : state === 'speaking'
        ? 'ring-4 ring-syngular-purple dark:ring-violet-400'
        : 'ring-1 ring-slate-200 dark:ring-zinc-700';
  return (
    <div className="relative grid place-items-center">
      {state === 'thinking' && (
        <span
          className="absolute h-40 w-40 rounded-full border-2 border-slate-200 border-t-syngular-purple motion-safe:animate-spin dark:border-zinc-700 dark:border-t-violet-400"
          aria-hidden="true"
        />
      )}
      <button
        type="button"
        onClick={() => state === 'speaking' && onInterrupt()}
        disabled={state !== 'speaking'}
        aria-label={state === 'speaking' ? 'Interromper a fala do Copiloto' : undefined}
        aria-hidden={state === 'speaking' ? undefined : true}
        tabIndex={state === 'speaking' ? 0 : -1}
        className={`grid h-32 w-32 place-items-center rounded-full bg-syngular-purple-light text-syngular-purple transition-shadow dark:bg-violet-500/15 dark:text-violet-300 ${ring} ${
          state === 'speaking' ? 'cursor-pointer' : 'cursor-default'
        }`}
      >
        {state === 'speaking' ? (
          <span className="flex h-10 items-center gap-1.5" aria-hidden="true">
            {[0.5, 0.9, 1, 0.75, 0.45].map((h, i) => (
              <span
                key={i}
                className="w-1.5 rounded-full bg-current motion-safe:animate-pulse"
                style={{ height: `${h * 100}%`, animationDuration: `${0.4 + (i % 3) * 0.15}s` }}
              />
            ))}
          </span>
        ) : state === 'paused' ? (
          <MicOff className="h-9 w-9 text-slate-500 dark:text-zinc-400" aria-hidden="true" />
        ) : (
          <BrandMark className="h-14 w-14" />
        )}
      </button>
    </div>
  );
};

export const DirectVoiceModal: React.FC<DirectVoiceModalProps> = (props) => {
  const call = useVoiceCall(props);
  const [showSettings, setShowSettings] = React.useState(false);

  if (!props.isOpen) return null;

  const {
    callState,
    mode,
    setMode,
    isMuted,
    speechRate,
    setSpeechRate,
    userTranscript,
    interimTranscript,
    assistantReply,
    errorMessage,
    callDuration,
    availableVoices,
    selectedVoiceUri,
    setSelectedVoiceUri,
    customVoiceName,
    testingVoice,
    handleTestVoice,
    stopSpeaking,
  } = call;

  const modeChip = (active: boolean) =>
    `flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
      active
        ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-50'
        : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
    }`;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6 animate-fade-in">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="voice-call-title"
        className="flex max-h-[95vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
      >
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <BrandTile size="md" />
            <div>
              <h2 id="voice-call-title" className="text-base font-semibold text-slate-900 dark:text-zinc-50">
                Conversa por voz
              </h2>
              <p className="text-sm tabular-nums text-slate-500 dark:text-zinc-400">
                {formatTimer(callDuration)} · {customVoiceName ? `Voz: ${customVoiceName}` : 'Voz do sistema'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            aria-expanded={showSettings}
            aria-label="Ajustes de voz"
            className={`${iconButton} ${showSettings ? 'bg-slate-100 text-slate-900 dark:bg-zinc-800 dark:text-zinc-100' : ''}`}
          >
            <Settings2 className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {showSettings && (
            <section className="space-y-4 rounded-xl border border-slate-200 p-4 dark:border-zinc-800" aria-label="Ajustes de voz">
              <div>
                <label htmlFor="voice-select" className={labelClass}>
                  Voz do Copiloto
                </label>
                <div className="mt-1.5 flex gap-2">
                  <select
                    id="voice-select"
                    value={selectedVoiceUri}
                    onChange={(e) => {
                      setSelectedVoiceUri(e.target.value);
                      const v = availableVoices.find((item) => item.voiceURI === e.target.value);
                      if (v) handleTestVoice(v);
                    }}
                    className={inputClass}
                  >
                    {availableVoices.length === 0 ? (
                      <option value="">Carregando vozes…</option>
                    ) : (
                      availableVoices.map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {formatVoiceName(v)}
                        </option>
                      ))
                    )}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleTestVoice()}
                    disabled={testingVoice}
                    className={`${secondaryButton} shrink-0 gap-1.5 border border-slate-300 disabled:opacity-50 dark:border-zinc-700`}
                  >
                    <Play className="h-4 w-4" aria-hidden="true" />
                    Testar
                  </button>
                </div>
                {customVoiceName && (
                  <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">A voz gravada tem prioridade; esta é usada se ela falhar.</p>
                )}
              </div>

              <div>
                <p className={labelClass} id="voice-rate-label">
                  Velocidade
                </p>
                <div className="mt-1.5 flex gap-1 rounded-lg bg-slate-100 p-1 dark:bg-zinc-950" role="group" aria-labelledby="voice-rate-label">
                  {RATES.map((rate) => (
                    <button key={rate} type="button" aria-pressed={speechRate === rate} onClick={() => setSpeechRate(rate)} className={modeChip(speechRate === rate)}>
                      {rate.toLocaleString('pt-BR')}×
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className={labelClass} id="voice-mode-label">
                  Modo do microfone
                </p>
                <div className="mt-1.5 flex gap-1 rounded-lg bg-slate-100 p-1 dark:bg-zinc-950" role="group" aria-labelledby="voice-mode-label">
                  {(['hands-free', 'push-to-talk'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={mode === m}
                      onClick={() => {
                        stopSpeaking();
                        setMode(m);
                      }}
                      className={modeChip(mode === m)}
                    >
                      {m === 'hands-free' ? 'Viva-voz' : 'Segurar para falar'}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          )}

          {errorMessage && (
            <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="flex flex-col items-center gap-4 py-4">
            <CallOrb state={callState} onInterrupt={stopSpeaking} />
            <p className="text-center text-sm text-slate-600 dark:text-zinc-400" role="status" aria-live="polite">
              {STATUS[callState]}
            </p>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 p-4 text-sm dark:border-zinc-800" aria-live="polite">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">Você</p>
              <p className="mt-0.5 text-slate-800 dark:text-zinc-200">
                {interimTranscript ? (
                  <span className="text-slate-500 dark:text-zinc-400">{interimTranscript}…</span>
                ) : (
                  userTranscript || <span className="text-slate-400 dark:text-zinc-500">Faça uma pergunta comercial ou de suporte.</span>
                )}
              </p>
            </div>
            {assistantReply && (
              <div className="border-t border-slate-200 pt-3 dark:border-zinc-800">
                <p className="text-xs font-medium text-syngular-purple dark:text-violet-300">Copiloto</p>
                <p className="mt-0.5 text-slate-800 dark:text-zinc-200">{assistantReply}</p>
              </div>
            )}
          </div>
        </div>

        <footer className="flex items-center justify-center gap-3 border-t border-slate-200 px-5 py-4 dark:border-zinc-800">
          <button
            type="button"
            onClick={call.toggleMute}
            aria-pressed={isMuted}
            aria-label={isMuted ? 'Ligar microfone' : 'Desligar microfone'}
            className={`grid h-12 w-12 place-items-center rounded-full border transition-colors cursor-pointer ${
              isMuted
                ? 'border-slate-900 bg-slate-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                : 'border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800'
            }`}
          >
            {isMuted ? <MicOff className="h-5 w-5" aria-hidden="true" /> : <Mic className="h-5 w-5" aria-hidden="true" />}
          </button>

          {mode === 'push-to-talk' && (
            <button
              type="button"
              onMouseDown={call.handlePushToTalkStart}
              onMouseUp={call.handlePushToTalkEnd}
              onTouchStart={call.handlePushToTalkStart}
              onTouchEnd={call.handlePushToTalkEnd}
              className={`h-12 rounded-full px-5 text-sm font-medium text-white transition-colors cursor-pointer ${
                callState === 'listening' ? 'bg-syngular-purple-dark' : 'bg-syngular-purple hover:bg-syngular-purple-hover'
              }`}
            >
              {callState === 'listening' ? 'Solte para enviar' : 'Segure para falar'}
            </button>
          )}

          {callState === 'speaking' && (
            <button
              type="button"
              onClick={stopSpeaking}
              aria-label="Interromper a fala do Copiloto"
              className="grid h-12 w-12 place-items-center rounded-full border border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <VolumeX className="h-5 w-5" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={call.handleEndCall}
            aria-label="Encerrar e salvar a conversa no chat"
            className="grid h-12 w-12 place-items-center rounded-full bg-rose-600 text-white transition-colors hover:bg-rose-700 cursor-pointer"
          >
            <PhoneOff className="h-5 w-5" aria-hidden="true" />
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
};
