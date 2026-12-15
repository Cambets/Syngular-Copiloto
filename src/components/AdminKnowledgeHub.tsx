import React, { useState } from 'react';
import { useApp, type Product } from '../contexts/AppContext';
import { FormAlert } from './ui/fields';
import { KnowledgeIngest } from './knowledge/KnowledgeIngest';
import { KnowledgeList } from './knowledge/KnowledgeList';
import { ReviewModal } from './knowledge/ReviewModal';

export const AdminKnowledgeHub: React.FC = () => {
  const { knowledgeBase, addOrUpdateProduct, deleteProduct } = useApp();
  const [pending, setPending] = useState<Product | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  // Trocar a chave recria o formulário de entrada, limpando texto e anexo depois de salvar.
  const [ingestKey, setIngestKey] = useState(0);

  const confirm = () => {
    if (!pending) return;
    addOrUpdateProduct(pending);
    setExpandedId(pending.id);
    setSuccess(`Salvo na base com o protocolo ${pending.protocolNumber}.`);
    setTimeout(() => setSuccess(null), 5000);
    setPending(null);
    setIngestKey((k) => k + 1);
  };

  const remove = (id: string) => {
    const item = knowledgeBase.find((p) => p.id === id);
    if (window.confirm(`Remover "${item?.name ?? 'este item'}" da base de conhecimento?`)) deleteProduct(id);
  };

  return (
    <div className="space-y-6">
      {success && <FormAlert kind="success">{success}</FormAlert>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-4">
            <KnowledgeIngest key={ingestKey} onExtracted={setPending} />
          </div>
        </div>
        <div className="lg:col-span-7">
          <KnowledgeList
            items={knowledgeBase}
            expandedId={expandedId}
            onToggle={(id) => setExpandedId((cur) => (cur === id ? null : id))}
            onDelete={remove}
          />
        </div>
      </div>

      {pending && <ReviewModal product={pending} onChange={setPending} onDiscard={() => setPending(null)} onConfirm={confirm} />}
    </div>
  );
};
