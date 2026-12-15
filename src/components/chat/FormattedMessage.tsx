import React from 'react';

/** Renderiza a resposta do assistente: títulos viram negrito, **texto** vira <strong>. */
export const FormattedMessage: React.FC<{ text: string }> = ({ text }) => {
  if (!text) return null;

  const cleaned = text
    .replace(/^#{1,6}\s+(\d+\..+)$/gm, '$1')
    .replace(/^#{1,6}\s+(.+)$/gm, '**$1**')
    .replace(/\$\$/g, '')
    .replace(/---{2,}/g, '');

  return (
    <div className="space-y-2">
      {cleaned.split('\n').map((line, lineIdx) => {
        if (!line.trim()) return <div key={lineIdx} className="h-1" aria-hidden="true" />;
        // **negrito** e *ênfase* (o asterisco simples aparecia cru na tela)
        const parts = line.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g);
        return (
          <p key={lineIdx}>
            {parts.map((part, pIdx) => {
              if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) {
                return (
                  <strong key={pIdx} className="font-semibold text-slate-900 dark:text-white">
                    {part.slice(2, -2)}
                  </strong>
                );
              }
              if (part.length > 2 && part.startsWith('*') && part.endsWith('*')) {
                return <em key={pIdx} className="font-medium not-italic text-slate-900 dark:text-white">{part.slice(1, -1)}</em>;
              }
              return <span key={pIdx}>{part}</span>;
            })}
          </p>
        );
      })}
    </div>
  );
};
