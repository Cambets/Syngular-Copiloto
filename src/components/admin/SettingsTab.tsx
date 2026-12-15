import React, { useState } from 'react';
import { useApp } from '../../contexts/AppContext';
import { VoiceStudioModal } from '../voice-studio-modal';
import { secondaryButton } from '../ui/fields';

export const SettingsTab: React.FC = () => {
  const { currentUser } = useApp();
  const [isVoiceStudioOpen, setIsVoiceStudioOpen] = useState(false);

  return (
    <div className="max-w-xl">
      <section className="rounded-xl border border-slate-200 p-5 dark:border-zinc-800">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Voz do Copiloto</h3>
        <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
          Grave de 20 a 30 segundos da sua fala para o Copiloto responder com o seu timbre na conversa por voz. Quem usa o
          app só ouve a voz; os controles de gravação ficam aqui.
        </p>
        <button type="button" onClick={() => setIsVoiceStudioOpen(true)} className={`${secondaryButton} mt-4 border border-slate-300 dark:border-zinc-700`}>
          Gerenciar voz
        </button>
      </section>

      <VoiceStudioModal
        isOpen={isVoiceStudioOpen}
        onClose={() => setIsVoiceStudioOpen(false)}
        currentUser={currentUser ? { name: currentUser.name, email: currentUser.email } : undefined}
      />
    </div>
  );
};
