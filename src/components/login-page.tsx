import React, { useState } from 'react';
import { useApp } from '../contexts/AppContext';
import { SyngularLogo } from './syngular-logo';
import { PurpleParticleOrb } from './PurpleParticleOrb';
import { FormAlert, PasswordField, TextField, inputClass, labelClass, primaryButton } from './ui/fields';

type Tab = 'login' | 'register';

const DEPARTMENTS = [
  'Autoridade de Registro (AR)',
  'Agente de Registro (AGR)',
  'Franquia / Ponto de Atendimento (PA)',
  'Consultor Comercial Externo',
  'Contador Parceiro Indicador',
  'Colaborador Interno',
  'Outro',
];

const COPY: Record<Tab, { title: string; description: string }> = {
  login: { title: 'Entrar', description: 'Use o e-mail e a senha da sua conta.' },
  register: {
    title: 'Solicitar acesso',
    description: 'Para parceiros da rede. O acesso é liberado depois da aprovação de um administrador.',
  },
};

/** O emblema "·y" de partículas, a peça de marca da tela de entrada. Em telas pequenas ele é reduzido. */
const ParticleEmblem: React.FC = () => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute left-1/2 top-1/2 h-[720px] w-[720px] -translate-x-1/2 -translate-y-1/2 scale-[0.32] sm:scale-[0.4] lg:scale-100"
  >
    <PurpleParticleOrb radius={270} particleCount={580} className="opacity-90" />
  </div>
);

const BrandPanel: React.FC = () => (
  <aside className="relative h-56 shrink-0 overflow-hidden bg-gradient-to-br from-zinc-950 via-[#150d2a] to-[#0a0614] text-white sm:h-64 lg:h-auto lg:w-1/2">
    <ParticleEmblem />

    <div className="relative z-10 hidden h-full flex-col justify-between p-12 lg:flex">
      <div className="flex items-center gap-3">
        <SyngularLogo size="lg" showText={false} />
        <div>
          <p className="text-2xl font-extrabold leading-none tracking-tight">syngular</p>
          <p className="mt-1 text-sm text-zinc-400">Copiloto comercial e de suporte</p>
        </div>
      </div>

      <div className="space-y-6">
        <p className="max-w-md text-base leading-relaxed text-zinc-300">
          Ambiente exclusivo para colaboradores, consultores comerciais, atendentes de suporte e parceiros da rede.
        </p>
        <p className="border-t border-white/10 pt-4 text-xs text-zinc-500">© 2026 Syngular ID &amp; Certifica+</p>
      </div>
    </div>
  </aside>
);

export const LoginPage: React.FC = () => {
  const { login, registerUser } = useApp();
  const [activeTab, setActiveTab] = useState<Tab>('login');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [department, setDepartment] = useState(DEPARTMENTS[0]);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const switchTab = (tab: Tab) => {
    setActiveTab(tab);
    setErrorMessage(null);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);
    try {
      const res = await login(email, password);
      if (res.success) setSuccessMessage(res.message);
      else setErrorMessage(res.message);
    } catch {
      setErrorMessage('Não foi possível entrar. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    if (!password || password.length < 6) {
      setErrorMessage('A senha deve ter no mínimo 6 caracteres.');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await registerUser({ email, name, password, department });
      if (res.success) {
        setSuccessMessage(res.message);
        setActiveTab('login');
      } else {
        setErrorMessage(res.message);
      }
    } catch {
      setErrorMessage('Não foi possível enviar a solicitação. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const tabClass = (tab: Tab) =>
    `flex-1 rounded-md py-2 text-sm font-medium transition-colors cursor-pointer ${
      activeTab === tab
        ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-50'
        : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
    }`;

  return (
    <div className="flex min-h-dvh w-full flex-col bg-white lg:flex-row dark:bg-zinc-950">
      <BrandPanel />

      <main className="flex flex-1 items-start justify-center px-6 py-10 sm:items-center sm:py-12 lg:w-1/2">
        <div className="w-full max-w-sm space-y-6 animate-fade-in">
          <header>
            <p className="text-sm font-medium text-syngular-purple dark:text-violet-300">Syngular Copiloto</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 dark:text-zinc-50">
              {COPY[activeTab].title}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-zinc-400">{COPY[activeTab].description}</p>
          </header>

          <div className="flex gap-1 rounded-lg bg-slate-100 p-1 dark:bg-zinc-900" role="group" aria-label="Tipo de acesso">
            <button type="button" aria-pressed={activeTab === 'login'} onClick={() => switchTab('login')} className={tabClass('login')}>
              Entrar
            </button>
            <button type="button" aria-pressed={activeTab === 'register'} onClick={() => switchTab('register')} className={tabClass('register')}>
              Solicitar acesso
            </button>
          </div>

          {errorMessage && <FormAlert kind="error">{errorMessage}</FormAlert>}
          {successMessage && <FormAlert kind="success">{successMessage}</FormAlert>}

          {activeTab === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <TextField id="login-email" label="E-mail" type="email" required autoComplete="email" placeholder="nome@empresa.com.br" value={email} onChange={setEmail} />
              <PasswordField id="login-password" label="Senha" autoComplete="current-password" value={password} onChange={setPassword} />
              <button type="submit" disabled={isSubmitting} className={`${primaryButton} w-full`}>
                {isSubmitting ? 'Entrando…' : 'Entrar'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              <TextField id="register-name" label="Nome completo" type="text" required autoComplete="name" value={name} onChange={setName} />
              <TextField id="register-email" label="E-mail" type="email" required autoComplete="email" placeholder="nome@empresa.com.br" value={email} onChange={setEmail} />
              <div>
                <label htmlFor="register-department" className={labelClass}>
                  Vínculo com a rede
                </label>
                <select id="register-department" value={department} onChange={(e) => setDepartment(e.target.value)} className={`mt-1.5 ${inputClass}`}>
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <PasswordField id="register-password" label="Senha" autoComplete="new-password" hint="Mínimo de 6 caracteres." value={password} onChange={setPassword} />
              <button type="submit" disabled={isSubmitting} className={`${primaryButton} w-full`}>
                {isSubmitting ? 'Enviando…' : 'Enviar solicitação'}
              </button>
            </form>
          )}

          <p className="text-xs text-slate-500 lg:hidden dark:text-zinc-500">© 2026 Syngular ID &amp; Certifica+</p>
        </div>
      </main>
    </div>
  );
};
