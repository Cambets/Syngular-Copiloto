import React, { useCallback, useState } from 'react';
import { History, LogOut, Moon, Plus, ShieldCheck, Sun, UserRound } from 'lucide-react';
import type { User } from '../contexts/AppContext';
import { useTheme } from '../contexts/ThemeContext';
import { useDismiss } from '../hooks/useDismiss';
import { menuItem, menuPanel } from './chat/styles';
import { BrandTile } from './chat/BrandMark';

interface AppHeaderProps {
  currentUser: User;
  pendingCount: number;
  isAdminMode: boolean;
  isHistoryOpen: boolean;
  onGoHome: () => void;
  onToggleHistory: () => void;
  onToggleAdmin: () => void;
  onOpenProfile: () => void;
  onLogout: () => void;
}

interface HeaderButtonProps {
  icon: React.ElementType;
  label: string;
  onClick: () => void;
  active?: boolean;
  badge?: number;
  title?: string;
}

const HeaderButton: React.FC<HeaderButtonProps> = ({ icon: Icon, label, onClick, active, badge, title }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    aria-pressed={active}
    title={title ?? label}
    className={`relative inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-sm font-medium transition-colors ${
      active
        ? 'bg-syngular-purple-subtle text-syngular-purple dark:bg-violet-500/10 dark:text-violet-300'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
    }`}
  >
    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
    <span className="hidden md:inline">{label}</span>
    {!!badge && (
      <span className="grid h-5 min-w-5 place-items-center rounded-full bg-rose-600 px-1.5 text-[11px] font-semibold text-white">
        {badge}
      </span>
    )}
  </button>
);

const UserMenu: React.FC<{ user: User; onOpenProfile: () => void; onLogout: () => void }> = ({
  user, onOpenProfile, onLogout,
}) => {
  const { theme, toggleTheme } = useTheme();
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
        aria-label="Menu da conta"
        aria-haspopup="menu"
        aria-expanded={open}
        className="ml-1 grid h-9 w-9 cursor-pointer place-items-center rounded-full bg-syngular-purple-light text-sm font-semibold text-syngular-purple-dark hover:bg-syngular-purple/20 dark:bg-violet-500/15 dark:text-violet-200 dark:hover:bg-violet-500/25"
      >
        {user.name.charAt(0).toUpperCase()}
      </button>
      {open && (
        <div role="menu" className={`${menuPanel} right-0 top-full mt-2`}>
          <div className="border-b border-slate-200 px-3 py-2.5 dark:border-zinc-800">
            <p className="truncate text-sm font-medium text-slate-900 dark:text-zinc-50">{user.name}</p>
            <p className="truncate text-xs text-slate-500 dark:text-zinc-400">{user.email}</p>
          </div>
          <div className="py-1">
            <button type="button" role="menuitem" className={menuItem} onClick={run(onOpenProfile)}>
              <UserRound className="h-4 w-4 text-slate-500 dark:text-zinc-400" aria-hidden="true" />
              Meu perfil
            </button>
            <button type="button" role="menuitem" className={menuItem} onClick={run(toggleTheme)}>
              {theme === 'light' ? (
                <Moon className="h-4 w-4 text-slate-500 dark:text-zinc-400" aria-hidden="true" />
              ) : (
                <Sun className="h-4 w-4 text-slate-500 dark:text-zinc-400" aria-hidden="true" />
              )}
              {theme === 'light' ? 'Tema escuro' : 'Tema claro'}
            </button>
          </div>
          <div className="border-t border-slate-200 py-1 dark:border-zinc-800">
            <button type="button" role="menuitem" className={menuItem} onClick={run(onLogout)}>
              <LogOut className="h-4 w-4 text-slate-500 dark:text-zinc-400" aria-hidden="true" />
              Sair
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const AppHeader: React.FC<AppHeaderProps> = (props) => {
  const isAdmin = props.currentUser.role === 'admin';
  return (
    <header className="z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 sm:px-6 dark:border-zinc-800 dark:bg-zinc-950">
      <button
        type="button"
        onClick={props.onGoHome}
        aria-label="Syngular Copiloto, voltar ao início"
        className="flex min-w-0 cursor-pointer items-center gap-2 rounded-md"
      >
        <BrandTile size="md" />
        <span className="text-base font-bold tracking-tight text-slate-900 dark:text-zinc-50">Syngular</span>
        <span className="text-sm text-slate-500 dark:text-zinc-400">Copiloto</span>
      </button>

      <nav className="flex items-center gap-0.5" aria-label="Ações">
        <HeaderButton icon={Plus} label="Nova conversa" onClick={props.onGoHome} />
        <HeaderButton
          icon={History}
          label="Histórico"
          title="Histórico (Ctrl+K)"
          onClick={props.onToggleHistory}
          active={props.isHistoryOpen}
        />
        {isAdmin && (
          <HeaderButton
            icon={ShieldCheck}
            label="Admin"
            onClick={props.onToggleAdmin}
            active={props.isAdminMode}
            badge={props.pendingCount}
          />
        )}
        <UserMenu user={props.currentUser} onOpenProfile={props.onOpenProfile} onLogout={props.onLogout} />
      </nav>
    </header>
  );
};
