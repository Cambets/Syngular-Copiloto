import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import type { CustomRule } from '../../contexts/AppContext';
import { iconButton } from './styles';

interface RulesModalProps {
  isOpen: boolean;
  onClose: () => void;
  rules: CustomRule[];
  onAdd: (rule: string) => void;
  onDelete: (id: string) => void;
}

/** Memória da IA: regras ensinadas pela equipe, com prioridade sobre as respostas padrão. */
export const RulesModal: React.FC<RulesModalProps> = ({ isOpen, onClose, rules, onAdd, onDelete }) => {
  const [draft, setDraft] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const save = () => {
    if (!draft.trim()) return;
    onAdd(draft.trim());
    setDraft('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-fade-in" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="rules-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 p-5 dark:border-zinc-800">
          <div>
            <h2 id="rules-modal-title" className="text-base font-semibold text-slate-900 dark:text-zinc-50">
              Memória da IA
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
              Regras ensinadas pela equipe. Elas têm prioridade sobre as respostas padrão.
            </p>
          </div>
          <button type="button" onClick={onClose} className={`${iconButton} -mr-2 -mt-2`} aria-label="Fechar memória">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <div>
            <label htmlFor="new-rule-input" className="text-sm font-medium text-slate-800 dark:text-zinc-200">
              Nova regra
            </label>
            <div className="mt-2 flex gap-2">
              <input
                id="new-rule-input"
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && save()}
                placeholder="Ex.: No RJ, a alíquota interna padrão de ICMS é 20%"
                className="h-10 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-base text-slate-900 placeholder:text-slate-500 focus:border-syngular-purple focus:outline-hidden sm:text-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
              />
              <button
                type="button"
                onClick={save}
                disabled={!draft.trim()}
                className="h-10 shrink-0 cursor-pointer rounded-lg bg-syngular-purple px-4 text-sm font-medium text-white hover:bg-syngular-purple-hover disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500"
              >
                Salvar
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-zinc-400">
              Também dá para ensinar direto no chat com <code className="font-mono">/corrigir sua regra</code>.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-medium text-slate-800 dark:text-zinc-200">Regras ativas ({rules.length})</h3>
            {rules.length === 0 ? (
              <p className="mt-2 rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-zinc-700 dark:text-zinc-400">
                Nenhuma regra gravada ainda.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-zinc-800 dark:border-zinc-800">
                {rules.map((rule) => (
                  <li key={rule.id} className="flex items-start justify-between gap-3 p-3">
                    <div className="min-w-0">
                      <p className="select-text text-sm leading-6 text-slate-800 dark:text-zinc-100">{rule.rule}</p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                        {rule.createdBy || 'Equipe'} · {new Date(rule.createdAt).toLocaleDateString('pt-BR')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDelete(rule.id)}
                      className={`${iconButton} hover:text-rose-600 dark:hover:text-rose-400`}
                      aria-label="Remover esta regra"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
