import React from 'react';
import { Play } from 'lucide-react';
import { inputClass, labelClass, secondaryButton } from '../ui/fields';
import { BROWSER_VOICE, NEURAL_VOICES } from './neuralVoice';

/** Nome legível da voz do aparelho, sem prefixos de fabricante. */
export const formatVoiceName = (voice: SpeechSynthesisVoice) => {
  const lower = voice.name.toLowerCase();
  const label = voice.name
    .replace(/microsoft|google|portuguese|\(brazil\)|brasil/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-–]+|[\s\-–]+$/g, '');
  if (lower.includes('natural') || lower.includes('online')) return `${label || 'Natural'} (natural)`;
  if (lower.includes('google')) return `${label || 'Google'} (Google)`;
  return label || voice.name;
};

interface VoicePickerProps {
  voiceChoice: string;
  onChoose: (choice: string) => void;
  onTestNeural: (name: string) => void;
  availableVoices: SpeechSynthesisVoice[];
  selectedVoiceUri: string;
  onSelectDeviceVoice: (uri: string) => void;
  onTestDeviceVoice: (voice?: SpeechSynthesisVoice) => void;
  testingVoice: boolean;
  hasCustomVoice: boolean;
}

const testButton = `${secondaryButton} shrink-0 gap-1.5 border border-slate-300 disabled:opacity-50 dark:border-zinc-700`;

/** Escolha da voz: neurais do Gemini (padrão) ou a voz do aparelho, com prévia. */
export const VoicePicker: React.FC<VoicePickerProps> = ({
  voiceChoice,
  onChoose,
  onTestNeural,
  availableVoices,
  selectedVoiceUri,
  onSelectDeviceVoice,
  onTestDeviceVoice,
  testingVoice,
  hasCustomVoice,
}) => {
  const usingDevice = voiceChoice === BROWSER_VOICE;
  return (
    <div className="space-y-3">
      <div>
        <label htmlFor="voice-select" className={labelClass}>
          Voz do Copiloto
        </label>
        <div className="mt-1.5 flex gap-2">
          <select id="voice-select" value={voiceChoice} onChange={(e) => onChoose(e.target.value)} className={inputClass}>
            <optgroup label="Vozes neurais (usam internet)">
              {NEURAL_VOICES.map((v) => (
                <option key={v.name} value={v.name}>
                  {v.label}
                </option>
              ))}
            </optgroup>
            <optgroup label="Sem internet">
              <option value={BROWSER_VOICE}>Voz do aparelho</option>
            </optgroup>
          </select>
          <button
            type="button"
            onClick={() => (usingDevice ? onTestDeviceVoice() : onTestNeural(voiceChoice))}
            disabled={testingVoice}
            className={testButton}
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            {testingVoice ? 'Tocando…' : 'Testar'}
          </button>
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
          {hasCustomVoice
            ? 'A voz gravada no Estúdio tem prioridade; esta é usada se ela falhar.'
            : usingDevice
              ? 'Responde na hora, mas soa robótica.'
              : 'Soa natural; leva alguns segundos para começar a falar. Sem internet, usa a voz do aparelho.'}
        </p>
      </div>

      {usingDevice && (
        <div>
          <label htmlFor="device-voice-select" className={labelClass}>
            Voz do aparelho
          </label>
          <select
            id="device-voice-select"
            value={selectedVoiceUri}
            onChange={(e) => {
              onSelectDeviceVoice(e.target.value);
              const v = availableVoices.find((item) => item.voiceURI === e.target.value);
              if (v) onTestDeviceVoice(v);
            }}
            className={`${inputClass} mt-1.5`}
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
        </div>
      )}
    </div>
  );
};
