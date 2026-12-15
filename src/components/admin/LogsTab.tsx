import React from 'react';
import { useApp } from '../../contexts/AppContext';

export const LogsTab: React.FC = () => {
  const { chatHistory } = useApp();

  if (chatHistory.length === 0) {
    return (
      <p className="rounded-xl border border-slate-200 px-4 py-10 text-center text-sm text-slate-500 dark:border-zinc-800 dark:text-zinc-400">
        Nenhuma conversa registrada ainda.
      </p>
    );
  }

  return (
    <ul className="space-y-3">
      {chatHistory.map((s) => (
        <li key={s.id} className="rounded-xl border border-slate-200 dark:border-zinc-800">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5 text-sm dark:border-zinc-800">
            <span className="font-medium text-slate-900 dark:text-zinc-100">{s.userEmail}</span>
            <span className="text-slate-500 dark:text-zinc-400">
              {new Date(s.timestamp).toLocaleString('pt-BR')} · {s.messages.length} mensagens
            </span>
          </div>
          <div className="max-h-48 space-y-1.5 overflow-y-auto px-4 py-3 text-sm">
            {s.messages.map((m) => (
              <p key={m.id} className="text-slate-600 dark:text-zinc-300">
                <span className="font-medium text-slate-900 dark:text-zinc-100">{m.sender === 'user' ? 'Colaborador' : 'Copiloto'}:</span>{' '}
                {m.text}
              </p>
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
};
