import React from 'react';
import { ArrowUpRight } from 'lucide-react';

const SUGGESTIONS = [
  'Como contornar objeções comuns de preço ao apresentar o Certifica ERP?',
  'Por que fazer registro de marca com o Certifica Registro?',
  'Que dores o Certifica GED resolve na gestão de documentos e contratos?',
  'Quais são as principais mudanças nas novas normas da NR1 e SST?',
];

interface ChatWelcomeProps {
  firstName?: string;
  onPick: (prompt: string) => void;
}

export const ChatWelcome: React.FC<ChatWelcomeProps> = ({ firstName, onPick }) => (
  <div className="pt-4 sm:pt-12 animate-fade-in">
    <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-zinc-50">
      {firstName ? `Como posso ajudar, ${firstName}?` : 'Como posso ajudar?'}
    </h1>
    <p className="mt-3 max-w-xl text-[15px] leading-7 text-slate-600 dark:text-zinc-400">
      Tire dúvidas sobre certificados digitais, produtos Certifica+ e objeções de clientes. Você também pode
      anexar o print ou o áudio que o cliente enviou.
    </p>

    <h2 className="mt-10 text-sm font-medium text-slate-500 dark:text-zinc-400">Sugestões</h2>
    <ul className="mt-2 divide-y divide-slate-200 border-y border-slate-200 dark:divide-zinc-800 dark:border-zinc-800">
      {SUGGESTIONS.map((prompt) => (
        <li key={prompt}>
          <button
            type="button"
            onClick={() => onPick(prompt)}
            className="group flex w-full cursor-pointer items-center justify-between gap-4 py-3.5 text-left text-[15px] leading-6 text-slate-700 transition-colors hover:text-slate-950 dark:text-zinc-300 dark:hover:text-white"
          >
            <span>{prompt}</span>
            <ArrowUpRight
              className="h-4 w-4 shrink-0 text-slate-400 transition-colors group-hover:text-syngular-purple dark:text-zinc-500 dark:group-hover:text-violet-400"
              aria-hidden="true"
            />
          </button>
        </li>
      ))}
    </ul>
  </div>
);
