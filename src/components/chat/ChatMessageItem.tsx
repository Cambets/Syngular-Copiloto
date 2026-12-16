import React, { useState } from 'react';
import { Check, Copy, MessageCircle, PenLine, Volume2, WifiOff } from 'lucide-react';
import type { ChatMessage } from '../../contexts/AppContext';
import { FormattedMessage } from './FormattedMessage';
import { toWhatsAppText } from './chatText';
import { textButton } from './styles';
import { BrandTile } from './BrandMark';

interface ChatMessageItemProps {
  message: ChatMessage;
  isAdmin: boolean;
  onCorrect: () => void;
  /** Primeira mensagem da conversa: sem linha separadora acima */
  isFirst?: boolean;
}

const AudioCard: React.FC<{ src: string; name?: string }> = ({ src, name }) => (
  <div className="w-full max-w-xs rounded-xl border border-slate-200 bg-white p-2.5 dark:border-zinc-800 dark:bg-zinc-900">
    <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-zinc-300">
      <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="truncate">{name || 'Áudio do cliente'}</span>
    </div>
    <audio controls src={src} className="h-8 w-full" preload="metadata" />
  </div>
);

/** Aviso de que a resposta veio das respostas fixas, sem a IA. */
const OfflineNotice: React.FC = () => (
  <div
    role="note"
    className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] leading-5 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
  >
    <WifiOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
    <p>
      <span className="font-semibold">Resposta de contingência.</span> O Copiloto ficou sem acesso à IA e respondeu com um
      texto pronto, que pode não tratar da sua pergunta. Confira antes de repassar ao cliente e tente de novo em instantes.
    </p>
  </div>
);

const Attachments: React.FC<{ message: ChatMessage }> = ({ message }) => (
  <>
    {message.image && (
      <img
        src={message.image}
        alt="Print anexado"
        className="max-h-56 max-w-[16rem] rounded-xl border border-slate-200 bg-slate-50 object-contain dark:border-zinc-800 dark:bg-zinc-900"
      />
    )}
    {message.audio && <AudioCard src={message.audio} name={message.audioName} />}
  </>
);

export const ChatMessageItem: React.FC<ChatMessageItemProps> = ({ message, isAdmin, onCorrect, isFirst }) => {
  const [copied, setCopied] = useState<'text' | 'zap' | null>(null);

  const copy = (kind: 'text' | 'zap') => {
    const value = kind === 'zap' ? toWhatsAppText(message.text) : message.text;
    navigator.clipboard.writeText(value);
    setCopied(kind);
    setTimeout(() => setCopied(null), 2000);
  };

  if (message.sender === 'user') {
    return (
      <div
        className={`flex flex-col items-end gap-2 animate-fade-in ${isFirst ? '' : 'border-t border-slate-200/70 pt-8 dark:border-zinc-800/70'}`}
      >
        <Attachments message={message} />
        {message.text && (
          <div
            title={message.timestamp}
            className="max-w-[85%] select-text whitespace-pre-wrap rounded-2xl bg-slate-100 px-4 py-2.5 text-[15px] leading-6 text-slate-900 dark:bg-zinc-800 dark:text-zinc-100"
          >
            {message.text}
          </div>
        )}
      </div>
    );
  }

  if (!message.text && !message.image && !message.audio) return null;

  return (
    <div className="animate-fade-in">
      <div className="mb-2 flex items-center gap-2">
        <BrandTile size="sm" />
        <span className="text-xs font-semibold text-syngular-purple dark:text-violet-300">Copiloto</span>
      </div>
      <div className="flex flex-col items-start gap-2">
        <Attachments message={message} />
      </div>
      <div className="select-text text-[15px] leading-7 text-slate-800 dark:text-zinc-200">
        <FormattedMessage text={message.text} />
      </div>
      {message.offline && <OfflineNotice />}
      <div className="mt-2 -ml-2 flex flex-wrap items-center gap-0.5">
        <span className="px-2 text-xs tabular-nums text-slate-500 dark:text-zinc-400">{message.timestamp}</span>
        <button type="button" onClick={() => copy('text')} className={textButton}>
          {copied === 'text' ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          <span>{copied === 'text' ? 'Copiado' : 'Copiar'}</span>
        </button>
        <button
          type="button"
          onClick={() => copy('zap')}
          className={textButton}
          title="Copiar formatado para colar no WhatsApp"
        >
          {copied === 'zap' ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />}
          <span>{copied === 'zap' ? 'Copiado' : 'WhatsApp'}</span>
        </button>
        {isAdmin && (
          <button type="button" onClick={onCorrect} className={textButton} title="Ensinar uma correção para esta resposta">
            <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Corrigir</span>
          </button>
        )}
      </div>
    </div>
  );
};
