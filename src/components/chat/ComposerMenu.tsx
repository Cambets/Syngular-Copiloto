import React, { useCallback, useState } from 'react';
import { Brain, FileAudio, Image as ImageIcon, Mic, Plus } from 'lucide-react';
import { useDismiss } from '../../hooks/useDismiss';
import { iconButton, menuItem, menuPanel } from './styles';

interface ComposerMenuProps {
  isAdmin: boolean;
  rulesCount: number;
  onPickImage: () => void;
  onPickAudio: () => void;
  onOpenRules: () => void;
  onOpenVoiceStudio: () => void;
}

/** Menu "+" do campo de digitação: anexos e, para admins, memória e voz oficial. */
export const ComposerMenu: React.FC<ComposerMenuProps> = ({
  isAdmin, rulesCount, onPickImage, onPickAudio, onOpenRules, onOpenVoiceStudio,
}) => {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);

  const run = (action: () => void) => () => {
    setOpen(false);
    action();
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={iconButton}
        aria-label="Anexar e mais opções"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Plus className="h-5 w-5" aria-hidden="true" />
      </button>

      {open && (
        <div role="menu" className={`${menuPanel} bottom-full left-0 mb-2`}>
          <button type="button" role="menuitem" className={menuItem} onClick={run(onPickImage)}>
            <ImageIcon className="h-4 w-4 text-slate-500 dark:text-zinc-400" aria-hidden="true" />
            Imagem ou print
          </button>
          <button type="button" role="menuitem" className={menuItem} onClick={run(onPickAudio)}>
            <FileAudio className="h-4 w-4 text-slate-500 dark:text-zinc-400" aria-hidden="true" />
            Arquivo de áudio
          </button>
          {isAdmin && (
            <>
              <div className="my-1 border-t border-slate-200 dark:border-zinc-800" role="separator" />
              <button type="button" role="menuitem" className={menuItem} onClick={run(onOpenRules)}>
                <Brain className="h-4 w-4 text-slate-500 dark:text-zinc-400" aria-hidden="true" />
                <span className="flex-1">Memória da IA</span>
                <span className="text-xs tabular-nums text-slate-500 dark:text-zinc-400">{rulesCount}</span>
              </button>
              <button type="button" role="menuitem" className={menuItem} onClick={run(onOpenVoiceStudio)}>
                <Mic className="h-4 w-4 text-slate-500 dark:text-zinc-400" aria-hidden="true" />
                Gravar minha voz
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};
