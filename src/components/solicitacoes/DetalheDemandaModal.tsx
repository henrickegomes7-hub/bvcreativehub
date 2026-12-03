import { apiClient } from '../../services/apiClient';
import { REQUIRED_CHECKLIST, canReview } from '../../utils/requestRules';
import React, { useState } from 'react';
import { 
  CreativeRequest, 
  UserProfile, 
  RequestStatus, 
  ApprovalInput,
  ApprovalDecision 
} from '../../types';
import { Modal } from '../ui/Modal';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { RequestTimeline } from './RequestTimeline';
import { getRequestSla } from '../../utils/sla';
import { getRequestNextAction, needsProductionAdjustments } from '../../utils/requestNextAction';
import { APPROVAL_LABELS, STATUS_LABELS, STATUS_COLORS, PRIORITY_LABELS, canTransition } from '../../utils/workflow';
import { 
  CheckCircle2, 
  MessageSquare, 
  FileText,
  History,
  Send,
  ShieldCheck
} from 'lucide-react';

interface DetalheDemandaModalProps {
  initialApproval: boolean;
  onRefresh: (request: CreativeRequest)=>void;
  request: CreativeRequest | null;
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  users: UserProfile[];
  isAdmin: boolean;
  onUpdateStatus: (id: string, status: RequestStatus) => Promise<void>;
  onAssignRequest: (id: string, assigneeId: string | null) => void;
  onAddComment: (requestId: string, commentData: {
    user_id: string;
    user_name: string;
    user_avatar: string;
    user_role: UserProfile['role'];
    content: string;
    is_adjustment: boolean;
    resolved: boolean;
    version_number?: number;
  }) => void;
  onSubmitApproval: (requestId: string, approval: ApprovalInput) => Promise<boolean>;
}

