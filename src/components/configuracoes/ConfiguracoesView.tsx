import { apiClient, type AuthUser } from '../../services/apiClient';
import { ROLES } from '../../utils/requestRules';
import React, { useState } from 'react';
import { Department, UserProfile } from '../../types';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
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
  onUserUpdated: (user: AuthUser) => void;
}

export const ConfiguracoesView: React.FC<ConfiguracoesViewProps> = ({
  departments,
  users,
  databaseConfigured,
  onSaveDepartment,
  onUserUpdated,
}) => {
  const [activeTab, setActiveTab] = useState<'departments' | 'users' | 'database'>('departments');

  // New Department Modal
  const [showNewDept, setShowNewDept] = useState(false);
  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [deptManager, setDeptManager] = useState('');
  const [deptColor, setDeptColor] = useState('#172F62');

  const handleCreateDept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptName.trim() || !deptCode.trim()) return;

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
      alert(error instanceof Error ? error.message : 'Não foi possível salvar o departamento.');
      return;
    }

    setDeptName('');
    setDeptCode('');
    setDeptManager('');
    setShowNewDept(false);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="hub-panel bg-white dark:bg-[#0E172E] rounded-xl p-5 border border-slate-200 dark:border-[#1F3057] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-1.5 bg-blue-50 dark:bg-[#172F62]/30 text-[#172F62] dark:text-blue-300 rounded-md">
              <Settings className="w-4 h-4" />
            </span>
            <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight sm:text-lg">
              Configurações & Governança do Hub
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Administração de departamentos do Grupo BV, controle de permissões (RBAC) e status de infraestrutura.
          </p>
        </div>

      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-200 dark:border-[#1F3057]">
        <button
          onClick={() => setActiveTab('departments')}
          className={`flex shrink-0 items-center gap-2 px-3 py-2 text-xs font-bold border-b-2 transition-all sm:px-4 ${
            activeTab === 'departments'
              ? 'border-[#172F62] text-[#172F62] dark:border-blue-400 dark:text-blue-300'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Building2 className="w-4 h-4" />
          Departamentos do Grupo BV ({departments.length})
        </button>

        <button
          onClick={() => setActiveTab('users')}
          className={`flex shrink-0 items-center gap-2 px-3 py-2 text-xs font-bold border-b-2 transition-all sm:px-4 ${
            activeTab === 'users'
              ? 'border-[#172F62] text-[#172F62] dark:border-blue-400 dark:text-blue-300'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Users className="w-4 h-4" />
          Usuários & Permissões ({users.length})
        </button>

        <button
          onClick={() => setActiveTab('database')}
          className={`flex shrink-0 items-center gap-2 px-3 py-2 text-xs font-bold border-b-2 transition-all sm:px-4 ${
            activeTab === 'database'
              ? 'border-[#172F62] text-[#172F62] dark:border-blue-400 dark:text-blue-300'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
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
            <p className="text-xs text-slate-500 dark:text-slate-300">
              Áreas solicitantes e centros de custo autorizados a abrir demandas criativas.
            </p>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setShowNewDept(true)}
              icon={<Plus className="w-3.5 h-3.5" />}
            >
              Novo Departamento
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {departments.map((dept) => (
              <div
                key={dept.id}
                className="hub-panel bg-white dark:bg-[#0E172E] p-4 rounded-xl border border-slate-200 dark:border-[#1F3057] shadow-xs space-y-2 hover:border-[#172F62] dark:hover:border-blue-400 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: dept.color }}
                    />
                    <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-[#131F3D] px-1.5 py-0.5 rounded">
                      {dept.code}
                    </span>
                  </div>
                  <span className="text-[11px] font-medium text-slate-400">Ativo</span>
                </div>

                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{dept.name}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">{dept.description}</p>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300 dark:text-slate-400">
                  Responsável: <strong className="text-slate-800 dark:text-slate-200">{dept.manager_name}</strong>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab: Users */}
      {activeTab === 'users' && <AccessManagement users={users} onUserUpdated={onUserUpdated} />}

      {/* Tab: PostgreSQL & Infra */}
      {activeTab === 'database' && (
        <div className="space-y-6">
          <div className="hub-panel bg-white dark:bg-[#0E172E] rounded-xl p-5 border border-slate-200 dark:border-[#1F3057] shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <Database className="w-5 h-5 text-[#B4C70E]" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Status do PostgreSQL</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Banco privado acessado pelo backend; sessões protegidas por cookie.</p>
                </div>
              </div>

              <Badge variant={databaseConfigured ? 'success' : 'warning'} dot>
                {databaseConfigured ? 'PostgreSQL conectado' : 'Banco não configurado'}
              </Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="hub-inset p-4 bg-slate-50 dark:bg-[#0b1525] rounded-lg space-y-2">
                <span className="font-bold text-slate-700 dark:text-slate-200 block">Variáveis de Ambiente Detectadas</span>
                <div className="space-y-1 font-mono text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-slate-500">DATABASE_URL:</span>
                    <span className="text-slate-800 dark:text-slate-200">{databaseConfigured ? 'Configurado no servidor' : 'Não configurado'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">ADMIN_EMAIL:</span>
                    <span className="text-slate-800 dark:text-slate-200">Configurado somente no servidor</span>
                  </div>
                </div>
              </div>

              <div className="hub-inset p-4 bg-slate-50 dark:bg-[#0b1525] rounded-lg space-y-2">
                <span className="font-bold text-slate-700 dark:text-slate-200 block">Arquivos de Migração no Repositório</span>
                <div className="space-y-1 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-1.5 text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>database/migrations/20261105000000_create_standalone_auth.sql</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-900 text-slate-200 rounded-lg space-y-2 font-mono text-xs">
              <div className="flex items-center gap-2 text-emerald-400">
                <Terminal className="w-4 h-4" />
                <span className="font-bold">Configuração do banco PostgreSQL:</span>
              </div>
              <p className="text-slate-400 text-[11px]">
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
      {showNewDept && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="hub-dialog hub-enter bg-white dark:bg-[#101a2b] rounded-2xl p-6 max-w-md w-full border border-slate-200 dark:border-white/20 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Novo Departamento Solicitante</h3>
            <form onSubmit={handleCreateDept} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Nome do Departamento *</label>
                <input
                  type="text"
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  placeholder="Ex: Seguros & Previdência BV"
                  className="w-full px-3 py-1.5 bg-slate-50 dark:bg-[#0b1525] border border-slate-300 dark:border-white/20 text-slate-900 dark:text-white rounded-lg"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Sigla / Código *</label>
                  <input
                    type="text"
                    value={deptCode}
                    onChange={(e) => setDeptCode(e.target.value)}
                    placeholder="SEGU"
                    maxLength={5}
                    className="w-full px-3 py-1.5 bg-slate-50 dark:bg-[#0b1525] border border-slate-300 dark:border-white/20 text-slate-900 dark:text-white rounded-lg uppercase"
                    required
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Cor Identificadora</label>
                  <input
                    type="color"
                    value={deptColor}
                    onChange={(e) => setDeptColor(e.target.value)}
                    className="w-full h-8 p-1 bg-slate-50 dark:bg-[#0b1525] border border-slate-300 dark:border-white/20 text-slate-900 dark:text-white rounded-lg cursor-pointer"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Gestor Responsável</label>
                <input
                  type="text"
                  value={deptManager}
                  onChange={(e) => setDeptManager(e.target.value)}
                  placeholder="Nome do gestor da área"
                  className="w-full px-3 py-1.5 bg-slate-50 dark:bg-[#0b1525] border border-slate-300 dark:border-white/20 text-slate-900 dark:text-white rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowNewDept(false)}>
                  Cancelar
                </Button>
                <Button type="submit" variant="primary" size="sm">
                  Salvar Departamento
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

function AccessManagement({users,onUserUpdated}:{users:UserProfile[];onUserUpdated:(user:AuthUser)=>void}) {
  const [accounts,setAccounts]=useState(users);
  const [invites,setInvites]=useState<{id:string;email:string;expires_at:string;used_at?:string;revoked_at?:string}[]>([]);
  const [notice,setNotice]=useState('');
  const reload=()=>apiClient.invitations().then(result=>setInvites(result.invitations));
  React.useEffect(()=>setAccounts(users),[users]);
  React.useEffect(()=>{void reload().catch(()=>setNotice('Não foi possível consultar os convites.'));},[]);
  const run=async(action:()=>Promise<void>)=>{try{await action();setNotice('Alteração registrada.');}catch(e){setNotice(e instanceof Error?e.message:'Não foi possível salvar.');}};
  const roles=[
    ['requester',ROLES.requester],
    ['designer',ROLES.designer],
    ['art_director',ROLES.art_director],
  ] as const;
  return <section className="space-y-3 rounded-xl border border-slate-300 p-4">
    <h3 className="font-semibold">Convites e acesso</h3>
    <form className="flex flex-wrap gap-3" onSubmit={e=>{e.preventDefault();const form=e.currentTarget;const data=new FormData(form);void run(async()=>{await apiClient.invite(String(data.get('email')),String(data.get('role')));form.reset();await reload();});}}>
      <input aria-label="E-mail do convite" name="email" type="email" required className="rounded border px-2" />
      <select aria-label="Responsabilidade do convite" name="role">{roles.map(([role,label])=><option key={role} value={role}>{label}</option>)}</select>
      <Button type="submit">Enviar convite</Button>
    </form>
    {notice && <p role="status">{notice}</p>}
    {invites.map(i=><div key={i.id} className="flex flex-wrap items-center gap-2 text-sm">
      {i.email} · {i.used_at?'Aceito':i.revoked_at?'Revogado':Date.parse(i.expires_at)<=Date.now()?'Expirado':'Pendente'}
      {!i.used_at&&!i.revoked_at&&<Button size="sm" onClick={()=>void run(async()=>{await apiClient.revokeInvitation(i.id);await reload();})}>Revogar</Button>}
    </div>)}
    {accounts.filter(u=>u.role!=='admin').map(u=><form key={u.id} className="flex flex-wrap items-center gap-2 text-sm" onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget);const role=roles.find(([value])=>value===String(data.get('role')))?.[0];const active=data.has('active');if(!role)return;void run(async()=>{const result=await apiClient.updateUser(u.id,role,active);setAccounts(items=>items.map(item=>item.id===u.id?{...item,role:result.user.role,active:result.user.active}:item));onUserUpdated(result.user);});}}>
      <span>{u.name} · {u.email}</span>
      <select aria-label={'Responsabilidade de '+u.name} name="role" defaultValue={u.role}>{roles.map(([role,label])=><option key={role} value={role}>{label}</option>)}</select>
      <label><input name="active" type="checkbox" defaultChecked={u.active!==false}/> Ativa</label>
      <Button type="submit" size="sm">Salvar acesso</Button>
    </form>)}
  </section>;
}
