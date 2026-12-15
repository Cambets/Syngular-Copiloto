import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { AdminKnowledgeHub } from './AdminKnowledgeHub';
import { iconButton } from './chat/styles';
import { UsersTab } from './admin/UsersTab';
import { LogsTab } from './admin/LogsTab';
import { SettingsTab } from './admin/SettingsTab';

interface AdminPanelProps {
  onBack: () => void;
}

type Tab = 'users' | 'kb' | 'chat_logs' | 'settings';

const Stat: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="rounded-xl border border-slate-200 px-3 py-3 sm:px-4 dark:border-zinc-800">
    <p className="text-xs text-slate-500 sm:text-sm dark:text-zinc-400">{label}</p>
    <p className="mt-1 text-lg font-semibold sm:text-2xl tracking-tight text-slate-900 dark:text-zinc-50">{value}</p>
  </div>
);

export const AdminPanel: React.FC<AdminPanelProps> = ({ onBack }) => {
  const { users, knowledgeBase, chatHistory } = useApp();
  const [activeTab, setActiveTab] = useState<Tab>('users');

  const approved = users.filter((u) => u.status === 'approved').length;
  const pending = users.filter((u) => u.status === 'pending').length;

  const tabs: { key: Tab; label: string; count?: number; highlight?: boolean }[] = [
    { key: 'users', label: 'Colaboradores', count: pending || undefined, highlight: pending > 0 },
    { key: 'kb', label: 'Conhecimento', count: knowledgeBase.length },
    { key: 'chat_logs', label: 'Conversas', count: chatHistory.length },
    { key: 'settings', label: 'Configurações' },
  ];

  return (
    <div className="w-full space-y-6 animate-fade-in">
      <header className="flex items-start gap-3">
        <button type="button" onClick={onBack} className={`${iconButton} -ml-2`} aria-label="Voltar ao chat">
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-zinc-50">Administração</h1>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-zinc-400">Colaboradores, base de conhecimento e configurações do Copiloto.</p>
        </div>
      </header>

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <Stat label="Aprovados" value={`${approved} de ${users.length}`} />
        <Stat label="Pendentes" value={pending} />
        <Stat label="Conversas" value={chatHistory.length} />
      </div>

      <nav className="flex gap-6 overflow-x-auto border-b border-slate-200 dark:border-zinc-800" aria-label="Seções da administração">
        {tabs.map((t) => {
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => setActiveTab(t.key)}
              className={`-mb-px inline-flex items-center gap-2 whitespace-nowrap border-b-2 pb-3 text-sm font-medium transition-colors cursor-pointer ${
                active
                  ? 'border-syngular-purple text-slate-900 dark:border-violet-400 dark:text-zinc-50'
                  : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              {t.label}
              {t.count !== undefined && (
                <span
                  className={`rounded-full px-1.5 text-xs ${
                    t.highlight
                      ? 'bg-syngular-purple-light text-syngular-purple dark:bg-violet-500/15 dark:text-violet-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400'
                  }`}
                >
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {activeTab === 'users' && <UsersTab />}
      {activeTab === 'kb' && <AdminKnowledgeHub />}
      {activeTab === 'chat_logs' && <LogsTab />}
      {activeTab === 'settings' && <SettingsTab />}
    </div>
  );
};
