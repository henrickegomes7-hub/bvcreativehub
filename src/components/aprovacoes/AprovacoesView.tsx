import { REQUIRED_CHECKLIST, canReview } from '../../utils/requestRules';
import React, { useState } from 'react';
import { CreativeRequest, ApprovalInput, ApprovalDecision } from '../../types';
import { APPROVAL_LABELS } from '../../utils/workflow';
import { getSlaStatus } from '../../utils/sla';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { 
  CheckCircle2, 
  RotateCcw, 
  Layers, 
  ShieldCheck,
  Mail,
  MessageCircle
} from 'lucide-react';

interface AprovacoesViewProps {
  requests: CreativeRequest[];
  onSubmitApproval: (requestId: string, approval: ApprovalInput) => Promise<boolean>;
  onSelectRequest: (id: string) => void;
}

export const AprovacoesView: React.FC<AprovacoesViewProps> = ({
  requests,
  onSubmitApproval,
  onSelectRequest,
}) => {
  // Filter items in review or client approval
  const pendingRequests = requests.filter(
    (r) => r.status === 'client_approval' || r.status === 'review'
  );

  const [selectedRequestId, setSelectedRequestId] = useState<string>(
    pendingRequests[0]?.id || ''
  );
  const activeRequest = pendingRequests.find(r => r.id === selectedRequestId) ?? pendingRequests[0];

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="hub-panel bg-[var(--bv-surface)] rounded-xl p-5 border border-slate-300/80 dark:border-[var(--bv-border)] shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-1.5 bg-[var(--bv-selection)] text-[var(--bv-link)] rounded-md">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <h2 className="text-lg font-bold text-[var(--bv-text)] tracking-tight">
              Portal de Aprovações & Qualidade Criativa
            </h2>
          </div>
          <p className="text-xs text-[var(--bv-text-muted)]">
            Espaço formal para registrar aprovação, conferir compliance de marca e solicitar ajustes. As artes são enviadas por WhatsApp ou e-mail, fora do sistema.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="warning" dot size="md">
            {pendingRequests.length} peças aguardando avaliação
          </Badge>
        </div>
      </div>

      {pendingRequests.length === 0 ? (
        <div className="hub-panel bg-[var(--bv-surface)] rounded-2xl p-12 text-center border border-slate-300/80 dark:border-[var(--bv-border)] shadow-sm">
          <CheckCircle2 className="w-12 h-12 text-[var(--bv-success)] mx-auto mb-3" />
          <h3 className="text-base font-bold text-[var(--bv-text)]">Tudo em dia! Nenhuma demanda pendente de aprovação.</h3>
          <p className="text-xs text-[var(--bv-text-muted)] mt-1">
            Não há solicitações aguardando parecer neste momento.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: List of Pending Items */}
          <div className="lg:col-span-4 hub-panel bg-[var(--bv-surface)] rounded-xl border border-slate-300/80 dark:border-[var(--bv-border)] shadow-sm p-3 space-y-2">
            <p className="text-xs font-bold text-[var(--bv-text-muted)] uppercase tracking-wider px-2 py-1">
              Fila de Peças para Validação
            </p>

            <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
              {pendingRequests.map((req) => {
                const isSelected = req.id === activeRequest?.id;
                const sla = getSlaStatus(req.deadline, false);

                return (
                  <button
                    key={req.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedRequestId(req.id)}
                    className={`w-full rounded-lg border p-3 text-left transition-colors focus-visible:outline-offset-0 ${
                      isSelected
                        ? 'border-[var(--bv-focus)] bg-[var(--bv-selection)]'
                        : 'border-[var(--bv-border)] hover:bg-[var(--bv-card-subtle)]'
                    }`}
                  >
                    <span className="mb-1 flex flex-wrap items-center justify-between gap-1 text-xs">
                      <span className="font-mono font-bold text-[var(--bv-text-muted)]">{req.code}</span>
                      <Badge variant={sla.status === 'overdue' ? 'danger' : sla.status === 'critical' ? 'warning' : 'neutral'} size="sm" dot>
                        {sla.label}
                      </Badge>
                    </span>

                    <span className="block text-sm font-semibold text-[var(--bv-text)] [overflow-wrap:anywhere]">{req.title}</span>
                    <span className="mt-1 block text-xs text-[var(--bv-text-muted)] [overflow-wrap:anywhere]">
                      Solicitante: {req.requester_name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Column: Visual Inspector & Decision Panel */}
          {activeRequest && (
            <ApprovalPanel key={activeRequest.id} activeRequest={activeRequest} onSubmitApproval={onSubmitApproval} onSelectRequest={onSelectRequest} />
          )}
        </div>
      )}
    </div>
  );
};

function ApprovalPanel({ activeRequest, onSubmitApproval, onSelectRequest }: Omit<AprovacoesViewProps, 'requests'> & { activeRequest: CreativeRequest }) {
  const [feedback, setFeedback] = useState('');
  const [reference,setReference]=useState('');
  const [checklist, setChecklist] = useState(() => REQUIRED_CHECKLIST.map(item=>({item,checked:false})));

  const [submitting, setSubmitting] = useState(false);
  const handleDecision = async (decision: ApprovalDecision) => {
    if (submitting) return;
    setSubmitting(true);
    const saved = await onSubmitApproval(activeRequest.id, {
      decision,
      feedback: feedback.trim() || APPROVAL_LABELS[decision],
      checklist,
      delivery_reference:reference.trim(),
    });
    setSubmitting(false);
    if (saved) setFeedback('');
  };

  return (
    <fieldset disabled={submitting} className="min-w-0 lg:col-span-8 hub-panel bg-[var(--bv-surface)] rounded-xl border border-slate-300/80 dark:border-[var(--bv-border)] shadow-sm p-5 space-y-6">
      {/* Request Info Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--bv-border-subtle)]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="font-mono text-xs font-bold px-2 py-0.5 bg-[var(--bv-card-subtle)] text-[var(--bv-text-muted)] rounded">
              {activeRequest.code}
            </span>
          </div>
          <h3 className="text-base font-bold text-[var(--bv-text)] [overflow-wrap:anywhere]">{activeRequest.title}</h3>
          <p className="mt-1 text-sm text-[var(--bv-text-muted)] [overflow-wrap:anywhere]">{activeRequest.description}</p>
        </div>
      </div>

      <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-xs text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-200">
        A arte é enviada ao solicitante fora do sistema, por WhatsApp ou e-mail. A aprovação abaixo registra somente o parecer e o checklist.
        {(activeRequest.briefing.delivery_email || activeRequest.briefing.delivery_whatsapp) && (
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 font-semibold">
            {activeRequest.briefing.delivery_email && (
              <a className="inline-flex min-w-0 items-center gap-1.5 underline [overflow-wrap:anywhere]" href={`mailto:${activeRequest.briefing.delivery_email}`}>
                <Mail className="h-3.5 w-3.5 shrink-0" />
                {activeRequest.briefing.delivery_email}
              </a>
            )}
            {activeRequest.briefing.delivery_whatsapp && (
              <a
                className="inline-flex items-center gap-1.5 underline"
                href={`https://wa.me/${activeRequest.briefing.delivery_whatsapp.replace(/\D/g, '')}`}
                target="_blank"
                rel="noreferrer"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                {activeRequest.briefing.delivery_whatsapp}
              </a>
            )}
          </div>
        )}
      </div>

      {/* Compliance Checklist */}
      <div className="p-4 bg-[var(--bv-card-subtle)] rounded-xl border border-[var(--bv-border)] space-y-2.5">
        <h4 className="text-xs font-bold text-[var(--bv-text)] uppercase tracking-wider">
          Checklist de Aprovação & Identidade Grupo BV
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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

      {/* Feedback Input */}
      <label className="block space-y-1">
        <span className="text-sm font-medium text-[var(--bv-text)]">
          Parecer do Revisor / Comentários
        </span>
        <textarea
          rows={2}
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          placeholder="Insira comentários, validações de texto ou instruções caso solicite alterações..."
          className="hub-field block w-full rounded-lg border px-3 py-2 text-sm"
        />
      </label>

      <label className="block text-sm font-medium">Referência da entrega (opcional)
        <input className="hub-field mt-1 block h-11 w-full rounded-lg border px-3 text-sm" maxLength={2000}
          value={reference} onChange={event => setReference(event.target.value)} />
      </label>
      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--bv-border)] pt-3">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onSelectRequest(activeRequest.id)}
        >
          Abrir Ficha Completa
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="danger"
            size="sm"
            onClick={() => handleDecision('changes_requested')}
            icon={<RotateCcw className="w-3.5 h-3.5" />}
          >
            Solicitar Ajustes
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleDecision('approved_with_notes')}
          >
            Aprovar com Ressalvas
          </Button>
          <Button
            variant="accent"
            size="sm"
            onClick={() => handleDecision('approved')}
            icon={<CheckCircle2 className="w-4 h-4" />}
          >
            Aprovar sem Ressalvas
          </Button>
        </div>
      </div>
    </fieldset>
  );
}
