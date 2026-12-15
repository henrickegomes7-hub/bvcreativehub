import type { CreativeRequest } from '../types';

export function needsProductionAdjustments(request: CreativeRequest) {
  return request.status === 'in_progress' && (
    request.adjustments_requested ?? (request.approvals?.at(-1)?.decision === 'changes_requested')
  );
}

export function getRequestNextAction(request: CreativeRequest) {
  if (request.archived_at) return { kind: 'none', text: 'Solicitação arquivada' } as const;
  if (request.status === 'approved') return { kind: 'none', text: 'Aprovada e concluída' } as const;

  if (request.status === 'client_approval' && request.current_version > 0) {
    return { kind: 'review', text: 'O solicitante deve revisar o material e registrar seu parecer' } as const;
  }
  if (request.status === 'review' || request.status === 'client_approval') {
    const reviewer = request.approver_name || 'Administração';
    return { kind: 'review', text: `${reviewer} deve revisar a peça e registrar o parecer` } as const;
  }

  if (!request.assignee_id) {
    return { kind: 'assign', text: 'A administração deve definir quem vai produzir a peça' } as const;
  }

  const producer = request.assignee_name || 'A pessoa responsável';
  if (request.status === 'backlog') {
    return { kind: 'start', text: `${producer} deve iniciar a produção` } as const;
  }

  return {
    kind: 'submit',
    text: needsProductionAdjustments(request)
      ? `${producer} deve aplicar os ajustes e reenviar para revisão`
      : `${producer} deve preparar a peça e enviar para revisão`,
  } as const;
}
