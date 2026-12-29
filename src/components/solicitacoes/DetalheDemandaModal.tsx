import { apiClient } from '../../services/apiClient';
import { REQUIRED_CHECKLIST, canReview, canReviewOwnMaterial } from '../../utils/requestRules';
import React, { useState } from 'react';
import { 
  CreativeRequest, 
  UserProfile, 
  RequestStatus, 
  ApprovalInput,
  CommentInput,
  ApprovalDecision,
  RequestFile,
} from '../../types';
import { Modal } from '../ui/Modal';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { RequestProgress, RequestTimeline } from './RequestTimeline';
import { getRequestSla } from '../../utils/sla';
import { getRequestNextAction, needsProductionAdjustments } from '../../utils/requestNextAction';
import { APPROVAL_LABELS, STATUS_LABELS, STATUS_COLORS, PRIORITY_LABELS, canTransition } from '../../utils/workflow';
import { 
  CheckCircle2, 
  MessageSquare, 
  FileText,
  History,
  Send,
  ShieldCheck,
  Paperclip,
  Download,
  FilePlus2
} from 'lucide-react';

interface DetalheDemandaModalProps {
  initialApproval: boolean;
  inline?: boolean;
  onRefresh: (request: CreativeRequest)=>void;
  request: CreativeRequest | null;
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  departments: import('../../types').Department[];
  users: UserProfile[];
  isAdmin: boolean;
  onUpdateStatus: (id: string, status: RequestStatus, delivery?: { fileId: string; guidance: string }) => Promise<void>;
  onAssignRequest: (id: string, assigneeId: string | null) => void;
  onAddComment: (requestId: string, commentData: CommentInput) => Promise<void>;
  onSubmitApproval: (requestId: string, approval: ApprovalInput) => Promise<boolean>;
}

