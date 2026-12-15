import React, { useRef } from 'react';
import { ArrowUp, Mic, PhoneCall, Square, Volume2, X } from 'lucide-react';
import { ComposerMenu } from './ComposerMenu';
import { formatKb, readAsDataUrl, useAudioRecorder, type AudioAttachment } from './useAudioRecorder';
import { iconButton } from './styles';

interface ChatComposerProps {
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  isBusy: boolean;
  image: string | null;
  onImageChange: (dataUrl: string | null) => void;
  audio: AudioAttachment | null;
  onAudioChange: (audio: AudioAttachment | null) => void;
  isAdmin: boolean;
  rulesCount: number;
  onOpenRules: () => void;
  onOpenVoiceStudio: () => void;
  onOpenVoiceCall: () => void;
}

/**
 * Decide se uma tecla no campo de mensagem deve enviar a pergunta.
 * Retornar true envia (e impede a quebra de linha); false deixa a textarea agir normalmente.
 */
function shouldSendOnEnter(e: React.KeyboardEvent<HTMLTextAreaElement>): boolean {
  if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return false;
  if (e.ctrlKey || e.metaKey) return true;
  // No teclado virtual (toque), Enter quebra linha; o envio fica no botão
  return !window.matchMedia('(pointer: coarse)').matches;
}

const toAttachment = async (file: File, fallbackName: string): Promise<AudioAttachment> => ({
  dataUrl: await readAsDataUrl(file),
  name: file.name || fallbackName,
  mimeType: file.type || 'audio/mp3',
  size: formatKb(file.size),
});

const chipClass =
  'flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-2 pr-1 animate-fade-in ' +
  'dark:border-zinc-800 dark:bg-zinc-900';

const RemoveButton: React.FC<{ label: string; onClick: () => void }> = ({ label, onClick }) => (
  <button type="button" onClick={onClick} aria-label={label} className={`${iconButton} h-8 w-8`}>
    <X className="h-4 w-4" aria-hidden="true" />
  </button>
);

export const ChatComposer: React.FC<ChatComposerProps> = (props) => {
  const { textareaRef, value, onChange, onSend, isBusy, image, onImageChange, audio, onAudioChange } = props;
  const imageInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const recorder = useAudioRecorder(onAudioChange);

  const canSend = (!!value.trim() || !!image || !!audio) && !isBusy && !recorder.isRecording;

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onChange(e.target.value);
    const el = e.target;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (shouldSendOnEnter(e)) {
      e.preventDefault();
      if (canSend) onSend();
    }
  };

  // Colar print ou áudio direto da área de transferência (Ctrl+V)
  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const file = Array.from(e.clipboardData?.items ?? [])
      .find((item) => item.type.startsWith('image') || item.type.startsWith('audio'))
      ?.getAsFile();
    if (!file) return;
    e.preventDefault();
    if (file.type.startsWith('image')) onImageChange(await readAsDataUrl(file));
    else onAudioChange(await toAttachment(file, 'audio_colado.mp3'));
  };

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) onImageChange(await readAsDataUrl(file));
  };

  const handleAudioFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) onAudioChange(await toAttachment(file, 'audio.mp3'));
  };

  const minutes = Math.floor(recorder.duration / 60);
  const seconds = (recorder.duration % 60).toString().padStart(2, '0');

  return (
    <div className="shrink-0 border-t border-slate-200 bg-white px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mx-auto max-w-2xl">
        {(image || audio) && (
          <div className="mb-2 flex flex-wrap gap-2">
            {image && (
              <div className={chipClass}>
                <img src={image} alt="Print anexado" className="h-10 w-10 rounded-lg object-cover" />
                <span className="text-sm text-slate-700 dark:text-zinc-200">Print anexado</span>
                <RemoveButton label="Remover imagem" onClick={() => onImageChange(null)} />
              </div>
            )}
            {audio && (
              <div className={chipClass}>
                <Volume2 className="ml-1 h-4 w-4 shrink-0 text-slate-500 dark:text-zinc-400" aria-hidden="true" />
                <div className="min-w-0 max-w-[14rem] sm:max-w-xs">
                  <p className="truncate text-sm text-slate-700 dark:text-zinc-200">{audio.name}</p>
                  <audio controls src={audio.dataUrl} className="mt-1 block h-7 w-44 sm:w-56" />
                </div>
                <RemoveButton label="Remover áudio" onClick={() => onAudioChange(null)} />
              </div>
            )}
          </div>
        )}

        <input type="file" ref={imageInputRef} onChange={handleImageFile} accept="image/*" className="hidden" />
        <input
          type="file"
          ref={audioInputRef}
          onChange={handleAudioFile}
          accept="audio/*,.mp3,.ogg,.wav,.m4a,.aac,.webm,.opus"
          className="hidden"
        />

        <div className="flex items-end gap-1 rounded-2xl border border-slate-300 bg-white p-1.5 transition-colors focus-within:border-syngular-purple dark:border-zinc-700 dark:bg-zinc-900 dark:focus-within:border-violet-400">
          <ComposerMenu
            isAdmin={props.isAdmin}
            rulesCount={props.rulesCount}
            onPickImage={() => imageInputRef.current?.click()}
            onPickAudio={() => audioInputRef.current?.click()}
            onOpenRules={props.onOpenRules}
            onOpenVoiceStudio={props.onOpenVoiceStudio}
          />

          {recorder.isRecording ? (
            <div className="flex min-h-10 flex-1 items-center gap-2 px-2" role="status">
              <span className="h-2 w-2 rounded-full bg-rose-600 animate-pulse" aria-hidden="true" />
              <span className="text-sm text-slate-700 dark:text-zinc-200">Gravando</span>
              <span className="font-mono text-sm tabular-nums text-slate-500 dark:text-zinc-400">
                {minutes}:{seconds}
              </span>
              <button
                type="button"
                onClick={recorder.cancel}
                className="ml-auto h-8 cursor-pointer rounded-lg px-2.5 text-sm text-slate-600 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <textarea
              ref={textareaRef}
              rows={1}
              aria-label="Mensagem para o Copiloto"
              value={value}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              placeholder={audio ? 'Pergunta opcional sobre o áudio' : 'Escreva sua dúvida'}
              className="max-h-40 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-base leading-6 text-slate-900 placeholder:text-slate-500 focus:outline-hidden sm:text-[15px] dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />
          )}

          {recorder.isRecording ? (
            <button type="button" onClick={recorder.stop} className={iconButton} aria-label="Concluir gravação">
              <Square className="h-4 w-4 fill-current" aria-hidden="true" />
            </button>
          ) : (
            <button type="button" onClick={recorder.start} className={iconButton} aria-label="Gravar áudio do cliente">
              <Mic className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={props.onOpenVoiceCall}
            className={iconButton}
            aria-label="Conversa por voz"
            title="Conversa por voz com o Copiloto"
          >
            <PhoneCall className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onSend}
            disabled={!canSend}
            aria-label="Enviar mensagem"
            className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-xl bg-syngular-purple text-white transition-colors hover:bg-syngular-purple-hover disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500"
          >
            <ArrowUp className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
