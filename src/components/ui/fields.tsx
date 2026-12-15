// Campos de formulário compartilhados (login, cadastro, perfil): mesmo visual em todo o app.
import React, { useState } from 'react';
import { AlertCircle, Check, Eye, EyeOff } from 'lucide-react';

export const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 transition-colors ' +
  'placeholder:text-slate-400 focus:border-syngular-purple focus:outline-none focus:ring-2 focus:ring-syngular-purple/20 sm:text-sm ' +
  'dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-violet-400 dark:focus:ring-violet-400/20';

export const labelClass = 'text-sm font-medium text-slate-800 dark:text-zinc-200';

export const primaryButton =
  'inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-syngular-purple px-4 text-sm font-medium text-white ' +
  'transition-colors hover:bg-syngular-purple-hover disabled:opacity-50 cursor-pointer';

export const secondaryButton =
  'inline-flex h-10 items-center justify-center rounded-lg px-4 text-sm font-medium text-slate-700 ' +
  'hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer';

const Hint: React.FC<{ id: string; text?: string }> = ({ id, text }) =>
  text ? (
    <p id={id} className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
      {text}
    </p>
  ) : null;

interface TextFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
}

export const TextField: React.FC<TextFieldProps> = ({ id, label, onChange, hint, ...input }) => (
  <div>
    <label htmlFor={id} className={labelClass}>
      {label}
    </label>
    <input
      id={id}
      {...input}
      onChange={(e) => onChange(e.target.value)}
      aria-describedby={hint ? `${id}-hint` : undefined}
      className={`mt-1.5 ${inputClass}`}
    />
    <Hint id={`${id}-hint`} text={hint} />
  </div>
);

interface PasswordFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  hint?: string;
}

export const PasswordField: React.FC<PasswordFieldProps> = ({ id, label, value, onChange, autoComplete, hint }) => {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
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
          className={`${inputClass} pr-10`}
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
      <Hint id={`${id}-hint`} text={hint} />
    </div>
  );
};

export const FormAlert: React.FC<{ kind: 'error' | 'success'; children: React.ReactNode }> = ({ kind, children }) =>
  kind === 'error' ? (
    <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </div>
  ) : (
    <div role="status" className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
      <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