export const DetalheDemandaModal: React.FC<DetalheDemandaModalProps> = ({
  initialApproval,
  inline,
  onRefresh,
  request,
  isOpen,
  onClose,
  currentUser,
  users,
  departments,
  isAdmin,
  onUpdateStatus,
  onAssignRequest,
  onAddComment,
  onSubmitApproval,
}) => {
  const [activeTab, setActiveTab] = useState<'briefing' | 'comments' | 'approval' | 'history' | 'files'>(initialApproval?'approval':'briefing');
  const [files, setFiles] = useState<RequestFile[]>(request?.files ?? []);
  const [filesLoading, setFilesLoading] = useState(false);
  const [fileUploading, setFileUploading] = useState(false);
  const [fileError, setFileError] = useState('');
  const [handoffOpen, setHandoffOpen] = useState(false);
  const [handoffFile, setHandoffFile] = useState('');
  const [handoffGuidance, setHandoffGuidance] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [referenceFileIds, setReferenceFileIds] = useState<string[]>([]);
  const fileInput = React.useRef<HTMLInputElement>(null);

  // New Comment Form State
  const [posting, setPosting] = useState(false);
  const [commentError, setCommentError] = useState('');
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
  React.useEffect(() => {
    if (!request) { setFiles([]); return; }
    let active = true;
    setFiles(request.files ?? []);
    setFileError('');
    setFilesLoading(true);
    void apiClient.getRequestFiles(request.id).then(result => {
      if (active) setFiles(result.files);
    }).catch(error => {
      if (active) setFileError(error instanceof Error ? error.message : 'Não foi possível carregar os arquivos.');
    }).finally(() => {
      if (active) setFilesLoading(false);
    });
    return () => { active = false; };
  }, [request?.id]);
  const [reference,setReference]=useState('');
  const [approvalFeedback, setApprovalFeedback] = useState('');
  const [checklist, setChecklist] = useState(() => REQUIRED_CHECKLIST.map(item=>({item,checked:false})));

  if (!request) return null;

  const sla = getRequestSla(request);
  const nextAction = getRequestNextAction(request);
  const deadline = new Date(request.deadline);
  const canProduce = isAdmin || (currentUser.role === 'designer' && request.assignee_id === currentUser.id);
  const canApprove = isAdmin || (currentUser.role === 'art_director' && canReview(currentUser, request));
  const requesterCanReview = canReviewOwnMaterial(currentUser, request);
  const approvalVersion = request.versions?.find(version => version.version_number === request.current_version && version.file_id);
  const materialUrl = approvalVersion?.file_id
    ? '/api/requests/' + encodeURIComponent(request.id) + '/files/' + encodeURIComponent(approvalVersion.file_id) : '';
  const productionFiles = files.filter(file => file.uploader_id !== request.requester_id);
  const canUploadFiles = !request.archived_at && (isAdmin
    || (currentUser.role === 'requester' && request.requester_id === currentUser.id)
    || (currentUser.role === 'designer' && request.assignee_id === currentUser.id)
    || (currentUser.role === 'art_director' && request.approver_id === currentUser.id));
  const showAdjustments = !request.archived_at && needsProductionAdjustments(request);

  const handleUploadFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setFileError('');
    setFileUploading(true);
    try {
      const result = await apiClient.uploadRequestFile(request.id, file);
      const nextFiles = [...files, result.file];
      setFiles(nextFiles);
      onRefresh({ ...request, files: nextFiles, history: result.history });
    } catch (error) {
      setFileError(error instanceof Error ? error.message : 'Não foi possível enviar o arquivo.');
    } finally {
      setFileUploading(false);
    }
  };

  const advanceProduction = async (status: RequestStatus) => {
    setAdvancing(true);
    try {
      await onUpdateStatus(request.id, status);
    } finally {
      setAdvancing(false);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (posting || !commentText.trim()) return;
    setPosting(true);
    setCommentError('');
    try {
      await onAddComment(request.id, { content: commentText.trim(), is_adjustment: isAdjustment });
      setCommentText('');
      setIsAdjustment(false);
    } catch (error) {
      setCommentError(error instanceof Error ? error.message : 'Não foi possível enviar o comentário.');
    } finally {
      setPosting(false);
    }
  };

  const saveApproval = async (decision: ApprovalDecision, confirmedChecklist = checklist, feedback = approvalFeedback) => {
    if (submitting) return;
    setReviewError('');
    if (decision === 'changes_requested' && !feedback.trim()) {
      setReviewError('Descreva as alterações necessárias antes de enviar.');
      return;
    }
    setSubmitting(true);
    const saved = await onSubmitApproval(request.id, {
      decision,
      feedback: feedback.trim() || APPROVAL_LABELS[decision],
      checklist: confirmedChecklist,
      delivery_reference:reference.trim(),
      expected_version: request.current_version ?? 0,
      reference_file_ids: decision === 'changes_requested' ? referenceFileIds : [],
    });
    setSubmitting(false);
    if (saved) {setApprovalFeedback('');setReference('');setReferenceFileIds([]);}
  };

  const handleApprovalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void saveApproval(approvalDecision);
  };

  const confirmCompletion = () => {
    const items = REQUIRED_CHECKLIST.map(item => '• ' + item).join('\n');
    if (!window.confirm('Aprovar sem ressalvas e concluir a demanda? Ao confirmar, você declara que conferiu:\n\n' + items)) return;
    void saveApproval('approved', REQUIRED_CHECKLIST.map(item => ({ item, checked: true })), '');
  };

  const contents = (
      <div className="space-y-6">
        {request.status==='approved' && !request.approvals.some(a=>a.decision!=='changes_requested') && <p>Conclusão legada sem parecer registrado.</p>}
        {request.archived_at && <p>Demanda arquivada.</p>}
        {isAdmin && !request.archived_at && <label>Aprovador <select value={request.approver_id ?? ''} onChange={async e=>{try{onRefresh((await apiClient.assignApprover(request.id,e.target.value||null)).request);}catch(error){alert(error instanceof Error ? error.message : "Não foi possível salvar a alteração.");}}}><option value="">Sem aprovador delegado</option>{users.filter(u=>u.active!==false && u.role==='art_director').map(u=><option key={u.id} value={u.id}>{u.name}</option>)}</select></label>}
        {!request.archived_at && (isAdmin || canReview(currentUser,request)) && <div className="flex gap-2">{(['reopen','archive'] as const).filter(action=>action==='reopen'?request.status==='approved':isAdmin).map(action=><Button key={action} onClick={async()=>{const reason=window.prompt('Informe o motivo');if(!reason?.trim())return;try{onRefresh((await apiClient.lifecycle(request.id,action,reason)).request);onClose();}catch(error){alert(error instanceof Error ? error.message : "Não foi possível salvar a alteração.");}}}>{action==='reopen'?'Reabrir':'Arquivar'}</Button>)}</div>}
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span className="font-mono text-xs font-bold px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded">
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
              <p className="text-xs text-slate-500 dark:text-slate-400">Concluída em {new Date(request.completed_at).toLocaleString('pt-BR')}</p>
            )}
          </div>

          {/* Quick Status Advance Button */}
          <div className="flex items-center gap-2">
            {(canProduce || canReview(currentUser, request)) && !request.archived_at && request.status !== 'approved' && (
              <select
                disabled={advancing || submitting}
                value={request.status}
                onChange={(e) => {
                  const target = e.target.value as RequestStatus;
                  const check = canTransition(request.status, target, currentUser.role);
                  if (!check.allowed) {
                    alert(check.reason);
                    return;
                  }
                  if (target === 'approved') {
                    confirmCompletion();
                    return;
                  }
                  if (target === 'client_approval') {
                    setHandoffOpen(true);
                    return;
                  }
                  onUpdateStatus(request.id, target);
                }}
                className="text-xs font-semibold px-3 py-1.5 bg-white dark:bg-[#0E172E] border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 focus:outline-none"
              >
                <option value="backlog">1. Triagem / Backlog</option>
                <option value="in_progress">2. Em Produção</option>
                <option value="review">3. Revisão Criativa / QA</option>
                <option value="client_approval">4. Aprovação do Solicitante</option>
                {canReview(currentUser,request) && <option value="approved">5. Concluído e aprovado</option>}
              </select>
            )}
          </div>
        </div>

        {inline && <RequestProgress request={request} />}
        {request.status === 'review' && (canProduce || canApprove) && !handoffOpen && (
          <Button type="button" variant="outline" onClick={() => setHandoffOpen(true)}>Encaminhar material para aprovação</Button>
        )}
        {handoffOpen && request.status === 'review' && (canProduce || canApprove) && (
          <form className="hub-panel space-y-3 rounded-xl border border-[var(--bv-border)] p-4"
            onSubmit={async event => {
              event.preventDefault();
              if (!handoffFile || advancing) return;
              setAdvancing(true);
              try { await onUpdateStatus(request.id, 'client_approval', { fileId: handoffFile, guidance: handoffGuidance }); }
              finally { setAdvancing(false); }
            }}>
            <h3 className="font-bold">Encaminhar material para aprovação</h3>
            {productionFiles.length ? <label className="grid gap-1 text-sm">Arquivo desta versão
              <select required value={handoffFile} onChange={event => setHandoffFile(event.target.value)} className="hub-field rounded-lg border p-2">
                <option value="">Selecione um arquivo</option>
                {productionFiles.map(file => <option key={file.id} value={file.id}>{file.file_name}</option>)}
              </select>
            </label> : <Button type="button" variant="outline" onClick={() => setActiveTab('files')}>Adicionar arquivo da equipe nos anexos</Button>}
            <label className="grid gap-1 text-sm">Orientações para a revisão
              <textarea rows={2} maxLength={2000} value={handoffGuidance} onChange={event => setHandoffGuidance(event.target.value)} className="hub-field rounded-lg border p-2" />
            </label>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="ghost" disabled={advancing} onClick={() => setHandoffOpen(false)}>Cancelar</Button>
              <Button type="submit" loading={advancing} disabled={!handoffFile}>Enviar para aprovação</Button>
            </div>
          </form>
        )}
        {nextAction.kind !== 'none' && (
          <section aria-label="Próxima ação" className="hub-panel space-y-2 rounded-xl border border-slate-300 p-4 dark:border-slate-700">
            <h3 className="text-sm font-semibold">Próxima ação</h3>
            <p className="text-sm">{nextAction.text}.</p>
            {Number.isFinite(deadline.getTime()) && (
              <p className="text-xs text-slate-600 dark:text-slate-300">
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

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-x-2 border-b border-slate-200 dark:border-slate-800">
          <button
            onClick={() => setActiveTab('briefing')}
            aria-pressed={activeTab === 'briefing'}
            className={`flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border-b-2 transition-all ${
              activeTab === 'briefing'
                ? 'border-[#172F62] text-[#172F62] dark:border-[#B4C70E] dark:text-[#F8FAFC]'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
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
                ? 'border-[#172F62] text-[#172F62] dark:border-[#B4C70E] dark:text-[#F8FAFC]'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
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
                ? 'border-[#172F62] text-[#172F62] dark:border-[#B4C70E] dark:text-[#F8FAFC]'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Aprovação Formal ({request.approvals.length})
          </button>}
          <button type="button" onClick={() => setActiveTab('history')} aria-pressed={activeTab === 'history'}
            className={`flex items-center gap-1.5 border-b-2 px-4 py-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-blue-500 ${
              activeTab === 'history'
                ? 'border-[#172F62] text-[#172F62] dark:border-[#B4C70E] dark:text-[#F8FAFC]'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}>
            <History aria-hidden="true" className="size-3.5" />
            Histórico
          </button>
          <button type="button" onClick={() => setActiveTab('files')} aria-pressed={activeTab === 'files'}
            className={`flex items-center gap-1.5 border-b-2 px-4 py-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-blue-500 ${
              activeTab === 'files'
                ? 'border-[#172F62] text-[#172F62] dark:border-[#B4C70E] dark:text-[#F8FAFC]'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}>
            <Paperclip aria-hidden="true" className="size-3.5" />
            Arquivos ({files.length})
          </button>
        </div>

        {activeTab === 'history' && <RequestTimeline request={request} departments={departments} />}
        {activeTab === 'files' && (
          <section aria-label="Arquivos da demanda" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Arquivos da demanda</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">PDF, JPEG, PNG, WebP ou ZIP; até 4 MB por arquivo e 10 arquivos por demanda.</p>
              </div>
              {canUploadFiles && (
                <>
                  <input ref={fileInput} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.zip" className="sr-only"
                    aria-label="Selecionar arquivo para anexar" onChange={event => void handleUploadFile(event)} />
                  <Button type="button" size="sm" loading={fileUploading} disabled={files.length >= 10}
                    icon={<FilePlus2 aria-hidden="true" className="size-4" />}
                    onClick={() => fileInput.current?.click()}>
                    Adicionar arquivo
                  </Button>
                </>
              )}
            </div>
            {files.length >= 10 && <p className="text-xs text-slate-500">Limite de 10 arquivos por demanda atingido.</p>}
            {fileError && <p role="alert" className="text-sm text-rose-600 dark:text-rose-300">{fileError}</p>}
            {filesLoading ? <p role="status" className="text-sm text-slate-500">Carregando arquivos…</p>
              : files.length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700">Nenhum arquivo anexado.</p>
                : <ul className="space-y-2">
                  {files.map(file => (
                    <li key={file.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                      <div className="min-w-0">
                        <p className="break-all text-sm font-semibold text-slate-800 dark:text-slate-100">{file.file_name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {file.uploader_name} · {(file.size_bytes / 1024).toFixed(0)} KB · {new Date(file.created_at).toLocaleString('pt-BR')}
                        </p>
                      </div>
                      <a href={`/api/requests/${encodeURIComponent(request.id)}/files/${encodeURIComponent(file.id)}`}
                        className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-xs font-semibold text-[#172F62] hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-500 dark:text-blue-300 dark:hover:bg-slate-800">
                        <Download aria-hidden="true" className="size-4" />
                        Baixar
                      </a>
                    </li>
                  ))}
                </ul>}
          </section>
        )}

        {/* Tab 1: Briefing & Specs */}
        {activeTab === 'briefing' && (
          <div className="space-y-6">
            <div className="bg-slate-50 dark:bg-[#0A1329] rounded-xl p-4 border border-slate-200 dark:border-slate-800">
              <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                Objetivo do Negócio
              </h3>
              <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                {request.description}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0A1329] space-y-3">
                <h4 className="text-xs font-bold text-[#172F62] dark:text-[#F8FAFC] uppercase tracking-wider">
                  Diretrizes de Comunicação
                </h4>
                <div>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">Público-Alvo</span>
                  <p className="text-xs text-slate-800 dark:text-slate-200 font-medium">{request.briefing.target_audience}</p>
                </div>
                <div>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">Mensagem Principal</span>
                  <p className="text-xs text-slate-800 dark:text-slate-200 font-medium">{request.briefing.key_message}</p>
                </div>
                {request.briefing.cta_text && (
                  <div>
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">Chamada para Ação (CTA)</span>
                    <p className="text-xs font-semibold text-[#D26C00]">{request.briefing.cta_text}</p>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0A1329] space-y-3">
                <h4 className="text-xs font-bold text-[#172F62] dark:text-[#F8FAFC] uppercase tracking-wider">
                  Especificações & Prazos
                </h4>
                {request.briefing.print_width && request.briefing.print_height && request.briefing.print_unit && (
                  <div>
                    <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">Dimensões finais (largura × altura)</span>
                    <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                      {request.briefing.print_width.toLocaleString('pt-BR', { maximumFractionDigits: 15 })} × {request.briefing.print_height.toLocaleString('pt-BR', { maximumFractionDigits: 15 })} {request.briefing.print_unit}
                    </p>
                  </div>
                )}
                {request.briefing.specs && (
                  <div>
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
                      Dimensões e Especificações do Formato
                    </span>
                    <p className="text-xs text-slate-800 dark:text-slate-200 font-medium whitespace-pre-wrap">
                      {request.briefing.specs}
                    </p>
                  </div>
                )}
                <div className="flex justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400">Solicitante:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{request.requester_name}</span>
                </div>
                <div className="space-y-1 border-b border-slate-100 py-1 dark:border-slate-800">
                  <label htmlFor="request-assignee" className="text-xs text-slate-500 dark:text-slate-400">
                    Responsável pela execução:
                  </label>
                  {isAdmin ? (
                    <>
                      <select
                        id="request-assignee"
                        ref={assigneeRef}
                        value={request.assignee_id ?? ''}
                        onChange={(event) => onAssignRequest(request.id, event.target.value || null)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-[#172F62] focus:outline-none dark:border-slate-700 dark:bg-[#0E172E] dark:text-slate-200"
                      >
                        <option value="">Aguardando alocação</option>
                        {users.filter(person=>person.active!==false && ['designer','admin'].includes(person.role)).map((user) => (
                          <option key={user.id} value={user.id}>{user.name}</option>
                        ))}
                      </select>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        Quem executa a solicitação; não altera quem registra a aprovação.
                      </p>
                    </>
                  ) : (
                    <p className="text-xs font-semibold text-[#172F62] dark:text-[#B4C70E]">
                      {request.assignee_name || 'Aguardando alocação'}
                    </p>
                  )}
                </div>
                <div className="flex justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400">Horas Estimadas:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{request.estimated_hours}h</span>
                </div>
                <div className="flex justify-between text-xs py-1">
                  <span className="text-slate-500 dark:text-slate-400">Prazo de Entrega:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 font-mono">
                    {new Date(request.deadline).toLocaleString('pt-BR')}
                  </span>
                </div>
              </div>
            </div>

            {(request.briefing.delivery_email || request.briefing.delivery_whatsapp) && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0A1329] p-4">
                <h4 className="text-xs font-bold text-[#172F62] dark:text-[#F8FAFC] uppercase tracking-wider mb-3">
                  Contato para envio dos arquivos
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {request.briefing.delivery_email && (
                    <div>
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">E-mail</span>
                      <a className="font-medium text-[#172F62] dark:text-blue-300 break-all" href={`mailto:${request.briefing.delivery_email}`}>
                        {request.briefing.delivery_email}
                      </a>
                    </div>
                  )}
                  {request.briefing.delivery_whatsapp && (
                    <div>
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">WhatsApp</span>
                      <a
                        className="font-medium text-[#172F62] dark:text-blue-300"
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
                <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                  Elementos Obrigatórios
                </h4>
                <div className="flex flex-wrap gap-2">
                  {request.briefing.mandatory_elements.map((item, idx) => (
                    <span key={idx} className="text-xs px-2.5 py-1 bg-[#172F62]/10 text-[#172F62] dark:bg-[#172F62]/30 dark:text-[#F8FAFC] rounded-md font-medium border border-[#172F62]/20 dark:border-[#172F62]/40">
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
                <div className="p-6 text-center text-xs text-slate-400">
                  Nenhum comentário ou solicitação de ajuste registrada.
                </div>
              ) : (
                request.comments.map((comm) => (
                  <div
                    key={comm.id}
                    className={`p-3.5 rounded-xl border ${
                      comm.is_adjustment
                        ? 'bg-amber-50/60 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/50'
                        : 'bg-slate-50 dark:bg-[#0A1329] border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <img
                          src={comm.user_avatar}
                          alt={comm.user_name}
                          className="w-5 h-5 rounded-full object-cover"
                        />
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{comm.user_name}</span>
                        {comm.is_adjustment && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#D26C00] text-[#111820]">
                            Ajuste Solicitado
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-400">
                        {new Date(comm.created_at).toLocaleString('pt-BR')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{comm.content}</p>
                  </div>
                ))
              )}
            </div>

            {/* Comment Form */}
            <form onSubmit={handlePostComment} className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center gap-2 mb-1">
                <input
                  type="checkbox"
                  id="chk-adj"
                  disabled={posting}
                  checked={isAdjustment}
                  onChange={(e) => setIsAdjustment(e.target.checked)}
                  className="rounded text-[#D26C00] focus:ring-[#D26C00]"
                />
                <label htmlFor="chk-adj" className="text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                  Marcar como Solicitação de Alteração / Refação
                </label>
              </div>

              <div className="flex gap-2">
                <textarea
                  rows={2}
                  maxLength={5000}
                  disabled={posting}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Escreva seu feedback ou aponte os ajustes desejados..."
                  className="flex-1 px-3 py-2 text-xs bg-slate-50 dark:bg-[#0E172E] border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#172F62]/20 focus:border-[#172F62] dark:focus:ring-[#B4C70E]/30 dark:focus:border-[#B4C70E]"
                />
                <Button type="submit" disabled={posting || !commentText.trim()} variant="primary" size="sm" icon={<Send className="w-3.5 h-3.5" />}>
                  {posting ? 'Enviando…' : 'Enviar'}
                </Button>
              </div>
              {commentError && <p role="alert" className="hub-inline-alert">{commentError}</p>}
            </form>
          </div>
        )}

        {/* Tab 4: Aprovação Formal */}
        {activeTab === 'approval' && (
          <div className="space-y-5">
            {approvalVersion && materialUrl && <section className="hub-panel space-y-3 rounded-xl border border-[var(--bv-border)] p-4">
              <h3 className="break-words font-bold">Versão {approvalVersion.version_number} · {approvalVersion.file_name}</h3>
              <p className="text-xs text-[var(--bv-text-muted)]">Encaminhada em {new Date(approvalVersion.created_at).toLocaleString('pt-BR')}</p>
              {approvalVersion.changelog && <p className="break-words whitespace-pre-wrap text-sm">{approvalVersion.changelog}</p>}
              {['image/jpeg', 'image/png', 'image/webp'].includes(approvalVersion.file_type) && <a className="block w-fit rounded-xl" href={materialUrl + '?preview=1'} target="_blank" rel="noopener noreferrer" aria-label="Ampliar material">
                <img className="max-h-72 max-w-full rounded-xl object-contain" src={materialUrl + '?preview=1'} alt={approvalVersion.file_name} />
              </a>}
              <a className="inline-block text-sm font-semibold text-[var(--bv-chart-blue)] underline" href={materialUrl}>Baixar arquivo da versão</a>
            </section>}
            {requesterCanReview && <form className="hub-panel space-y-3 rounded-xl border border-[var(--bv-border)] p-4"
              onSubmit={event => { event.preventDefault(); void saveApproval('changes_requested', []); }}>
              <h3 className="font-bold">Seu parecer</h3>
              <label className="grid gap-1 text-sm">Quais alterações são necessárias?
                <textarea required rows={3} maxLength={5000} value={approvalFeedback} onChange={event => setApprovalFeedback(event.target.value)} className="hub-field rounded-xl border border-[var(--bv-border)] p-2" />
              </label>
              <fieldset className="space-y-2 text-sm">
                <legend className="font-semibold">Arquivos de referência para os ajustes</legend>
                {files.filter(file => file.uploader_id === currentUser.id).map(file => <label key={file.id} className="flex items-center gap-2 break-all">
                  <input type="checkbox" checked={referenceFileIds.includes(file.id)} onChange={event => {
                    setReferenceFileIds(current => event.target.checked ? [...current, file.id] : current.filter(id => id !== file.id));
                  }} /> {file.file_name}
                </label>)}
                <Button type="button" variant="ghost" size="sm" onClick={() => setActiveTab('files')}>Adicionar arquivo de referência</Button>
              </fieldset>
              {reviewError && <p role="alert" className="hub-inline-alert">{reviewError}</p>}
              <div className="flex flex-wrap gap-2">
                <Button type="submit" variant="outline" disabled={submitting}>Solicitar alterações</Button>
                <Button type="button" loading={submitting} onClick={() => {
                  if (confirm('Aprovar a versão ' + request.current_version + ' e concluir a solicitação?')) void saveApproval('approved', [], '');
                }}>Aprovar material</Button>
              </div>
            </form>}
            {/* Past Approvals Audit */}
            {request.approvals.length > 0 && (
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Histórico de Pareceres
                </h4>
                {request.approvals.map((app) => (
                  <div key={app.id} className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-800/40 bg-emerald-50/40 dark:bg-emerald-950/20">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[#B4C70E]" />
                        <span className="text-xs font-bold text-slate-900 dark:text-white">Parecer registrado por: {app.reviewer_name}</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 rounded">
                          {APPROVAL_LABELS[app.decision]}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400">
                        {new Date(app.created_at).toLocaleString('pt-BR')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 italic">"{app.feedback}"{app.version_number > 0 && ` · Versão ${app.version_number}`}</p>
                    {request.versions?.find(version => version.version_number === app.version_number)?.file_id && <a
                      className="mt-2 inline-block text-xs font-semibold text-[var(--bv-chart-blue)] underline"
                      href={'/api/requests/' + request.id + '/files/' + request.versions.find(version => version.version_number === app.version_number)!.file_id}>
                      Baixar versão avaliada
                    </a>}
                    {app.delivery_reference && <p className="break-all text-sm">Referência: {app.delivery_reference}</p>}
                    {!!app.reference_file_ids?.length && <ul className="mt-2 space-y-1 text-xs">
                      {files.filter(file => app.reference_file_ids?.includes(file.id)).map(file => <li key={file.id}>
                        <a className="break-all font-semibold text-[var(--bv-chart-blue)] underline"
                          href={'/api/requests/' + request.id + '/files/' + file.id}>{file.file_name}</a>
                      </li>)}
                    </ul>}
                  </div>
                ))}
              </div>
            )}

            {!request.archived_at && canReview(currentUser,request) && (request.status === 'review' || request.status === 'client_approval') && (
              <fieldset disabled={submitting} className="p-5 bg-slate-50 dark:bg-[#0A1329] rounded-xl border border-slate-200 dark:border-slate-800">
                <h4 className="text-xs font-bold text-[#172F62] dark:text-[#F8FAFC] uppercase tracking-wider mb-3">
                  Emitir Parecer de Aprovação Formal
                </h4>

                <form onSubmit={handleApprovalSubmit} className="space-y-4">
                  {reviewError && <p role="alert" className="hub-inline-alert">{reviewError}</p>}
                  {/* Decision Radio */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <label className={`p-3 rounded-xl border cursor-pointer flex items-center gap-2 transition-all ${
                      approvalDecision === 'approved' ? 'bg-emerald-50/70 dark:bg-[#172F62]/30 border-[#B4C70E] ring-1 ring-[#B4C70E]' : 'bg-white dark:bg-[#0E172E] border-slate-200 dark:border-slate-700'
                    }`}>
                      <input
                        type="radio"
                        name="decision"
                        value="approved"
                        checked={approvalDecision === 'approved'}
                        onChange={() => setApprovalDecision('approved')}
                        className="text-[#B4C70E] focus:ring-[#B4C70E]"
                      />
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">Aprovar sem Ressalvas</span>
                    </label>

                    <label className={`p-3 rounded-xl border cursor-pointer flex items-center gap-2 transition-all ${
                      approvalDecision === 'approved_with_notes' ? 'bg-amber-50 dark:bg-amber-950/30 border-[#D26C00] ring-1 ring-[#D26C00]' : 'bg-white dark:bg-[#0E172E] border-slate-200 dark:border-slate-700'
                    }`}>
                      <input
                        type="radio"
                        name="decision"
                        value="approved_with_notes"
                        checked={approvalDecision === 'approved_with_notes'}
                        onChange={() => setApprovalDecision('approved_with_notes')}
                        className="text-[#D26C00] focus:ring-[#D26C00]"
                      />
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">Aprovar com Ressalvas</span>
                    </label>

                    <label className={`p-3 rounded-xl border cursor-pointer flex items-center gap-2 transition-all ${
                      approvalDecision === 'changes_requested' ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-500 ring-1 ring-rose-500' : 'bg-white dark:bg-[#0E172E] border-slate-200 dark:border-slate-700'
                    }`}>
                      <input
                        type="radio"
                        name="decision"
                        value="changes_requested"
                        checked={approvalDecision === 'changes_requested'}
                        onChange={() => setApprovalDecision('changes_requested')}
                        className="text-rose-500 focus:ring-rose-500"
                      />
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">Solicitar Ajustes</span>
                    </label>
                  </div>

                  {/* Compliance Checklist */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                      Checklist de Conformidade de Marca
                    </label>
                    <div className="space-y-2">
                      {checklist.map((item, idx) => (
                        <label key={idx} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={item.checked}
                            onChange={(e) => {
                              setChecklist(checklist.map((entry, i) => i === idx ? { ...entry, checked: e.target.checked } : entry));
                            }}
                            className="rounded text-[#172F62] focus:ring-[#172F62]"
                          />
                          <span>{item.item}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Feedback note */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Parecer Técnico / Observações
                    </label>
                    <textarea
                      rows={2}
                      value={approvalFeedback}
                      onChange={(e) => setApprovalFeedback(e.target.value)}
                      placeholder="Escreva comentários para a equipe ou observações para o relatório executivo..."
                      className="w-full px-3 py-1.5 text-xs bg-white dark:bg-[#0E172E] border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#172F62]/20 focus:border-[#172F62] dark:focus:ring-[#B4C70E]/30 dark:focus:border-[#B4C70E]"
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
  );
  if (inline) return <section className="hub-panel rounded-2xl border border-[var(--bv-border)] p-4 sm:p-6">
    <div className="mb-5 space-y-2">
      <Button variant="ghost" size="sm" onClick={onClose}>Voltar</Button>
      <h2 className="break-words text-2xl font-bold">{request.title}</h2>
    </div>
    {contents}
  </section>;
  return <Modal isOpen={isOpen} onClose={onClose} title={request.title} maxWidth="5xl">{contents}</Modal>;
};
