import type { Department } from '../types';
import { PRIORITY_LABELS } from './workflow.js';

const labels: Record<string, string> = {
  title: 'Título', description: 'Objetivo e contexto', department_id: 'Departamento',
  priority: 'Prioridade', format: 'Formato', deadline: 'Prazo', estimated_hours: 'Horas estimadas', tags: 'Tags',
  'briefing.target_audience': 'Público-alvo', 'briefing.key_message': 'Mensagem principal',
  'briefing.cta_text': 'Chamada para ação', 'briefing.specs': 'Especificações',
  'briefing.mandatory_elements': 'Elementos obrigatórios', 'briefing.reference_links': 'Referências',
  'briefing.print_width': 'Largura', 'briefing.print_height': 'Altura', 'briefing.print_unit': 'Unidade',
  'briefing.campaign_name': 'Campanha', 'briefing.delivery_email': 'E-mail de entrega',
  'briefing.delivery_whatsapp': 'WhatsApp de entrega',
};

type Snapshot = Record<string, unknown>;
function field(snapshot: unknown, path: string) {
  return path.split('.').reduce<unknown>((value, key) =>
    value && typeof value === 'object' ? (value as Snapshot)[key] : undefined, snapshot);
}

export function editChanges(snapshot: Snapshot, departments: Department[]) {
  if (!snapshot?.before || !snapshot.after) return [];
  function format(key: string, value: unknown) {
    if (value == null || value === '') return 'Não informado';
    if (Array.isArray(value)) return value.join(', ') || 'Não informado';
    const text = String(value);
    if (key === 'priority' && Object.hasOwn(PRIORITY_LABELS, text)) return PRIORITY_LABELS[text as keyof typeof PRIORITY_LABELS];
    if (key === 'department_id') return departments.find(item => item.id === text)?.name ?? 'Departamento indisponível';
    if (key === 'deadline' && Number.isFinite(Date.parse(text))) {
      return new Date(text).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
    }
    return text;
  }
  return Object.entries(labels).flatMap(([key, label]) => {
    const previous = field(snapshot.before, key);
    const next = field(snapshot.after, key);
    if (JSON.stringify(previous ?? '') === JSON.stringify(next ?? '')) return [];
    const before = format(key, previous);
    const after = format(key, next);
    if (before === after && key !== 'department_id') return [];
    const hidden = key.startsWith('briefing.delivery_') || before === after;
    return [{ label, before: hidden ? '' : before, after: hidden ? '' : after }];
  });
}
