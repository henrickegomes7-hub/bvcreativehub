import { isAssetFormat, PRINT_UNITS, requiresCustomAssetSpecs, requiresPrintDimensions } from '../constants/assetFormats.js';
import type { BriefingDetails, CreativeRequest, CreativeRequestEditableFields, RequestPriority, UserProfile } from '../types';

export const REQUIRED_CHECKLIST = [
  'Marca e identidade visual conferidas',
  'Conteúdo e ortografia conferidos',
  'Requisitos do briefing e informações obrigatórias conferidos',
];
export const ROLES = { requester: 'Solicitante', designer: 'Executor', art_director: 'Aprovador', admin: 'Administrador' };

export function canReview(user: Pick<UserProfile, 'id' | 'role'>, request: CreativeRequest): boolean {
  return user.role === 'admin' || (user.role === 'art_director' && request.approver_id === user.id);
}

export function canReviewOwnMaterial(user: Pick<UserProfile, 'id' | 'role'>, request: CreativeRequest): boolean {
  return user.role === 'requester' && request.requester_id === user.id && !request.archived_at &&
    request.status === 'client_approval' && Boolean(request.versions?.some(
      version => version.version_number === request.current_version && version.file_id,
    ));
}

type RequestInputResult =
  | { valid: true; data: CreativeRequestEditableFields }
  | { valid: false; errors: Record<string, string> };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPriority(value: unknown): value is RequestPriority {
  return value === 'low' || value === 'medium' || value === 'high' || value === 'urgent';
}

function isPrintUnit(value: unknown): value is BriefingDetails['print_unit'] {
  return typeof value === 'string' && PRINT_UNITS.some(unit => unit === value);
}

