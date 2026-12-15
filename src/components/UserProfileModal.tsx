import React, { useEffect, useState } from 'react';
import { AlertCircle, Check, Eye, EyeOff, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { iconButton } from './chat/styles';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-10 text-base text-slate-900 transition-colors ' +
  'placeholder:text-slate-400 focus:border-syngular-purple focus:outline-none focus:ring-2 focus:ring-syngular-purple/20 sm:text-sm ' +
  'dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-violet-400 dark:focus:ring-violet-400/20';

interface PasswordFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  hint?: string;
}

const PasswordField: React.FC<PasswordFieldProps> = ({ id, label, value, onChange, autoComplete, hint }) => {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-slate-800 dark:text-zinc-200">
        {label}
      </label>
      <div className="relative mt-1.5">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          required
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className={inputClass}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute right-1 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-md text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100 cursor-pointer"
          aria-label={`${visible ? 'Ocultar' : 'Mostrar'} campo ${label.toLowerCase()}`}
        >
          {visible ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
        </button>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
          {hint}
        </p>
      )}
    </div>
  );
};

const InfoRow: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex items-center justify-between gap-4 py-2.5">
    <dt className="text-sm text-slate-500 dark:text-zinc-400">{label}</dt>
    <dd className="min-w-0 truncate text-sm font-medium text-slate-900 dark:text-zinc-100">{children}</dd>
  </div>
);

function validate(current: string, next: string, confirm: string): string | null {
  if (!current) return 'Informe sua senha atual.';
  if (next.length < 4) return 'A nova senha deve ter no mínimo 4 caracteres.';
  if (next !== confirm) return 'A confirmação não confere com a nova senha.';
  if (current === next) return 'A nova senha deve ser diferente da atual.';
  return null;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({ isOpen, onClose }) => {
  const { currentUser, changeCurrentUserPassword } = useApp();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen || !currentUser) return null;

  const roleLabel = currentUser.role === 'admin' ? 'Administrador' : currentUser.department || 'Consultor / Parceiro';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const invalid = validate(currentPassword, newPassword, confirmPassword);
    if (invalid) {
      setErrorMessage(invalid);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await changeCurrentUserPassword(currentPassword, newPassword);
      if (res.success) {
        setSuccessMessage(res.message);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setTimeout(onClose, 1500);
      } else {
        setErrorMessage(res.message);
      }
    } catch {
      setErrorMessage('Não foi possível alterar a senha. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-fade-in" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 p-5 dark:border-zinc-800">
          <div>
            <h2 id="profile-modal-title" className="text-base font-semibold text-slate-900 dark:text-zinc-50">
              Meu perfil
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">Dados da conta e senha de acesso.</p>
          </div>
          <button type="button" onClick={onClose} className={`${iconButton} -mr-2 -mt-2`} aria-label="Fechar perfil">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          <section aria-labelledby="profile-account-title">
            <h3 id="profile-account-title" className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Conta
            </h3>
            <dl className="mt-1 divide-y divide-slate-200 dark:divide-zinc-800">
              <InfoRow label="Nome">{currentUser.name}</InfoRow>
              <InfoRow label="E-mail">{currentUser.email}</InfoRow>
              <InfoRow label="Perfil">{roleLabel}</InfoRow>
            </dl>
          </section>

          <form onSubmit={handleSubmit} aria-labelledby="profile-password-title" className="space-y-4 border-t border-slate-200 pt-5 dark:border-zinc-800">
            <h3 id="profile-password-title" className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Alterar senha
            </h3>

            {errorMessage && (
              <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}
            {successMessage && (
              <div role="status" className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
                <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{successMessage}</span>
              </div>
            )}

            <PasswordField id="profile-current-password" label="Senha atual" value={currentPassword} onChange={setCurrentPassword} autoComplete="current-password" />
            <PasswordField id="profile-new-password" label="Nova senha" value={newPassword} onChange={setNewPassword} autoComplete="new-password" hint="Mínimo de 4 caracteres." />
            <PasswordField id="profile-confirm-password" label="Confirmar nova senha" value={confirmPassword} onChange={setConfirmPassword} autoComplete="new-password" />

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="h-10 rounded-lg px-4 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="h-10 rounded-lg bg-syngular-purple px-4 text-sm font-medium text-white hover:bg-syngular-purple-hover disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? 'Salvando…' : 'Salvar senha'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
