import React, { useRef, useState } from 'react';
import { FileText, Image as ImageIcon, Loader2, Upload, X } from 'lucide-react';
import { useApp, type Product } from '../../contexts/AppContext';
import { extractProductFromRawContent } from '../../lib/knowledgeExtractor';
import { FormAlert, inputClass, labelClass, primaryButton } from '../ui/fields';
import { newProtocol } from './categories';

interface Attachment {
  name: string;
  type: 'text' | 'image' | 'document';
  content?: string;
  base64?: string;
}

const TEXT_EXT = ['.txt', '.md', '.json', '.csv'];
const DOC_EXT = ['.ppt', '.pptx', '.pdf', '.docx'];

interface KnowledgeIngestProps {
  onExtracted: (product: Product) => void;
}

export const KnowledgeIngest: React.FC<KnowledgeIngestProps> = ({ onExtracted }) => {
  const { knowledgeBase, currentUser } = useApp();
  const [rawText, setRawText] = useState('');
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = (file: File) => {
    setError('');
    const name = file.name.toLowerCase();
    const reader = new FileReader();

    if (TEXT_EXT.some((ext) => name.endsWith(ext))) {
      reader.onload = (e) => {
        const content = e.target?.result as string;
        setAttachment({ name: file.name, type: 'text', content });
        if (!rawText.trim()) setRawText(content);
      };
      reader.readAsText(file);
    } else if (file.type.startsWith('image/')) {
      reader.onload = (e) => {
        const result = e.target?.result as string;
        setAttachment({ name: file.name, type: 'image', base64: result.split(',')[1] });
      };
      reader.readAsDataURL(file);
    } else if (DOC_EXT.some((ext) => name.endsWith(ext))) {
      reader.onload = (e) => {
        const result = e.target?.result as string;
        const clean = result.replace(/[^\x20-\x7E\xC0-\xFF\n\r\t]/g, ' ').replace(/\s+/g, ' ');
        setAttachment({ name: file.name, type: 'document', content: clean });
        if (!rawText.trim()) setRawText(clean.substring(0, 4000));
      };
      reader.readAsText(file);
    } else {
      setError('Formato não suportado. Envie imagem, PDF, PowerPoint, Word, .txt, .md, .json ou .csv.');
    }
  };

  const process = async () => {
    if ((!rawText.trim() && !attachment) || isProcessing) return;
    setIsProcessing(true);
    setError('');
    try {
      const image = attachment?.type === 'image' && attachment.base64 ? { data: attachment.base64, mimeType: 'image/jpeg' } : undefined;
      const text = rawText.trim() || attachment?.content || '';
      const extracted = await extractProductFromRawContent(text, image, undefined, knowledgeBase);
      if (extracted?.name) {
        onExtracted({
          ...extracted,
          id: extracted.id || `kb-${Date.now()}`,
          ...newProtocol(),
          registeredBy: currentUser?.name || currentUser?.email || 'Administrador',
        });
      } else {
        setError('Não foi possível organizar o material. Tente acrescentar mais detalhes no texto.');
      }
    } catch {
      setError('Não foi possível analisar o conteúdo agora. Tente novamente.');
    } finally {
      setIsProcessing(false);
    }
  };

  const empty = !rawText.trim() && !attachment;

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 p-5 dark:border-zinc-800" aria-labelledby="kb-ingest-title">
      <div>
        <h2 id="kb-ingest-title" className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
          Adicionar conhecimento
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
          Envie um arquivo ou cole o texto. O Copiloto organiza o conteúdo e você revisa antes de salvar.
        </p>
      </div>

      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (e.dataTransfer.files?.[0]) handleFile(e.dataTransfer.files[0]);
        }}
        className={`flex w-full flex-col items-center rounded-lg border border-dashed px-4 py-5 text-center transition-colors cursor-pointer ${
          isDragging
            ? 'border-syngular-purple bg-syngular-purple-subtle dark:border-violet-400 dark:bg-violet-500/10'
            : 'border-slate-300 hover:border-slate-400 dark:border-zinc-700 dark:hover:border-zinc-500'
        }`}
      >
        <Upload className="h-5 w-5 text-slate-500 dark:text-zinc-400" aria-hidden="true" />
        <span className="mt-2 text-sm font-medium text-slate-800 dark:text-zinc-200">Arraste um arquivo ou clique para escolher</span>
        <span className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">PDF, PowerPoint, Word, imagem ou texto</span>
      </button>
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
        accept=".txt,.md,.json,.csv,.pdf,.ppt,.pptx,.docx,image/*"
      />

      {attachment && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 dark:border-zinc-800">
          <span className="flex min-w-0 items-center gap-2 text-sm text-slate-800 dark:text-zinc-200">
            {attachment.type === 'image' ? (
              <ImageIcon className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
            ) : (
              <FileText className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
            )}
            <span className="truncate">{attachment.name}</span>
          </span>
          <button
            type="button"
            onClick={() => setAttachment(null)}
            className="grid h-7 w-7 place-items-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
            aria-label={`Remover ${attachment.name}`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <div>
        <label htmlFor="kb-raw-text" className={labelClass}>
          Texto
        </label>
        <textarea
          id="kb-raw-text"
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          rows={6}
          placeholder="Manual, comunicado, regra nova, argumento comercial ou tabela"
          className={`mt-1.5 resize-y ${inputClass}`}
        />
      </div>

      {error && <FormAlert kind="error">{error}</FormAlert>}

      <button type="button" onClick={process} disabled={isProcessing || empty} className={`${primaryButton} w-full disabled:cursor-not-allowed`}>
        {isProcessing && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {isProcessing ? 'Analisando…' : 'Analisar conteúdo'}
      </button>
    </section>
  );
};