export const DetalheDemandaModal: React.FC<DetalheDemandaModalProps> = ({
  initialApproval,
  onRefresh,
  request,
  isOpen,
  onClose,
  currentUser,
  users,
  isAdmin,
  onUpdateStatus,
  onAssignRequest,
  onAddComment,
  onSubmitApproval,
}) => {
  const [activeTab, setActiveTab] = useState<'briefing' | 'comments' | 'approval' | 'history'>(initialApproval?'approval':'briefing');

  // New Comment Form State
  const [commentText, setCommentText] = useState('');
  const [isAdjustment, setIsAdjustment] = useState(false);

  // Approval Form State
  const [approvalDecision, setApprovalDecision] = useState<ApprovalDecision>('approved');
  const [submitting, setSubmitting] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const [focusAssignee, setFocusAssignee] = useState(false);
  const assigneeRef = React.useRef<HTMLSelectElement>(null);

  React.useEffect(() => {
    if (activeTab === 'briefing' && focusAssignee) {
      assigneeRef.current?.focus();
      setFocusAssignee(false);
    }
  }, [activeTab, focusAssignee]);
  const [reference,setReference]=useState('');
  const [approvalFeedback, setApprovalFeedback] = useState('');
  const [checklist, setChecklist] = useState(() => REQUIRED_CHECKLIST.map(item=>({item,checked:false})));

  if (!request) return null;

  const sla = getRequestSla(request);
  const nextAction = getRequestNextAction(request);
  const deadline = new Date(request.deadline);
  const canProduce = isAdmin || (currentUser.role === 'designer' && request.assignee_id === currentUser.id);
  const canApprove = isAdmin || (currentUser.role === 'art_director' && canReview(currentUser, request));
  const showAdjustments = !request.archived_at && needsProductionAdjustments(request);

  const advanceProduction = async (status: RequestStatus) => {
    setAdvancing(true);
    try {
      await onUpdateStatus(request.id, status);
    } finally {
      setAdvancing(false);
    }
  };

  const handlePostComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;

    onAddComment(request.id, {
      user_id: currentUser.id,
      user_name: currentUser.name,
      user_avatar: currentUser.avatar_url,
      user_role: currentUser.role,
      content: commentText.trim(),
      is_adjustment: isAdjustment,
      resolved: false,
      version_number: request.current_version,
    });

    setCommentText('');
    setIsAdjustment(false);
  };

  const handleApprovalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    const saved = await onSubmitApproval(request.id, {
      decision: approvalDecision,
      feedback: approvalFeedback.trim() || APPROVAL_LABELS[approvalDecision],
      checklist,
      delivery_reference:reference.trim(),
    });
    setSubmitting(false);
    if (saved) {setApprovalFeedback('');setReference('');}
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={request.title}
      maxWidth="5xl"
    >
      <div className="space-y-6 [overflow-wrap:anywhere]">
        {request.status==='approved' && !request.approvals.some(a=>a.decision!=='changes_requested') && (
          <p className="text-sm text-[var(--bv-text-muted)]">Conclusão legada sem parecer registrado.</p>
        )}
        {request.archived_at && <p className="text-sm text-[var(--bv-text-muted)]">Demanda arquivada.</p>}
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--bv-border)]">
          <div>
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span className="font-mono text-xs font-bold px-2 py-0.5 bg-[var(--bv-card-subtle)] text-[var(--bv-text-muted)] rounded">
                {request.code}
              </span>
              <span 
                className="text-xs font-semibold px-2.5 py-0.5 rounded-full text-white"
                style={{ backgroundColor: STATUS_COLORS[request.status], color: ['approved', 'client_approval'].includes(request.status) ? '#111820' : undefined }}
              >
                {STATUS_LABELS[request.status]}
              </span>
              <Badge variant={request.priority === 'urgent' ? 'danger' : 'neutral'}>
                Prioridade {PRIORITY_LABELS[request.priority]}
              </Badge>
              <Badge variant={sla.isOverdue ? 'danger' : sla.status === 'critical' ? 'warning' : sla.status === 'unknown' ? 'neutral' : 'success'} dot>
                {sla.label}
              </Badge>
            </div>
            {request.status === 'approved' && request.completed_at && (
              <p className="text-xs text-[var(--bv-text-muted)]">Concluída em {new Date(request.completed_at).toLocaleString('pt-BR')}</p>
            )}
          </div>

          {/* Quick Status Advance Button */}
          <div className="flex items-center gap-2">
            {canProduce && !request.archived_at && request.status !== 'approved' && (
              <select
                aria-label="Etapa da demanda"
                disabled={advancing}
                value={request.status}
                onChange={(e) => {
                  const target = e.target.value as RequestStatus;
                  const check = canTransition(request.status, target, currentUser.role);
                  if (!check.allowed) {
                    alert(check.reason);
                    return;
                  }
                  if(target==='approved'){setActiveTab('approval');return;}
                  onUpdateStatus(request.id, target);
                }}
                className="hub-field max-w-full rounded-lg border px-3 text-sm font-medium"
              >
                <option value="backlog">1. Triagem / Backlog</option>
                <option value="in_progress">2. Em Produção</option>
                <option value="review">3. Revisão Criativa / QA</option>
                <option value="client_approval">4. Aprovação do Solicitante</option>
                {canReview(currentUser,request) && ['review','client_approval'].includes(request.status) && <option value="approved">Registrar aprovação</option>}
              </select>
            )}
          </div>
        </div>

        {nextAction.kind !== 'none' && (
          <section aria-label="Próxima ação" className="hub-panel space-y-2 rounded-xl border border-slate-300 p-4 dark:border-[var(--bv-border)]">
            <h3 className="text-sm font-semibold">Próxima ação</h3>
            <p className="text-sm">{nextAction.text}.</p>
            {Number.isFinite(deadline.getTime()) && (
              <p className="text-xs text-[var(--bv-text-muted)]">
                Prazo da demanda <time dateTime={deadline.toISOString()}>{deadline.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</time>
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {nextAction.kind === 'assign' && isAdmin && (
                <Button type="button" size="sm" onClick={() => { setActiveTab('briefing'); setFocusAssignee(true); }}>
                  Definir responsável
                </Button>
              )}
              {(nextAction.kind === 'start' || nextAction.kind === 'submit') && canProduce && (
                <Button type="button" size="sm" loading={advancing} onClick={() => void advanceProduction(nextAction.kind === 'start' ? 'in_progress' : 'review')}>
                  {nextAction.kind === 'start' ? 'Iniciar produção' : 'Enviar para revisão'}
                </Button>
              )}
              {nextAction.kind === 'review' && canApprove && activeTab !== 'approval' && (
                <Button type="button" size="sm" onClick={() => setActiveTab('approval')}>Registrar parecer</Button>
              )}
              {showAdjustments && activeTab !== 'approval' && (
                <Button type="button" size="sm" variant="outline" onClick={() => setActiveTab('approval')}>Ver ajustes solicitados</Button>
              )}
            </div>
          </section>
        )}

        {!request.archived_at && (isAdmin || canReview(currentUser, request)) && (
          <div className="flex flex-wrap items-end gap-3">
            {isAdmin && (
              <label className="min-w-0 text-sm font-medium">
                Aprovador
                <select className="hub-field mt-1 block max-w-full rounded-lg border px-3" value={request.approver_id ?? ''}
                  onChange={async event => {
                    try {
                      onRefresh((await apiClient.assignApprover(request.id, event.target.value || null)).request);
                    } catch (error) {
                      alert(error instanceof Error ? error.message : 'Não foi possível salvar a alteração.');
                    }
                  }}>
                  <option value="">Sem aprovador delegado</option>
                  {users.filter(user => user.active !== false && user.role === 'art_director').map(user => (
                    <option key={user.id} value={user.id}>{user.name}</option>
                  ))}
                </select>
              </label>
            )}
            {(['reopen', 'archive'] as const).filter(action => action === 'reopen' ? request.status === 'approved' : isAdmin).map(action => (
              <Button key={action} variant={action === 'archive' ? 'danger' : 'outline'} onClick={async () => {
                const reason = window.prompt('Informe o motivo');
                if (!reason?.trim()) return;
                try {
                  onRefresh((await apiClient.lifecycle(request.id, action, reason)).request);
                  onClose();
                } catch (error) {
                  alert(error instanceof Error ? error.message : 'Não foi possível salvar a alteração.');
                }
              }}>
                {action === 'reopen' ? 'Reabrir' : 'Arquivar'}
              </Button>
            ))}
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-x-2 border-b border-[var(--bv-border)]">
          <button
            onClick={() => setActiveTab('briefing')}
            aria-pressed={activeTab === 'briefing'}
            className={`flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border-b-2 transition-all ${
              activeTab === 'briefing'
                ? 'border-[var(--bv-focus)] text-[var(--bv-link)]'
                : 'border-transparent text-[var(--bv-text-muted)] hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Briefing & Specs
          </button>

          <button
            onClick={() => setActiveTab('comments')}
            aria-pressed={activeTab === 'comments'}
            className={`flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border-b-2 transition-all ${
              activeTab === 'comments'
                ? 'border-[var(--bv-focus)] text-[var(--bv-link)]'
                : 'border-transparent text-[var(--bv-text-muted)] hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Ajustes & Comentários ({request.comments.length})
          </button>

          {<button
            onClick={() => setActiveTab('approval')}
            aria-pressed={activeTab === 'approval'}
            className={`flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border-b-2 transition-all ${
              activeTab === 'approval'
                ? 'border-[var(--bv-focus)] text-[var(--bv-link)]'
                : 'border-transparent text-[var(--bv-text-muted)] hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Aprovação Formal ({request.approvals.length})
          </button>}
          <button type="button" onClick={() => setActiveTab('history')} aria-pressed={activeTab === 'history'}
            className={`flex items-center gap-1.5 border-b-2 px-4 py-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-[var(--bv-focus)] ${
              activeTab === 'history'
                ? 'border-[var(--bv-focus)] text-[var(--bv-link)]'
                : 'border-transparent text-[var(--bv-text-muted)] hover:text-[var(--bv-text)]'
            }`}>
            <History aria-hidden="true" className="size-3.5" />
            Histórico
          </button>
        </div>

        {activeTab === 'history' && <RequestTimeline request={request} />}

        {/* Tab 1: Briefing & Specs */}
        {activeTab === 'briefing' && (
          <div className="space-y-6">
            <div className="bg-[var(--bv-card-subtle)] rounded-xl p-4 border border-[var(--bv-border)]">
              <h3 className="text-xs font-bold text-[var(--bv-text-muted)] uppercase tracking-wider mb-2">
                Objetivo do Negócio
              </h3>
              <p className="text-xs text-[var(--bv-text)] leading-relaxed whitespace-pre-wrap">
                {request.description}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-[var(--bv-border)] bg-[var(--bv-card-subtle)] space-y-3">
                <h4 className="text-xs font-bold text-[var(--bv-text)] uppercase tracking-wider">
                  Diretrizes de Comunicação
                </h4>
                <div>
                  <span className="text-[11px] font-semibold text-[var(--bv-text-muted)] block">Público-Alvo</span>
                  <p className="text-xs text-[var(--bv-text)] font-medium">{request.briefing.target_audience}</p>
                </div>
                <div>
                  <span className="text-[11px] font-semibold text-[var(--bv-text-muted)] block">Mensagem Principal</span>
                  <p className="text-xs text-[var(--bv-text)] font-medium">{request.briefing.key_message}</p>
                </div>
                {request.briefing.cta_text && (
                  <div>
                    <span className="text-[11px] font-semibold text-[var(--bv-text-muted)] block">Chamada para Ação (CTA)</span>
                    <p className="text-xs font-semibold text-[var(--bv-warning)]">{request.briefing.cta_text}</p>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-xl border border-[var(--bv-border)] bg-[var(--bv-card-subtle)] space-y-3">
                <h4 className="text-xs font-bold text-[var(--bv-text)] uppercase tracking-wider">
                  Especificações & Prazos
                </h4>
                {request.briefing.print_width && request.briefing.print_height && request.briefing.print_unit && (
                  <div>
                    <span className="block text-[11px] font-semibold text-[var(--bv-text-muted)]">Dimensões finais (largura × altura)</span>
                    <p className="text-xs font-medium text-[var(--bv-text)]">
                      {request.briefing.print_width.toLocaleString('pt-BR', { maximumFractionDigits: 15 })} × {request.briefing.print_height.toLocaleString('pt-BR', { maximumFractionDigits: 15 })} {request.briefing.print_unit}
                    </p>
                  </div>
                )}
                {request.briefing.specs && (
                  <div>
                    <span className="text-[11px] font-semibold text-[var(--bv-text-muted)] block">
                      Dimensões e Especificações do Formato
                    </span>
                    <p className="text-xs text-[var(--bv-text)] font-medium whitespace-pre-wrap">
                      {request.briefing.specs}
                    </p>
                  </div>
                )}
                <div className="flex justify-between text-xs py-1 border-b border-[var(--bv-border-subtle)]">
                  <span className="text-[var(--bv-text-muted)]">Solicitante:</span>
                  <span className="font-semibold text-[var(--bv-text)]">{request.requester_name}</span>
                </div>
                <div className="space-y-1 border-b border-slate-100 py-1 dark:border-slate-800">
                  <label htmlFor="request-assignee" className="text-xs text-[var(--bv-text-muted)]">
                    Responsável pela execução:
                  </label>
                  {isAdmin ? (
                    <>
                      <select
                        id="request-assignee"
                        ref={assigneeRef}
                        value={request.assignee_id ?? ''}
                        onChange={(event) => onAssignRequest(request.id, event.target.value || null)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-[var(--bv-focus)] focus:outline-none dark:border-[var(--bv-border)] dark:bg-[var(--bv-surface)] dark:text-slate-200"
                      >
                        <option value="">Aguardando alocação</option>
                        {users.filter(person=>person.active!==false && ['designer','admin'].includes(person.role)).map((user) => (
                          <option key={user.id} value={user.id}>{user.name}</option>
                        ))}
                      </select>
                      <p className="text-[10px] text-[var(--bv-text-muted)]">
                        Quem executa a solicitação; não altera quem registra a aprovação.
                      </p>
                    </>
                  ) : (
                    <p className="text-xs font-semibold text-[var(--bv-link)]">
                      {request.assignee_name || 'Aguardando alocação'}
                    </p>
                  )}
                </div>
                <div className="flex justify-between text-xs py-1 border-b border-[var(--bv-border-subtle)]">
                  <span className="text-[var(--bv-text-muted)]">Horas Estimadas:</span>
                  <span className="font-semibold text-[var(--bv-text)]">{request.estimated_hours}h</span>
                </div>
                <div className="flex justify-between text-xs py-1">
                  <span className="text-[var(--bv-text-muted)]">Prazo de Entrega:</span>
                  <span className="font-semibold text-[var(--bv-text)] font-mono">
                    {new Date(request.deadline).toLocaleString('pt-BR')}
                  </span>
                </div>
              </div>
            </div>

            {(request.briefing.delivery_email || request.briefing.delivery_whatsapp) && (
              <div className="rounded-xl border border-[var(--bv-border)] bg-[var(--bv-card-subtle)] p-4">
                <h4 className="text-xs font-bold text-[var(--bv-text)] uppercase tracking-wider mb-3">
                  Contato para envio dos arquivos
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {request.briefing.delivery_email && (
                    <div>
                      <span className="text-[11px] font-semibold text-[var(--bv-text-muted)] block">E-mail</span>
                      <a className="font-medium text-[var(--bv-link)] break-all" href={`mailto:${request.briefing.delivery_email}`}>
                        {request.briefing.delivery_email}
                      </a>
                    </div>
                  )}
                  {request.briefing.delivery_whatsapp && (
                    <div>
                      <span className="text-[11px] font-semibold text-[var(--bv-text-muted)] block">WhatsApp</span>
                      <a
                        className="font-medium text-[var(--bv-link)]"
                        href={`https://wa.me/${request.briefing.delivery_whatsapp.replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {request.briefing.delivery_whatsapp}
                      </a>
                    </div>
                  )}
                </div>
              </div>
            )}

            {request.briefing.mandatory_elements && request.briefing.mandatory_elements.length > 0 && (
              <div>
                <h4 className="text-xs font-bold text-[var(--bv-text-muted)] uppercase tracking-wider mb-2">
                  Elementos Obrigatórios
                </h4>
                <div className="flex flex-wrap gap-2">
                  {request.briefing.mandatory_elements.map((item, idx) => (
                    <span key={idx} className="text-xs px-2.5 py-1 bg-[var(--bv-selection)] text-[var(--bv-selection-text)] rounded-md font-medium border border-[var(--bv-border)]">
                      ✓ {item}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Comentários & Ajustes */}
        {activeTab === 'comments' && (
          <div className="space-y-4">
            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {request.comments.length === 0 ? (
                <div className="p-6 text-center text-sm text-[var(--bv-text-muted)]">
                  Nenhum comentário ou solicitação de ajuste registrada.
                </div>
              ) : (
                request.comments.map((comm) => (
                  <div
                    key={comm.id}
                    className={`p-3.5 rounded-xl border ${
                      comm.is_adjustment
                        ? 'bg-amber-50/60 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/50'
                        : 'bg-[var(--bv-card-subtle)] border-[var(--bv-border)]'
                    }`}
                  >
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <img
                          src={comm.user_avatar}
                          alt={comm.user_name}
                          className="w-5 h-5 rounded-full object-cover"
                        />
                        <span className="text-xs font-bold text-[var(--bv-text)]">{comm.user_name}</span>
                        {comm.is_adjustment && (
                          <Badge variant="warning" size="sm">Ajuste solicitado</Badge>
                        )}
                      </div>
                      <span className="text-xs text-[var(--bv-text-muted)]">
                        {new Date(comm.created_at).toLocaleString('pt-BR')}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--bv-text-muted)] whitespace-pre-wrap">{comm.content}</p>
                  </div>
                ))
              )}
            </div>

            {/* Comment Form */}
            <form onSubmit={handlePostComment} className="pt-3 border-t border-[var(--bv-border)] space-y-2">
              <div className="flex items-center gap-2 mb-1">
                <input
                  type="checkbox"
                  id="chk-adj"
                  checked={isAdjustment}
                  onChange={(e) => setIsAdjustment(e.target.checked)}
                  className="rounded accent-[var(--bv-action)]"
                />
                <label htmlFor="chk-adj" className="text-xs font-semibold text-[var(--bv-text-muted)] cursor-pointer">
                  Marcar como Solicitação de Alteração / Refação
                </label>
              </div>

              <div className="flex flex-wrap items-end gap-2">
                <textarea
                  rows={2}
                  aria-label="Comentário"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Escreva seu feedback ou aponte os ajustes desejados..."
                  className="hub-field min-w-0 basis-full rounded-lg border px-3 py-2 text-sm sm:flex-1"
                />
                <Button type="submit" variant="accent" icon={<Send className="w-3.5 h-3.5" />}>
                  Enviar
                </Button>
              </div>
            </form>
          </div>
        )}

        {/* Tab 4: Aprovação Formal */}
        {activeTab === 'approval' && (
          <div className="space-y-5">
            {/* Past Approvals Audit */}
            {request.approvals.length > 0 && (
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-[var(--bv-text-muted)] uppercase tracking-wider">
                  Histórico de Pareceres
                </h4>
                {request.approvals.map((app) => (
                  <div key={app.id} className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-800/40 bg-emerald-50/40 dark:bg-emerald-950/20">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[var(--bv-success)]" />
                        <span className="text-xs font-bold text-[var(--bv-text)]">Parecer registrado por: {app.reviewer_name}</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 rounded">
                          {APPROVAL_LABELS[app.decision]}
                        </span>
                      </div>
                      <span className="text-[10px] text-[var(--bv-text-muted)]">
                        {new Date(app.created_at).toLocaleString('pt-BR')}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--bv-text-muted)] italic">"{app.feedback}"</p>
                    {app.delivery_reference && <p className="break-all text-sm">Referência: {app.delivery_reference}</p>}
                  </div>
                ))}
              </div>
            )}

            {!request.archived_at && canReview(currentUser,request) && (request.status === 'review' || request.status === 'client_approval') && (
              <fieldset disabled={submitting} className="p-5 bg-[var(--bv-card-subtle)] rounded-xl border border-[var(--bv-border)]">
                <h4 className="text-xs font-bold text-[var(--bv-text)] uppercase tracking-wider mb-3">
                  Emitir Parecer de Aprovação Formal
                </h4>

                <form onSubmit={handleApprovalSubmit} className="space-y-4">
                  {/* Decision Radio */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <label className={`p-3 rounded-xl border cursor-pointer flex items-center gap-2 transition-all ${
                      approvalDecision === 'approved' ? 'bg-emerald-50/70 dark:bg-[var(--bv-selection)] border-[#B4C70E] ring-1 ring-[#B4C70E]' : 'bg-[var(--bv-surface)] border-[var(--bv-border)]'
                    }`}>
                      <input
                        type="radio"
                        name="decision"
                        value="approved"
                        checked={approvalDecision === 'approved'}
                        onChange={() => setApprovalDecision('approved')}
                        className="accent-[var(--bv-success)]"
                      />
                      <span className="text-xs font-semibold text-[var(--bv-text)]">Aprovar sem Ressalvas</span>
                    </label>

                    <label className={`p-3 rounded-xl border cursor-pointer flex items-center gap-2 transition-all ${
                      approvalDecision === 'approved_with_notes' ? 'bg-amber-50 dark:bg-amber-950/30 border-[#D26C00] ring-1 ring-[#D26C00]' : 'bg-[var(--bv-surface)] border-[var(--bv-border)]'
                    }`}>
                      <input
                        type="radio"
                        name="decision"
                        value="approved_with_notes"
                        checked={approvalDecision === 'approved_with_notes'}
                        onChange={() => setApprovalDecision('approved_with_notes')}
                        className="accent-[var(--bv-action)]"
                      />
                      <span className="text-xs font-semibold text-[var(--bv-text)]">Aprovar com Ressalvas</span>
                    </label>

                    <label className={`p-3 rounded-xl border cursor-pointer flex items-center gap-2 transition-all ${
                      approvalDecision === 'changes_requested' ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-500 ring-1 ring-rose-500' : 'bg-[var(--bv-surface)] border-[var(--bv-border)]'
                    }`}>
                      <input
                        type="radio"
                        name="decision"
                        value="changes_requested"
                        checked={approvalDecision === 'changes_requested'}
                        onChange={() => setApprovalDecision('changes_requested')}
                        className="text-rose-500 focus:ring-rose-500"
                      />
                      <span className="text-xs font-semibold text-[var(--bv-text)]">Solicitar Ajustes</span>
                    </label>
                  </div>

                  {/* Compliance Checklist */}
                  <div>
                    <label className="block text-xs font-bold text-[var(--bv-text-muted)] mb-2">
                      Checklist de Conformidade de Marca
                    </label>
                    <div className="space-y-2">
                      {checklist.map((item, idx) => (
                        <label key={idx} className="flex items-center gap-2 text-xs text-[var(--bv-text-muted)] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={item.checked}
                            onChange={(e) => {
                              setChecklist(checklist.map((entry, i) => i === idx ? { ...entry, checked: e.target.checked } : entry));
                            }}
                            className="rounded accent-[var(--bv-focus)]"
                          />
                          <span>{item.item}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Feedback note */}
                  <div>
                    <label className="block text-xs font-semibold text-[var(--bv-text-muted)] mb-1">
                      Parecer Técnico / Observações
                    </label>
                    <textarea
                      rows={2}
                      value={approvalFeedback}
                      onChange={(e) => setApprovalFeedback(e.target.value)}
                      placeholder="Escreva comentários para a equipe ou observações para o relatório executivo..."
                      className="w-full px-3 py-1.5 text-xs bg-[var(--bv-surface)] border border-slate-300 dark:border-[var(--bv-border)] text-[var(--bv-text)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--bv-focus)]/25 focus:border-[var(--bv-focus)]"
                    />
                  </div>

                  <label className="block text-sm">Referência da entrega (opcional)<input className="mt-1 block w-full rounded border px-2 py-1" maxLength={2000} value={reference} onChange={e=>setReference(e.target.value)}/></label>
                  <div className="flex justify-end">
                    <Button type="submit" variant="primary" icon={<ShieldCheck className="w-4 h-4" />}>
                      Registrar Decisão no Sistema
                    </Button>
                  </div>
                </form>
              </fieldset>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
};
