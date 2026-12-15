import React, { useState } from 'react';
import { Ban, Check, Key, Search, Shield, ShieldOff, Trash2, UserPlus } from 'lucide-react';
import { useApp, type User } from '../../contexts/AppContext';
import { inputClass, primaryButton } from '../ui/fields';
import { AddUserModal } from './AddUserModal';

// Contas do dono do sistema: não podem ser editadas, bloqueadas nem excluídas.
const PROTECTED_EMAILS = ['marcus.almeida@certifica.com.br', 'marcus.almeida@syngular.id'];

type StatusFilter = 'all' | User['status'];

const STATUS: Record<User['status'], { label: string; dot: string }> = {
  approved: { label: 'Aprovado', dot: 'bg-emerald-500' },
  pending: { label: 'Aguardando aprovação', dot: 'bg-amber-500' },
  blocked: { label: 'Bloqueado', dot: 'bg-rose-500' },
};

const actionButton =
  'grid h-8 w-8 place-items-center rounded-md text-slate-500 transition-colors cursor-pointer ' +
  'hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100';

const UserActions: React.FC<{ user: User }> = ({ user }) => {
  const { updateUserStatus, updateUserRole, resetUserPassword, deleteUser } = useApp();

  const resetPassword = async () => {
    const newPass = prompt(`Nova senha para ${user.email} (mínimo de 6 caracteres):`);
    if (newPass === null) return;
    if (newPass.trim().length < 6) {
      alert('A nova senha deve ter no mínimo 6 caracteres.');
      return;
    }
    await resetUserPassword(user.email, newPass.trim());
    alert(`Senha de ${user.email} redefinida.`);
  };

  const remove = () => {
    if (confirm(`Excluir o cadastro de ${user.name} (${user.email})? Esta ação não pode ser desfeita.`)) deleteUser(user.email);
  };

  const isAdmin = user.role === 'admin';
  return (
    <div className="inline-flex items-center gap-0.5">
      {user.status !== 'approved' && (
        <button type="button" onClick={() => updateUserStatus(user.email, 'approved')} className={actionButton} aria-label={`Aprovar ${user.name}`} title="Aprovar">
          <Check className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
      {user.status !== 'blocked' && (
        <button type="button" onClick={() => updateUserStatus(user.email, 'blocked')} className={actionButton} aria-label={`Bloquear ${user.name}`} title="Bloquear">
          <Ban className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
      <button
        type="button"
        onClick={() => updateUserRole(user.email, isAdmin ? 'user' : 'admin')}
        className={actionButton}
        aria-label={isAdmin ? `Tirar ${user.name} de administrador` : `Tornar ${user.name} administrador`}
        title={isAdmin ? 'Tirar de administrador' : 'Tornar administrador'}
      >
        {isAdmin ? <ShieldOff className="h-4 w-4" aria-hidden="true" /> : <Shield className="h-4 w-4" aria-hidden="true" />}
      </button>
      <button type="button" onClick={resetPassword} className={actionButton} aria-label={`Redefinir senha de ${user.name}`} title="Redefinir senha">
        <Key className="h-4 w-4" aria-hidden="true" />
      </button>
      <button type="button" onClick={remove} className={`${actionButton} hover:text-rose-600 dark:hover:text-rose-400`} aria-label={`Excluir ${user.name}`} title="Excluir">
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
};

const UserRow: React.FC<{ user: User }> = ({ user }) => {
  const isProtected = PROTECTED_EMAILS.includes(user.email);
  const status = STATUS[user.status];
  const roleLabel = isProtected ? 'Administrador principal' : user.role === 'admin' ? 'Administrador' : 'Usuário';
  return (
    <tr className="hover:bg-slate-50 dark:hover:bg-zinc-900/60">
      <td className="px-4 py-3">
        <p className="font-medium text-slate-900 dark:text-zinc-100">{user.name}</p>
        <p className="text-slate-500 dark:text-zinc-400">{user.email}</p>
      </td>
      <td className="px-4 py-3 text-slate-600 dark:text-zinc-300">{user.department || 'Geral'}</td>
      <td className="px-4 py-3 text-slate-600 dark:text-zinc-300">{roleLabel}</td>
      <td className="px-4 py-3">
        <span className="inline-flex items-center gap-2 text-slate-700 dark:text-zinc-300">
          <span className={`h-2 w-2 rounded-full ${status.dot}`} aria-hidden="true" />
          {status.label}
        </span>
        {user.lastLogin && (
          <p className="text-xs text-slate-500 dark:text-zinc-500">Último acesso {new Date(user.lastLogin).toLocaleDateString('pt-BR')}</p>
        )}
      </td>
      <td className="px-4 py-3 text-right">
        {isProtected ? <span className="text-xs text-slate-500 dark:text-zinc-500">Protegido</span> : <UserActions user={user} />}
      </td>
    </tr>
  );
};

export const UsersTab: React.FC = () => {
  const { users } = useApp();
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [isAddOpen, setIsAddOpen] = useState(false);

  const count = (s: StatusFilter) => (s === 'all' ? users.length : users.filter((u) => u.status === s).length);
  const filters: { key: StatusFilter; label: string }[] = [
    { key: 'all', label: 'Todos' },
    { key: 'pending', label: 'Pendentes' },
    { key: 'approved', label: 'Aprovados' },
    { key: 'blocked', label: 'Bloqueados' },
  ];

  const term = search.trim().toLowerCase();
  const visible = users
    .filter((u) => filter === 'all' || u.status === filter)
    .filter((u) => !term || [u.name, u.email, u.department ?? ''].some((v) => v.toLowerCase().includes(term)));

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1 dark:bg-zinc-900" role="group" aria-label="Filtrar por situação">
          {filters.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                filter === f.key
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-50'
                  : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              {f.label} <span className="text-slate-400 dark:text-zinc-500">{count(f.key)}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              aria-label="Buscar colaborador"
              placeholder="Buscar colaborador"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`${inputClass} pl-9`}
            />
          </div>
          <button type="button" onClick={() => setIsAddOpen(true)} className={primaryButton}>
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Novo colaborador
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-zinc-800">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
            <tr>
              <th scope="col" className="px-4 py-2.5 font-medium">Colaborador</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Departamento</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Perfil</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Situação</th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-zinc-800">
            {visible.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-slate-500 dark:text-zinc-400">
                  Nenhum colaborador encontrado.
                </td>
              </tr>
            ) : (
              visible.map((u) => <UserRow key={u.email} user={u} />)
            )}
          </tbody>
        </table>
      </div>

      <AddUserModal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} />
    </div>
  );
};
