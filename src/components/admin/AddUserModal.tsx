import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { iconButton } from '../chat/styles';
import { FormAlert, PasswordField, TextField, inputClass, labelClass, primaryButton, secondaryButton } from '../ui/fields';

const DEPARTMENTS = [
  'Autoridade de Registro (AR)',
  'Agente de Registro (AGR)',
  'Consultor Comercial',
  'Suporte Técnico N2',
  'Financeiro / Contábil',
  'Desenvolvimento / Gestão',
];
const OTHER = 'Outro';

interface AddUserModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type Feedback = { type: 'success' | 'error'; message: string } | null;

export const AddUserModal: React.FC<AddUserModalProps> = ({ isOpen, onClose }) => {
  const { invitePartner } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [customDepartment, setCustomDepartment] = useState('');
  const [role, setRole] = useState<'admin' | 'user'>('user');
  const [password, setPassword] = useState('');
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setFeedback(null);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const reset = () => {
    setName('');
    setEmail('');
    setCustomDepartment('');
    setPassword('');
    setFeedback(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!name.trim() || !email.trim()) {
      setFeedback({ type: 'error', message: 'Preencha o nome completo e o e-mail.' });
      return;
    }
    if (password.trim().length < 6) {
      setFeedback({ type: 'error', message: 'A senha inicial deve ter no mínimo 6 caracteres.' });
      return;
    }
    const finalDepartment = department === OTHER ? customDepartment.trim() || 'Geral' : department;

    setIsSubmitting(true);
    try {
      const res = await invitePartner({
        name: name.trim(),
        email: email.trim(),
        department: finalDepartment,
        role,
        password: password.trim(),
      });
      if (res.success) {
        setFeedback({ type: 'success', message: res.message });
        setTimeout(() => {
          reset();
          onClose();
        }, 1200);
      } else {
        setFeedback({ type: 'error', message: res.message });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Não foi possível cadastrar. Tente novamente.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-fade-in" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-user-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 p-5 dark:border-zinc-800">
          <div>
            <h2 id="add-user-title" className="text-base font-semibold text-slate-900 dark:text-zinc-50">
              Novo colaborador
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">O acesso é liberado na hora, sem aprovação.</p>
          </div>
          <button type="button" onClick={onClose} className={`${iconButton} -mr-2 -mt-2`} aria-label="Fechar cadastro">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto p-5">
          {feedback && <FormAlert kind={feedback.type}>{feedback.message}</FormAlert>}

          <TextField id="add-user-name" label="Nome completo" type="text" required autoComplete="off" value={name} onChange={setName} />
          <TextField id="add-user-email" label="E-mail" type="email" required autoComplete="off" placeholder="nome@certifica.com.br" value={email} onChange={setEmail} />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="add-user-department" className={labelClass}>
                Departamento
              </label>
              <select id="add-user-department" value={department} onChange={(e) => setDepartment(e.target.value)} className={`mt-1.5 ${inputClass}`}>
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
                <option value={OTHER}>Outro…</option>
              </select>
            </div>
            <div>
              <label htmlFor="add-user-role" className={labelClass}>
                Perfil
              </label>
              <select id="add-user-role" value={role} onChange={(e) => setRole(e.target.value as 'admin' | 'user')} className={`mt-1.5 ${inputClass}`}>
                <option value="user">Usuário</option>
                <option value="admin">Administrador</option>
              </select>
            </div>
          </div>

          {department === OTHER && (
            <TextField id="add-user-custom-department" label="Qual departamento?" type="text" required value={customDepartment} onChange={setCustomDepartment} />
          )}

          <PasswordField
            id="add-user-password"
            label="Senha inicial"
            autoComplete="new-password"
            hint="Mínimo de 6 caracteres. A pessoa pode trocar depois em Meu perfil."
            value={password}
            onChange={setPassword}
          />

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className={secondaryButton}>
              Cancelar
            </button>
            <button type="submit" disabled={isSubmitting} className={primaryButton}>
              {isSubmitting ? 'Cadastrando…' : 'Cadastrar'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
};
