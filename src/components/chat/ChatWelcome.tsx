import React from 'react';
import { FolderOpen, Handshake, HardHat, Tag } from 'lucide-react';
import { BrandTile } from './BrandMark';

const SUGGESTIONS = [
  { label: 'Objeções', icon: Handshake, prompt: 'Como contornar objeções comuns de preço ao apresentar o Certifica ERP?' },
  { label: 'Registro de marca', icon: Tag, prompt: 'Por que fazer registro de marca com o Certifica Registro?' },
  { label: 'Gestão de documentos', icon: FolderOpen, prompt: 'Que dores o Certifica GED resolve na gestão de documentos e contratos?' },
  { label: 'NR1 e SST', icon: HardHat, prompt: 'Quais são as principais mudanças nas novas normas da NR1 e SST?' },
];

interface ChatWelcomeProps {
  firstName?: string;
  onPick: (prompt: string) => void;
}

export const ChatWelcome: React.FC<ChatWelcomeProps> = ({ firstName, onPick }) => (
  <div className="my-auto py-6 animate-fade-in">
    <div className="flex items-center gap-3">
      <BrandTile size="lg" />
      <div>
        <p className="text-sm font-medium text-syngular-purple dark:text-violet-300">Syngular Copiloto</p>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl dark:text-zinc-50">
          {firstName ? `Olá, ${firstName}. Como posso ajudar?` : 'Como posso ajudar?'}
        </h1>
      </div>
    </div>
    <p className="mt-4 text-[15px] leading-7 text-slate-600 dark:text-zinc-400">
      Pergunte sobre certificados digitais, produtos Certifica+ e objeções de clientes, ou anexe o print ou o
      áudio que o cliente enviou.
    </p>

    <h2 className="mt-8 text-sm font-medium text-slate-600 dark:text-zinc-400">Comece por aqui</h2>
    <ul className="mt-3 grid gap-3 sm:grid-cols-2">
      {SUGGESTIONS.map(({ label, icon: Icon, prompt }) => (
        <li key={prompt} className="flex">
          <button
            type="button"
            onClick={() => onPick(prompt)}
            className="group flex w-full cursor-pointer flex-col items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-syngular-purple/40 hover:bg-syngular-purple-subtle dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-violet-400/40 dark:hover:bg-violet-500/10"
          >
            <span className="flex items-center gap-2">
              <span className="grid h-7 w-7 place-items-center rounded-md bg-syngular-purple-light text-syngular-purple dark:bg-violet-500/15 dark:text-violet-300">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-zinc-400">
                {label}
              </span>
            </span>
            <span className="text-[15px] leading-6 text-slate-800 group-hover:text-slate-950 dark:text-zinc-200 dark:group-hover:text-white">
              {prompt}
            </span>
          </button>
        </li>
      ))}
    </ul>
  </div>
);
