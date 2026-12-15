import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Check, Loader2, Mic, Square, Trash2, Volume2, X } from 'lucide-react';
import { BrandTile } from './chat/BrandMark';
import { iconButton } from './chat/styles';
import { FormAlert, primaryButton, secondaryButton } from './ui/fields';
import { useVoiceStudio } from './voice/useVoiceStudio';

interface VoiceStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser?: { name: string; email: string };
  geminiApiKey?: string;
}

const SAMPLE_TEXT =
  'Olá! Eu sou o assistente e copiloto inteligente da Syngular. Estou aqui para apoiar nossa equipe em todos os processos de certificação digital, conformidade com as normas do ITI e na operação dos softwares do ecossistema, incluindo o Certifica ERP, Certifica Ponto, Certifica GED e emissões fiscais integradas.';

// O validador do Google compara a leitura com esta frase exata; não altere o texto.
const CONSENT_TEXT = 'Eu sou o proprietário desta voz e autorizo o Google a usá-la para criar um modelo de voz sintética.';

interface RecordStepProps {
  step: number;
  title: string;
  hint: string;
  text: string;
  recordLabel: string;
  isRecording: boolean;
  duration: number;
  audioUrl: string | null;
  onStart: () => void;
  onStop: () => void;
}

/** Uma etapa de gravação: texto para ler, botão gravar/parar e prévia do áudio. */
const RecordStep: React.FC<RecordStepProps> = ({ step, title, hint, text, recordLabel, isRecording, duration, audioUrl, onStart, onStop }) => (
  <section className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-zinc-800" aria-labelledby={`voice-step-${step}`}>
    <div className="flex items-center justify-between gap-2">
      <h3 id={`voice-step-${step}`} className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-zinc-50">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-slate-100 text-xs font-medium text-slate-700 dark:bg-zinc-800 dark:text-zinc-300">
          {step}
        </span>
        {title}
      </h3>
      {audioUrl && !isRecording && (
        <span className="flex items-center gap-1 text-xs text-slate-600 dark:text-zinc-400">
          <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          Gravado
        </span>
      )}
    </div>
    <p className="text-sm text-slate-600 dark:text-zinc-400">{hint}</p>
    <blockquote className="rounded-lg bg-slate-50 p-3 text-sm leading-relaxed text-slate-800 select-text dark:bg-zinc-950 dark:text-zinc-200">
      {text}
    </blockquote>
    <div className="flex flex-wrap items-center gap-3">
      {isRecording ? (
        <button type="button" onClick={onStop} className="inline-flex h-10 items-center gap-2 rounded-lg bg-rose-600 px-4 text-sm font-medium text-white transition-colors hover:bg-rose-700 cursor-pointer">
          <Square className="h-4 w-4 fill-current" aria-hidden="true" />
          Parar <span className="tabular-nums">({duration}s)</span>
        </button>
      ) : (
        <button type="button" onClick={onStart} className={`${secondaryButton} gap-2 border border-slate-300 dark:border-zinc-700`}>
          <Mic className="h-4 w-4" aria-hidden="true" />
          {audioUrl ? 'Gravar de novo' : recordLabel}
        </button>
      )}
      {audioUrl && !isRecording && <audio controls src={audioUrl} className="h-9 max-w-full" aria-label={`Prévia: ${title}`} />}
    </div>
  </section>
);

export const VoiceStudioModal: React.FC<VoiceStudioModalProps> = ({ isOpen, onClose, currentUser, geminiApiKey }) => {
  const studio = useVoiceStudio({ isOpen, currentUser, geminiApiKey });

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const canSave = Boolean(studio.sampleAudioBlob && studio.consentAudioBlob) && !studio.isSubmitting;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6 animate-fade-in">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="voice-studio-title"
        className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
      >
        <header className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <BrandTile size="md" />
            <div>
              <h2 id="voice-studio-title" className="text-base font-semibold text-slate-900 dark:text-zinc-50">
                Voz do Copiloto
              </h2>
              <p className="text-sm text-slate-500 dark:text-zinc-400">Grave sua voz para o Copiloto responder com ela nas conversas por voz.</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className={iconButton}>
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
          {studio.feedback && <FormAlert kind={studio.feedback.type}>{studio.feedback.message}</FormAlert>}

          {studio.savedVoiceId && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 dark:border-zinc-800">
              <p className="flex items-center gap-2 text-sm text-slate-800 dark:text-zinc-200">
                <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                Sua voz está ativa nas conversas por voz.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={studio.handleTestClonedVoice}
                  disabled={studio.isTesting}
                  className={`${secondaryButton} gap-1.5 border border-slate-300 disabled:opacity-50 dark:border-zinc-700`}
                >
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  {studio.isTesting ? 'Tocando…' : 'Ouvir'}
                </button>
                <button
                  type="button"
                  onClick={studio.handleRemoveVoice}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-rose-700 transition-colors hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Remover
                </button>
              </div>
            </div>
          )}

          <RecordStep
            step={1}
            title="Amostra de voz"
            hint="Grave de 15 a 30 segundos lendo o texto abaixo em tom natural."
            text={SAMPLE_TEXT}
            recordLabel="Gravar amostra"
            isRecording={studio.isRecordingSample}
            duration={studio.sampleDuration}
            audioUrl={studio.sampleAudioUrl}
            onStart={() => studio.startRecording('sample')}
            onStop={studio.stopRecording}
          />

          <RecordStep
            step={2}
            title="Consentimento"
            hint="Obrigatório. Leia a frase exatamente como está escrita, sem ruído ao fundo: o serviço de voz confere o texto."
            text={CONSENT_TEXT}
            recordLabel="Gravar consentimento"
            isRecording={studio.isRecordingConsent}
            duration={studio.consentDuration}
            audioUrl={studio.consentAudioUrl}
            onStart={() => studio.startRecording('consent')}
            onStop={studio.stopRecording}
          />
        </div>

        <footer className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-4 dark:border-zinc-800">
          <button type="button" onClick={onClose} className={secondaryButton}>
            Cancelar
          </button>
          <button type="button" onClick={studio.handleSaveVoice} disabled={!canSave} className={`${primaryButton} gap-2`}>
            {studio.isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {studio.isSubmitting ? 'Enviando…' : 'Salvar voz'}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
};
