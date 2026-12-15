import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { Product } from '../../contexts/AppContext';
import { iconButton } from '../chat/styles';
import { TextField, inputClass, labelClass, primaryButton, secondaryButton } from '../ui/fields';
import { CATEGORIES, CATEGORY_LABEL, type Category } from './categories';
import { Keywords, Objections } from './KnowledgeList';

interface ReviewModalProps {
  product: Product;
  onChange: (product: Product) => void;
  onDiscard: () => void;
  onConfirm: () => void;
}

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="space-y-2">
    <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">{title}</h3>
    {children}
  </section>
);

const KeywordEditor: React.FC<{ keywords: string[]; onChange: (k: string[]) => void }> = ({ keywords, onChange }) => {
  const [draft, setDraft] = useState('');
  const add = () => {
    const k = draft.trim().toLowerCase();
    if (k && !keywords.includes(k)) onChange([...keywords, k]);
    setDraft('');
  };
  return (
    <div>
      <label htmlFor="review-keyword" className={labelClass}>
        Palavras-chave
      </label>
      <ul className="mt-1.5 flex flex-wrap gap-1.5">
        {keywords.map((k, i) => (
          <li key={i} className="inline-flex items-center gap-1 rounded-md bg-slate-100 py-0.5 pl-2 pr-1 text-xs text-slate-700 dark:bg-zinc-800 dark:text-zinc-300">
            {k}
            <button
              type="button"
              onClick={() => onChange(keywords.filter((_, idx) => idx !== i))}
              className="grid h-5 w-5 place-items-center rounded text-slate-500 hover:text-rose-600 cursor-pointer"
              aria-label={`Remover palavra-chave ${k}`}
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex gap-2">
        <input
          id="review-keyword"
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          placeholder="Nova palavra-chave"
          className={inputClass}
        />
        <button type="button" onClick={add} className={`${secondaryButton} border border-slate-300 dark:border-zinc-700`}>
          Adicionar
        </button>
      </div>
    </div>
  );
};

const EditForm: React.FC<{ product: Product; onChange: (p: Product) => void }> = ({ product, onChange }) => (
  <div className="space-y-4">
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <TextField id="review-name" label="Nome" type="text" value={product.name} onChange={(name) => onChange({ ...product, name })} />
      <div>
        <label htmlFor="review-category" className={labelClass}>
          Categoria
        </label>
        <select
          id="review-category"
          value={product.category}
          onChange={(e) => onChange({ ...product, category: e.target.value as Category })}
          className={`mt-1.5 ${inputClass}`}
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABEL[c]}
            </option>
          ))}
        </select>
      </div>
    </div>
    <TextField id="review-pitch" label="Resumo comercial" type="text" value={product.pitch} onChange={(pitch) => onChange({ ...product, pitch })} />
    <div>
      <label htmlFor="review-description" className={labelClass}>
        Descrição e regras
      </label>
      <textarea
        id="review-description"
        rows={6}
        value={product.description}
        onChange={(e) => onChange({ ...product, description: e.target.value })}
        className={`mt-1.5 resize-y ${inputClass}`}
      />
    </div>
    <KeywordEditor keywords={product.keywords} onChange={(keywords) => onChange({ ...product, keywords })} />
  </div>
);

const Summary: React.FC<{ product: Product }> = ({ product }) => (
  <div className="space-y-5">
    <div>
      <p className="text-xs text-slate-500 dark:text-zinc-400">{CATEGORY_LABEL[product.category] ?? product.category}</p>
      <p className="mt-0.5 text-base font-semibold text-slate-900 dark:text-zinc-50">{product.name}</p>
    </div>
    <Section title="Resumo comercial">
      <p className="text-sm text-slate-700 dark:text-zinc-300">{product.pitch}</p>
    </Section>
    <Section title="Descrição e regras">
      <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-zinc-300">{product.description}</p>
    </Section>
    <Section title={`Dúvidas e objeções (${product.objections?.length ?? 0})`}>
      <Objections items={product.objections ?? []} />
    </Section>
    <Section title="Palavras-chave">
      <Keywords items={product.keywords ?? []} />
    </Section>
  </div>
);

export const ReviewModal: React.FC<ReviewModalProps> = ({ product, onChange, onDiscard, onConfirm }) => {
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDiscard();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onDiscard]);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-fade-in">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-title"
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 p-5 dark:border-zinc-800">
          <div>
            <h2 id="review-title" className="text-base font-semibold text-slate-900 dark:text-zinc-50">
              Revisar antes de salvar
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
              Confira o que o Copiloto entendeu do material. Protocolo {product.protocolNumber}.
            </p>
          </div>
          <button type="button" onClick={onDiscard} className={`${iconButton} -mr-2 -mt-2`} aria-label="Fechar revisão sem salvar">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {isEditing ? <EditForm product={product} onChange={onChange} /> : <Summary product={product} />}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 p-4 dark:border-zinc-800">
          <button type="button" onClick={onDiscard} className={secondaryButton}>
            Descartar
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={() => setIsEditing((v) => !v)} className={`${secondaryButton} border border-slate-300 dark:border-zinc-700`}>
              {isEditing ? 'Ver resumo' : 'Editar'}
            </button>
            <button type="button" onClick={onConfirm} className={primaryButton}>
              Salvar na base
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};