export function parseRequestInput(input: unknown): RequestInputResult {
  const errors: Record<string, string> = {};
  if (!isRecord(input)) {
    return { valid: false, errors: { form: 'Envie os dados da solicitação em um formato válido.' } };
  }
  const body = input;
  const text = (key: string, value: unknown, max: number, required = false) => {
    if ((required && (typeof value !== 'string' || !value.trim())) ||
        (value !== undefined && (typeof value !== 'string' || value.length > max))) errors[key] = `Informe um texto de até ${max} caracteres.`;
  };
  text('title', body.title, 255, true);
  text('description', body.description, 10000, true);
  text('department_id', body.department_id, 80, true);
  if (!isPriority(body.priority)) errors.priority = 'Selecione a prioridade.';
  if (!isAssetFormat(body.format)) errors.format = 'Selecione um formato do catálogo.';
  if (typeof body.deadline !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(body.deadline) || !Number.isFinite(Date.parse(body.deadline)) || new Date(body.deadline).toISOString() !== body.deadline.replace(/(\d{2}:\d{2}:\d{2})Z$/, '$1.000Z')) errors.deadline = 'Informe uma data e hora válidas.';
  if (typeof body.estimated_hours !== 'number' || !Number.isFinite(body.estimated_hours) || body.estimated_hours < 1 || body.estimated_hours > 1000) errors.estimated_hours = 'Informe de 1 a 1000 horas.';
  const list = (key: string, value: unknown, maxItems: number, maxLength: number) => {
    if (!Array.isArray(value) || value.length > maxItems || value.some(v => typeof v !== 'string' || v.length > maxLength)) errors[key] = `Use até ${maxItems} itens de ${maxLength} caracteres.`;
  };
  list('tags', body.tags, 30, 100);
  const b = body.briefing;
  if (!isRecord(b)) {
    errors.briefing = 'Preencha o briefing.';
    return { valid: false, errors };
  }
  const briefing = b;
  const validFormat = isAssetFormat(body.format) ? body.format : null;
  for (const [key,max] of Object.entries({target_audience:2000,key_message:2000,cta_text:500,specs:2000,campaign_name:255,delivery_email:254,delivery_whatsapp:20})) text('briefing.'+key,briefing[key],max);
  if (validFormat && requiresCustomAssetSpecs(validFormat)) text('briefing.specs',briefing.specs,2000,true);
  if (validFormat && requiresPrintDimensions(validFormat)) {
    for (const [key, label] of [['print_width', 'largura'], ['print_height', 'altura']]) {
      const value = briefing[key];
      if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
        errors['briefing.' + key] = `Informe uma ${label} maior que zero.`;
      }
    }
    if (!isPrintUnit(briefing.print_unit)) errors['briefing.print_unit'] = 'Selecione a unidade de medida.';
  } else if (['print_width', 'print_height', 'print_unit'].some(key => briefing[key] !== undefined)) {
    errors.briefing = 'As medidas de impressão só se aplicam a formatos físicos.';
  }
  list('briefing.mandatory_elements', briefing.mandatory_elements ?? [],30,500);
  list('briefing.reference_links', briefing.reference_links ?? [],20,2000);
  if (Array.isArray(briefing.reference_links) && briefing.reference_links.some((url: unknown) => typeof url !== 'string' || !/^https?:\/\/[^\s]+$/i.test(url))) errors['briefing.reference_links']='Use links iniciados por https:// ou http://.';
  if (typeof briefing.delivery_email !== 'string' || !briefing.delivery_email.trim()) {
    errors['briefing.delivery_email'] = 'Informe o e-mail para envio.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(briefing.delivery_email.trim())) {
    errors['briefing.delivery_email'] = 'Informe um e-mail válido.';
  }
  if (typeof briefing.delivery_whatsapp !== 'string' || !briefing.delivery_whatsapp.trim()) {
    errors['briefing.delivery_whatsapp'] = 'Informe o WhatsApp para envio.';
  } else if (!/^\+?[\d\s().-]+$/.test(briefing.delivery_whatsapp) || !/^\d{10,15}$/.test(briefing.delivery_whatsapp.replace(/\D/g, ''))) {
    errors['briefing.delivery_whatsapp'] = 'Informe um WhatsApp válido com DDD.';
  }
  if (briefing.campaign_id !== undefined && (typeof briefing.campaign_id !== 'string' ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(briefing.campaign_id))) {
    errors.briefing = 'Campanha inválida.';
  }
  const allowed = new Set(['campaign_id','target_audience','key_message','cta_text','specs','campaign_name','delivery_email','delivery_whatsapp','mandatory_elements','reference_links','print_width','print_height','print_unit']);
  if (Object.keys(briefing).some(key=>!allowed.has(key))) errors.briefing='O briefing contém campos desconhecidos.';
  if (Object.keys(errors).length) return { valid: false, errors };

  const tags = Array.isArray(body.tags) ? body.tags.filter((tag): tag is string => typeof tag === 'string').map(tag => tag.trim().slice(0, 100)) : [];
  const dataBriefing: BriefingDetails = {
    target_audience: typeof briefing.target_audience === 'string' ? briefing.target_audience.trim() : '',
    key_message: typeof briefing.key_message === 'string' ? briefing.key_message.trim() : '',
    cta_text: typeof briefing.cta_text === 'string' ? briefing.cta_text.trim() : '',
    specs: typeof briefing.specs === 'string' ? briefing.specs.trim() : '',
    delivery_email: typeof briefing.delivery_email === 'string' ? briefing.delivery_email.trim() : '',
    delivery_whatsapp: typeof briefing.delivery_whatsapp === 'string' ? briefing.delivery_whatsapp.trim() : '',
    mandatory_elements: Array.isArray(briefing.mandatory_elements)
      ? briefing.mandatory_elements.filter((item): item is string => typeof item === 'string').map(item => item.trim().slice(0, 500))
      : [],
    reference_links: Array.isArray(briefing.reference_links)
      ? briefing.reference_links.filter((url): url is string => typeof url === 'string').map(url => url.trim())
      : [],
    ...(typeof briefing.campaign_id === 'string' ? { campaign_id: briefing.campaign_id } : {}),
    ...(typeof briefing.campaign_name === 'string' ? { campaign_name: briefing.campaign_name.trim() } : {}),
    ...(typeof briefing.print_width === 'number' ? { print_width: briefing.print_width } : {}),
    ...(typeof briefing.print_height === 'number' ? { print_height: briefing.print_height } : {}),
    ...(isPrintUnit(briefing.print_unit) ? { print_unit: briefing.print_unit } : {}),
  };
  return {
    valid: true,
    data: {
      title: typeof body.title === 'string' ? body.title.trim().slice(0, 255) : '',
      description: typeof body.description === 'string' ? body.description.trim() : '',
      department_id: typeof body.department_id === 'string' ? body.department_id.trim() : '',
      priority: isPriority(body.priority) ? body.priority : 'medium',
      format: isAssetFormat(body.format) ? body.format : 'social_feed',
      deadline: typeof body.deadline === 'string' ? new Date(body.deadline).toISOString() : '',
      estimated_hours: typeof body.estimated_hours === 'number' ? body.estimated_hours : 1,
      tags,
      briefing: dataBriefing,
    },
  };
}

export function validateRequest(body: unknown): Record<string, string> {
  const result = parseRequestInput(body);
  return result.valid ? {} : result.errors;
}
