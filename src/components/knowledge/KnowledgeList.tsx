import React, { useState } from 'react';
import { ChevronDown, Search, Trash2 } from 'lucide-react';
import type { Product } from '../../contexts/AppContext';
import { inputClass } from '../ui/fields';
import { CATEGORIES, CATEGORY_LABEL, type Category } from './categories';

const iconAction =
  'grid h-8 w-8 place-items-center rounded-md text-slate-500 transition-colors cursor-pointer ' +
  'hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100';

export const Objections: React.FC<{ items: Product['objections'] }> = ({ items }) =>
  items.length === 0 ? (
    <p className="text-sm text-slate-500 dark:text-zinc-400">Nenhuma objeção cadastrada.</p>
  ) : (
    <ul className="space-y-3">
      {items.map((o, i) => (
        <li key={i} className="text-sm">
          <p className="font-medium text-slate-900 dark:text-zinc-100">{o.question}</p>
          <p className="mt-0.5 text-slate-600 dark:text-zinc-300">{o.answer}</p>
        </li>
      ))}
    </ul>
  );

export const Keywords: React.FC<{ items: string[] }> = ({ items }) => (
  <ul className="flex flex-wrap gap-1.5" aria-label="Palavras-chave">
    {items.map((k, i) => (
      <li key={i} className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-zinc-800 dark:text-zinc-300">
        {k}
      </li>
    ))}
  </ul>
);

const KnowledgeItem: React.FC<{ item: Product; expanded: boolean; onToggle: () => void; onDelete: () => void }> = ({
  item,
  expanded,
  onToggle,
  onDelete,
}) => (
  <li className="rounded-xl border border-slate-200 p-4 dark:border-zinc-800">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 className="font-medium text-slate-900 dark:text-zinc-100">{item.name}</h3>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
          {CATEGORY_LABEL[item.category] ?? item.category}
          {item.protocolNumber && ` · ${item.protocolNumber}`}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          onClick={onToggle}
          className={iconAction}
          aria-expanded={expanded}
          aria-label={expanded ? `Recolher ${item.name}` : `Ver objeções de ${item.name}`}
        >
          <ChevronDown className={`h-4 w-4 transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          className={`${iconAction} hover:text-rose-600 dark:hover:text-rose-400`}
          aria-label={`Remover ${item.name} da base`}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>

    {item.pitch && <p className="mt-3 text-sm font-medium text-slate-800 dark:text-zinc-200">{item.pitch}</p>}
    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-600 dark:text-zinc-300">{item.description}</p>
    {item.keywords?.length > 0 && (
      <div className="mt-3">
        <Keywords items={item.keywords} />
      </div>
    )}

    {expanded && (
      <div className="mt-4 space-y-3 border-t border-slate-200 pt-4 dark:border-zinc-800">
        <h4 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Dúvidas e objeções ({item.objections?.length ?? 0})</h4>
        <Objections items={item.objections ?? []} />
        {item.registeredAt && (
          <p className="text-xs text-slate-500 dark:text-zinc-500">
            Registrado em {item.registeredAt} por {item.registeredBy || 'Administrador'}
          </p>
        )}
      </div>
    )}
  </li>
);

interface KnowledgeListProps {
  items: Product[];
  expandedId: string | null;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}

export const KnowledgeList: React.FC<KnowledgeListProps> = ({ items, expandedId, onToggle, onDelete }) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<Category | 'all'>('all');

  const term = search.trim().toLowerCase();
  const visible = items.filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (!term) return true;
    return [item.name, item.description, item.pitch, item.protocolNumber ?? '', ...(item.keywords ?? [])].some((v) =>
      v.toLowerCase().includes(term),
    );
  });

  const chip = (active: boolean) =>
    `whitespace-nowrap rounded-full border px-3 py-1 text-sm transition-colors cursor-pointer ${
      active
        ? 'border-syngular-purple bg-syngular-purple-subtle text-syngular-purple dark:border-violet-400 dark:bg-violet-500/10 dark:text-violet-300'
        : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100'
    }`;

  return (
    <section className="space-y-4" aria-labelledby="kb-list-title">
      <div>
        <h2 id="kb-list-title" className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
          Base de conhecimento <span className="font-normal text-slate-500 dark:text-zinc-400">({items.length})</span>
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">Itens que o Copiloto usa para responder.</p>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input
          type="search"
          aria-label="Buscar na base"
          placeholder="Buscar por nome, protocolo ou palavra-chave"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={`${inputClass} pl-9`}
        />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filtrar por categoria">
        <button type="button" aria-pressed={category === 'all'} onClick={() => setCategory('all')} className={chip(category === 'all')}>
          Todas
        </button>
        {CATEGORIES.map((c) => (
          <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={chip(category === c)}>
            {CATEGORY_LABEL[c]}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="rounded-xl border border-slate-200 px-4 py-10 text-center text-sm text-slate-500 dark:border-zinc-800 dark:text-zinc-400">
          Nenhum item encontrado.
        </p>
      ) : (
        <ul className="space-y-3">
          {visible.map((item) => (
            <KnowledgeItem
              key={item.id}
              item={item}
              expanded={expandedId === item.id}
              onToggle={() => onToggle(item.id)}
              onDelete={() => onDelete(item.id)}
            />
          ))}
        </ul>
      )}
    </section>
  );
};
