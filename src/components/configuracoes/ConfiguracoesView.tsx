import { apiClient } from '../../services/apiClient';
import { ROLES } from '../../utils/requestRules';
import React, { useState } from 'react';
import { Department, UserProfile } from '../../types';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import { ProfileAvatar } from '../layout/ProfilePhoto';
import { 
  Settings, 
  Database, 
  Building2, 
  Users, 
  Plus, 
  CheckCircle2, 
  Terminal,
} from 'lucide-react';

interface ConfiguracoesViewProps {
  departments: Department[];
  users: UserProfile[];
  databaseConfigured: boolean;
  onSaveDepartment: (dept: Department) => Promise<void>;
}

export const ConfiguracoesView: React.FC<ConfiguracoesViewProps> = ({
  departments,
  users,
  databaseConfigured,
  onSaveDepartment,
}) => {
  const [activeTab, setActiveTab] = useState<'departments' | 'users' | 'database'>('departments');

  // New Department Modal
  const [showNewDept, setShowNewDept] = useState(false);
  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [deptManager, setDeptManager] = useState('');
  const [deptColor, setDeptColor] = useState('#172F62');
  const [deptError, setDeptError] = useState('');
  const [savingDepartment, setSavingDepartment] = useState(false);

  const handleCreateDept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingDepartment || !deptName.trim() || !deptCode.trim()) return;

    setDeptError('');
    setSavingDepartment(true);
    try {
      await onSaveDepartment({
        id: '',
        code: deptCode.trim().toUpperCase(),
        name: deptName.trim(),
        manager_name: deptManager.trim() || 'Gestor Responsável',
        icon: 'Building2',
        color: deptColor,
        description: '',
      });
    } catch (error) {
      setDeptError(error instanceof Error ? error.message : 'Não foi possível salvar o departamento.');
      return;
    } finally {
      setSavingDepartment(false);
    }

    setDeptName('');
    setDeptCode('');
    setDeptManager('');
    setShowNewDept(false);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="hub-panel bg-[var(--bv-surface)] rounded-xl p-5 border border-[var(--bv-border)] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-1.5 bg-[var(--bv-selection)] text-[var(--bv-link)] rounded-md">
              <Settings className="w-4 h-4" />
            </span>
            <h2 className="text-base font-bold text-[var(--bv-text)] tracking-tight sm:text-lg">
              Configurações & Governança do Hub
            </h2>
          </div>
          <p className="text-xs text-[var(--bv-text-muted)]">
            Administração de departamentos do Grupo BV, controle de permissões (RBAC) e status de infraestrutura.
          </p>
        </div>

      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--bv-border)]">
        <button
          aria-pressed={activeTab === 'departments'}
          onClick={() => setActiveTab('departments')}
          className={`flex shrink-0 items-center gap-2 px-3 py-2 text-xs font-bold border-b-2 transition-all sm:px-4 ${
            activeTab === 'departments'
              ? 'border-[var(--bv-focus)] text-[var(--bv-link)]'
              : 'border-transparent text-[var(--bv-text-muted)] hover:text-[var(--bv-text)]'
          }`}
        >
          <Building2 className="w-4 h-4" />
          Departamentos do Grupo BV ({departments.length})
        </button>

        <button
          aria-pressed={activeTab === 'users'}
          onClick={() => setActiveTab('users')}
          className={`flex shrink-0 items-center gap-2 px-3 py-2 text-xs font-bold border-b-2 transition-all sm:px-4 ${
            activeTab === 'users'
              ? 'border-[var(--bv-focus)] text-[var(--bv-link)]'
              : 'border-transparent text-[var(--bv-text-muted)] hover:text-[var(--bv-text)]'
          }`}
        >
          <Users className="w-4 h-4" />
          Usuários & Permissões ({users.length})
        </button>

        <button
          aria-pressed={activeTab === 'database'}
          onClick={() => setActiveTab('database')}
          className={`flex shrink-0 items-center gap-2 px-3 py-2 text-xs font-bold border-b-2 transition-all sm:px-4 ${
            activeTab === 'database'
              ? 'border-[var(--bv-focus)] text-[var(--bv-link)]'
              : 'border-transparent text-[var(--bv-text-muted)] hover:text-[var(--bv-text)]'
          }`}
        >
          <Database className="w-4 h-4" />
          Banco de Dados
        </button>
      </div>

      {/* Tab: Departments */}
      {activeTab === 'departments' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-[var(--bv-text-muted)]">
              Áreas solicitantes e centros de custo autorizados a abrir demandas criativas.
            </p>
            <Button
              variant="accent"
              size="sm"
              onClick={() => { setDeptError(''); setShowNewDept(true); }}
              icon={<Plus className="w-3.5 h-3.5" />}
            >
              Novo Departamento
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {departments.map((dept) => (
              <div
                key={dept.id}
                className="hub-panel bg-[var(--bv-surface)] p-4 rounded-xl border border-[var(--bv-border)] shadow-xs space-y-2 hover:border-[var(--bv-focus)] transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: dept.color }}
                    />
                    <span className="font-mono text-xs font-bold text-[var(--bv-text-muted)] bg-[var(--bv-card-subtle)] px-1.5 py-0.5 rounded">
                      {dept.code}
                    </span>
                  </div>
                  <span className="text-xs font-medium text-[var(--bv-text-muted)]">Ativo</span>
                </div>

                <h3 className="text-sm font-bold text-[var(--bv-text)]">{dept.name}</h3>
                <p className="text-xs text-[var(--bv-text-muted)]">{dept.description}</p>

                <div className="pt-2 border-t border-[var(--bv-border-subtle)] text-[11px] text-[var(--bv-text-muted)]">
                  Responsável: <strong className="text-[var(--bv-text)]">{dept.manager_name}</strong>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab: Users */}
      {activeTab === 'users' && <AccessManagement users={users} />}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="hub-panel hidden overflow-x-auto rounded-xl border lg:block">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--bv-border)] bg-[var(--bv-card-subtle)] text-xs font-semibold text-[var(--bv-text-muted)]">
                <tr>
                  <th className="py-3 px-4">Usuário</th>
                  <th className="py-3 px-4">E-mail Corporativo</th>
                  <th className="py-3 px-4">Cargo / Função</th>
                  <th className="py-3 px-4">Nível de Permissão (RBAC)</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--bv-border-subtle)] text-[var(--bv-text-muted)]">
                {users.map((user) => (
                  <tr key={user.id} className="hover:bg-[var(--bv-card-subtle)]/60">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="size-8 shrink-0"><ProfileAvatar name={user.name} url={user.avatar_url} /></span>
                        <span className="font-semibold text-[var(--bv-text)] [overflow-wrap:anywhere]">{user.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[var(--bv-text-muted)] [overflow-wrap:anywhere]">{user.email}</td>
                    <td className="py-3 px-4 text-[var(--bv-text)]">{user.title}</td>
                    <td className="py-3 px-4">
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[var(--bv-card-subtle)] text-[var(--bv-text-muted)] font-semibold">
                        {user.role}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant={user.active === false ? 'neutral' : 'success'} size="sm" dot>{user.active === false ? 'Inativo' : 'Ativo'}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="space-y-3 lg:hidden">
            {users.map((user) => (
              <article
                key={user.id}
                className="hub-panel rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-[var(--bv-border)] dark:bg-[var(--bv-surface)]"
              >
                <div className="flex items-center gap-3">
                  <span className="size-10 shrink-0"><ProfileAvatar name={user.name} url={user.avatar_url} /></span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-[var(--bv-text)] [overflow-wrap:anywhere]">{user.name}</h3>
                    <p className="break-all text-xs text-[var(--bv-text-muted)]">{user.email}</p>
                  </div>
                  <Badge variant={user.active === false ? 'neutral' : 'success'} size="sm" dot>{user.active === false ? 'Inativo' : 'Ativo'}</Badge>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                  <span className="text-[var(--bv-text-muted)]">{user.title}</span>
                  <span className="rounded bg-slate-100 px-2 py-1 font-mono text-[10px] font-semibold text-slate-700 dark:bg-[var(--bv-card-subtle)] dark:text-slate-300">
                    {user.role}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Tab: PostgreSQL & Infra */}
      {activeTab === 'database' && (
        <div className="space-y-6">
          <div className="hub-panel bg-[var(--bv-surface)] rounded-xl p-5 border border-[var(--bv-border)] shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--bv-border-subtle)] pb-3">
              <div className="flex items-center gap-2.5">
                <Database className="size-5 shrink-0 text-[var(--bv-success)]" />
                <div>
                  <h3 className="text-sm font-bold text-[var(--bv-text)]">Status do PostgreSQL</h3>
                  <p className="text-xs text-[var(--bv-text-muted)]">Banco privado acessado pelo backend; sessões protegidas por cookie.</p>
                </div>
              </div>

              <Badge variant={databaseConfigured ? 'success' : 'warning'} dot>
                {databaseConfigured ? 'PostgreSQL conectado' : 'Banco não configurado'}
              </Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="hub-inset min-w-0 space-y-2 p-4">
                <span className="font-bold text-[var(--bv-text)] block">Variáveis de Ambiente Detectadas</span>
                <div className="space-y-1 font-mono text-[11px]">
                  <div className="flex flex-wrap justify-between gap-x-2">
                    <span className="text-[var(--bv-text-muted)]">DATABASE_URL:</span>
                    <span className="text-[var(--bv-text)]">{databaseConfigured ? 'Configurado no servidor' : 'Não configurado'}</span>
                  </div>
                  <div className="flex flex-wrap justify-between gap-x-2">
                    <span className="text-[var(--bv-text-muted)]">ADMIN_EMAIL:</span>
                    <span className="text-[var(--bv-text)]">Configurado somente no servidor</span>
                  </div>
                </div>
              </div>

              <div className="hub-inset min-w-0 space-y-2 p-4">
                <span className="font-bold text-[var(--bv-text)] block">Arquivos de Migração no Repositório</span>
                <div className="space-y-1 font-mono text-[11px] text-[var(--bv-text-muted)]">
                  <div className="flex items-start gap-1.5 text-[var(--bv-success)]">
                    <CheckCircle2 className="size-3.5 shrink-0" />
                    <span className="[overflow-wrap:anywhere]">database/migrations/20261105000000_create_standalone_auth.sql</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-900 text-slate-200 rounded-lg space-y-2 font-mono text-xs">
              <div className="flex items-center gap-2 text-emerald-400">
                <Terminal className="w-4 h-4" />
                <span className="font-bold">Configuração do banco PostgreSQL:</span>
              </div>
              <p className="text-xs text-slate-300 [overflow-wrap:anywhere]">
                # Aplicar a migração no banco configurado em DATABASE_URL:<br />
                <span className="text-white">npm run db:migrate</span><br /><br />
                # Em seguida, configurar as variáveis do servidor e publicar:<br />
                <span className="text-white">DATABASE_URL, ADMIN_EMAIL, ADMIN_BOOTSTRAP_TOKEN</span>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Modal Novo Departamento */}
      <Modal isOpen={showNewDept} onClose={() => { if (!savingDepartment) setShowNewDept(false); }}
        title="Novo departamento solicitante" maxWidth="md">
            <form onSubmit={handleCreateDept} className="space-y-4 text-sm">
              <div>
                <label htmlFor="department-name" className="mb-1 block font-medium">Nome do departamento *</label>
                <input
                  id="department-name"
                  type="text"
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  placeholder="Ex: Seguros & Previdência BV"
                  className="hub-field h-11 w-full rounded-lg border px-3"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="department-code" className="mb-1 block font-medium">Sigla / código *</label>
                  <input
                    id="department-code"
                    type="text"
                    value={deptCode}
                    onChange={(e) => setDeptCode(e.target.value)}
                    placeholder="SEGU"
                    maxLength={5}
                    className="hub-field h-11 w-full rounded-lg border px-3 uppercase"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="department-color" className="mb-1 block font-medium">Cor identificadora</label>
                  <input
                    id="department-color"
                    type="color"
                    value={deptColor}
                    onChange={(e) => setDeptColor(e.target.value)}
                    className="hub-field h-11 w-full cursor-pointer rounded-lg border p-1"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="department-manager" className="mb-1 block font-medium">Gestor responsável</label>
                <input
                  id="department-manager"
                  type="text"
                  value={deptManager}
                  onChange={(e) => setDeptManager(e.target.value)}
                  placeholder="Nome do gestor da área"
                  className="hub-field h-11 w-full rounded-lg border px-3"
                />
              </div>

              {deptError && <p role="alert" className="text-[var(--bv-danger)]">{deptError}</p>}
              <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--bv-border)] pt-3">
                <Button type="button" variant="ghost" disabled={savingDepartment} onClick={() => setShowNewDept(false)}>
                  Cancelar
                </Button>
                <Button type="submit" variant="accent" loading={savingDepartment}>
                  Salvar departamento
                </Button>
              </div>
            </form>
      </Modal>
    </div>
  );
};

function AccessManagement({users}:{users:UserProfile[]}) {
  const [accounts,setAccounts]=useState(users);
  const [invites,setInvites]=useState<{id:string;email:string;expires_at:string;used_at?:string;revoked_at?:string}[]>([]);
  const [notice,setNotice]=useState('');
  const reload=()=>apiClient.invitations().then(result=>setInvites(result.invitations));
  React.useEffect(()=>{void reload().catch(()=>setNotice('Não foi possível consultar os convites.'));},[]);
  const run=async(action:()=>Promise<void>)=>{try{await action();setNotice('Alteração registrada.');}catch(e){setNotice(e instanceof Error?e.message:'Não foi possível salvar.');}};
  const roles=Object.entries(ROLES).filter(([role])=>role!=='admin');
  return <section className="hub-panel space-y-4 rounded-xl border p-4">
    <h3 className="font-semibold">Convites e acesso</h3>
    <form className="flex flex-wrap gap-3" onSubmit={e=>{e.preventDefault();const form=e.currentTarget;const data=new FormData(form);void run(async()=>{await apiClient.invite(String(data.get('email')),String(data.get('role')));form.reset();await reload();});}}>
      <label className="min-w-0 grow text-sm font-medium">E-mail do convite
        <input name="email" type="email" required className="hub-field mt-1 block w-full rounded-lg border px-3" />
      </label>
      <label className="min-w-0 text-sm font-medium">Responsabilidade do convite
        <select name="role" className="hub-field mt-1 block max-w-full rounded-lg border px-3">{roles.map(([role,label])=><option key={role} value={role}>{label}</option>)}</select>
      </label>
      <Button type="submit" className="self-end">Enviar convite</Button>
    </form>
    {notice && <p role="status" className="text-sm [overflow-wrap:anywhere]">{notice}</p>}
    {invites.map(i=><div key={i.id} className="flex flex-wrap items-center gap-2 text-sm">
      <span className="min-w-0 [overflow-wrap:anywhere]">{i.email} · {i.used_at?'Aceito':i.revoked_at?'Revogado':Date.parse(i.expires_at)<=Date.now()?'Expirado':'Pendente'}</span>
      {!i.used_at&&!i.revoked_at&&<Button size="sm" onClick={()=>void run(async()=>{await apiClient.revokeInvitation(i.id);await reload();})}>Revogar</Button>}
    </div>)}
    {accounts.filter(u=>u.role!=='admin').map(u=><form key={u.id} className="flex flex-wrap items-center gap-2 text-sm" onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget);const role=String(data.get('role')) as UserProfile['role'];const active=data.has('active');void run(async()=>{await apiClient.updateUser(u.id,role,active);setAccounts(items=>items.map(item=>item.id===u.id?{...item,role,active}:item));});}}>
      <span className="min-w-0 [overflow-wrap:anywhere]">{u.name} · {u.email}</span>
      <select aria-label={'Responsabilidade de '+u.name} className="hub-field max-w-full rounded-lg border px-3" name="role" defaultValue={u.role}>{roles.map(([role,label])=><option key={role} value={role}>{label}</option>)}</select>
      <label><input name="active" type="checkbox" defaultChecked={u.active!==false}/> Ativa</label>
      <Button type="submit" size="sm">Salvar acesso</Button>
    </form>)}
  </section>;
}
