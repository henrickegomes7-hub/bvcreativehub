import { DuplicateWarning } from './DuplicateWarning';
import { PortalError, PortalLoading, usePortalData } from '../portal/shared';
import { draftStorageKey } from '../../utils/briefing';
import { BriefingModels } from './BriefingModels';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { CalendarDays, Check, ChevronDown, ClipboardList, FileText, Paperclip, Save, Search, Send } from 'lucide-react';
import { FORMAT_CATEGORIES, PRINT_ASSET_FORMATS, PRINT_UNITS, normalizeAssetFormat, requiresCustomAssetSpecs, requiresPrintDimensions } from '../../constants/assetFormats';
import { apiClient, ApiError } from '../../services/apiClient';
import type { AssetFormat, CreativeRequest, CreativeRequestEditableFields, Department, RequestPriority, UserProfile } from '../../types';
import { validateRequest } from '../../utils/requestRules';
import { Button } from '../ui/Button';
import { DateTimePicker } from '../ui/DateTimePicker';
import { Modal } from '../ui/Modal';

interface NovaDemandaModalProps {
  isOpen: boolean;
  onClose: () => void;
  departments: Department[];
  currentUser: UserProfile;
  request: CreativeRequest | null;
  inline?: boolean;
  campaignName?: string;
  campaignId?: string;
  copyId?: string;
  onDirtyChange?: (dirty: boolean) => void;
  uploadProgress?: { current: number; total: number };
  onCreate: (data: Omit<CreativeRequest, 'id' | 'code' | 'created_at' | 'updated_at' | 'current_version' | 'versions' | 'comments' | 'approvals'>, files: File[], key?: string) => Promise<void>;
  onUpdate: (id: string, data: CreativeRequestEditableFields, expectedUpdatedAt: string) => Promise<void>;
}

function toLocalDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function initialFields(request: CreativeRequest | null) {
  const format = normalizeAssetFormat(request?.format ?? 'social_feed');
  return {
    title: request?.title ?? '',
    department_id: request?.department_id ?? '',
    priority: request?.priority ?? 'medium',
    format,
    'briefing.specs': request?.briefing.specs ?? '',
    'briefing.print_width': request?.briefing.print_width?.toString() ?? '',
    'briefing.print_height': request?.briefing.print_height?.toString() ?? '',
    'briefing.print_unit': request?.briefing.print_unit ?? ('cm' as const),
    description: request?.description ?? '',
    'briefing.target_audience': request?.briefing.target_audience ?? '',
    'briefing.key_message': request?.briefing.key_message ?? '',
    'briefing.cta_text': request?.briefing.cta_text ?? '',
    'briefing.mandatory_elements': request?.briefing.mandatory_elements?.join(', ') ?? 'Logotipo da marca, Informações obrigatórias da campanha',
    tags: request?.tags.join(', ') ?? 'Campanha, Digital',
    deadline: request ? toLocalDateTime(request.deadline) : '',
    'briefing.delivery_email': request?.briefing.delivery_email ?? '',
    'briefing.delivery_whatsapp': request?.briefing.delivery_whatsapp ?? '',
  };
}

type Fields = ReturnType<typeof initialFields>;

function printMeasurement(value: string) {
  const text = value.trim();
  return /^\d+(?:[.,]\d+)?$/.test(text) ? Number(text.replace(',', '.')) : NaN;
}

function normalizeFormatSearch(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/(\d)\s*[x×]\s*(?=\d)/g, '$1x').trim();
}

function readDraft(key: string): Partial<Fields> | null {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    return Object.fromEntries(Object.keys(initialFields(null))
      .filter(field => typeof value[field] === 'string')
      .map(field => [field, value[field]]));
  } catch {
    return null;
  }
}

const fieldClass = 'hub-field min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 outline-none focus:ring-2 focus:ring-blue-500 aria-invalid:border-rose-500 dark:border-[#1F3057] dark:bg-[#0A1329] dark:text-slate-100 sm:text-sm';
const sectionClass = 'request-section space-y-4 rounded-2xl border p-3.5 sm:p-5';
const headingClass = 'flex items-center gap-3 border-b border-[var(--bv-border-subtle)] pb-3 text-base font-bold text-[var(--bv-text)]';
const sectionIconClass = 'request-section-icon grid size-8 shrink-0 place-items-center rounded-lg';
const insetClass = 'request-inset rounded-xl border border-[var(--bv-border)]';
const printUnitLabels = { m: 'Metros', cm: 'Centímetros', mm: 'Milímetros' } as const;

export function NovaDemandaModal(props: NovaDemandaModalProps) {
  if (props.copyId && !props.request) return <CopyRequest {...props} copyId={props.copyId} />;
  return <RequestForm {...props} />;
}

function CopyRequest(props: NovaDemandaModalProps & { copyId: string }) {
  const result = usePortalData(props.copyId, signal => apiClient.getRequest(props.copyId, signal));
  if (result.error) return <PortalError message={result.error} onRetry={result.retry} />;
  if (!result.data) return <PortalLoading label="Preparando cópia" />;
  const source = result.data.request;
  if (source.requester_id !== props.currentUser.id || props.currentUser.role !== 'requester') {
    return <p role="alert">Só é possível duplicar suas próprias solicitações.</p>;
  }
  return <RequestForm {...props} source={source} />;
}

function RequestForm({ source, isOpen, onClose, departments, currentUser, request, inline, campaignId, campaignName, onDirtyChange, uploadProgress, onCreate, onUpdate }: NovaDemandaModalProps & { source?: CreativeRequest }) {
  const prefix = useId();
  const form = useRef<HTMLFormElement>(null);
  const sending = useRef(false);
  const shouldFocusError = useRef(false);
  const draftKey = draftStorageKey(currentUser.id, campaignId) + (source ? ':copy:' + source.id : '');
  const [draft, setDraft] = useState(() => request ? null : readDraft(draftKey));
  const [fields, setFields] = useState(() => {
    if (!source || draft) return { ...initialFields(request), ...draft };
    const copy = initialFields(source);
    return { ...copy, title: ('Cópia de ' + source.title).slice(0, 255), deadline: '',
      'briefing.delivery_email': '', 'briefing.delivery_whatsapp': '' };
  });
  const [attachments, setAttachments] = useState<File[]>([]);
  const [attachmentError, setAttachmentError] = useState('');
  const [dirty, setDirty] = useState(false);
  const submissionKey = useRef<string | undefined>(undefined);
  const submitted = useRef(false);
  const category = FORMAT_CATEGORIES.find(item => (item.options as readonly string[]).includes(normalizeAssetFormat(fields.format)));
  const template = (category ?? FORMAT_CATEGORIES[15]).briefing;
  const [printOnly, setPrintOnly] = useState(false);
  const [formatPickerOpen, setFormatPickerOpen] = useState(false);
  const formatTrigger = useRef<HTMLButtonElement>(null);
  const formatSearchInput = useRef<HTMLInputElement>(null);
  const [formatSearch, setFormatSearch] = useState('');
  const formatSearchTerms = normalizeFormatSearch(formatSearch).split(/\s+/).filter(Boolean);
  const formatGroups = [
    { label: 'Impressos e grandes formatos', options: PRINT_ASSET_FORMATS },
    ...(!printOnly ? FORMAT_CATEGORIES.map(({ label, options }) => ({
      label,
      options: options.filter(option => !requiresPrintDimensions(option)),
    })) : []),
  ].map(({ label, options }) => ({
    label,
    options: options.filter(option => {
      const searchable = normalizeFormatSearch(option + ' ' + label);
      return formatSearchTerms.every(term => searchable.includes(term));
    }),
  })).filter(group => group.options.length > 0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [draftMessage, setDraftMessage] = useState(draft ? 'Rascunho deste navegador recuperado.' : '');
  const departmentId = fields.department_id || departments.find(dept => dept.id === currentUser.department_id)?.id || departments[0]?.id || '';

  useEffect(() => {
    if (isOpen && formatPickerOpen) formatSearchInput.current?.focus();
  }, [isOpen, formatPickerOpen]);

  useEffect(() => {
    onDirtyChange?.(dirty || attachments.length > 0);
    return () => onDirtyChange?.(false);
  }, [dirty, attachments.length, onDirtyChange]);

  function closeForm() {
    if (sending.current) return;
    if (!inline && dirty && !confirm('Sair sem salvar as alterações?')) return;
    onClose();
  }

  function closeFormatPicker() {
    setFormatPickerOpen(false);
    setFormatSearch('');
    formatTrigger.current?.focus();
  }

  function update<Key extends keyof Fields>(key: Key, value: Fields[Key]) {
    setDirty(true);
    setFields(previous => ({ ...previous, [key]: value }));
    setErrors(previous => ({ ...previous, [key]: '', form: '' }));
    setDraftMessage('');
  }

  useEffect(() => {
    if (!shouldFocusError.current || !form.current) return;
    shouldFocusError.current = false;
    const invalid = form.current.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (invalid) {
      const group = invalid.closest('details');
      if (group) group.open = true;
      invalid.focus();
    } else {
      form.current.querySelector<HTMLElement>('[data-form-error]')?.focus();
    }
  }, [errors]);

  useEffect(() => {
    if (request || !isOpen || !dirty || busy) return;
    const flush = () => {
      if (!submitted.current) saveDraft();
    };
    const timer = window.setTimeout(flush, 500);
    window.addEventListener('pagehide', flush);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pagehide', flush);
    };
  }, [fields, departmentId, dirty, busy, isOpen, request, draftKey]);

  function discardDraft() {
    if (!confirm('Apagar o rascunho e limpar o formulário, incluindo os anexos selecionados?')) return;
    try {
      localStorage.removeItem(draftKey);
    } catch {
      setDraftMessage('Não foi possível apagar o rascunho neste navegador.');
      return;
    }
    setFields(initialFields(null));
    if (source) onClose();
    setDraft(null);
    setDirty(false);
    setErrors({});
    setAttachments([]);
    setAttachmentError('');
    setDraftMessage('Rascunho descartado.');
    submissionKey.current = undefined;
  }

  function saveDraft() {
    try {
      localStorage.setItem(draftKey, JSON.stringify({ ...fields, department_id: departmentId }));
      setDraft(fields);
      setDirty(false);
      setDraftMessage('Rascunho salvo neste navegador.');
    } catch {
      setDraftMessage('Não foi possível salvar o rascunho neste navegador.');
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    const split = (value: string) => value.split(',').map(item => item.trim()).filter(Boolean);
    const title = fields.title.trim();
    const format = fields.format;
    const data: CreativeRequestEditableFields = {
      title,
      description: fields.description.trim(),
      department_id: departmentId,
      priority: fields.priority,
      format,
      deadline: Number.isFinite(Date.parse(fields.deadline)) ? new Date(fields.deadline).toISOString() : fields.deadline,
      estimated_hours: request?.estimated_hours ?? 12,
      tags: split(fields.tags),
      briefing: {
        target_audience: fields['briefing.target_audience'].trim() || 'Clientes e prospects do Grupo BV',
        key_message: fields['briefing.key_message'].trim() || title,
        delivery_email: fields['briefing.delivery_email'].trim(),
        delivery_whatsapp: fields['briefing.delivery_whatsapp'].trim(),
        cta_text: fields['briefing.cta_text'].trim() || 'Saiba mais no site oficial BV',
        specs: fields['briefing.specs'].trim(),
        ...(requiresPrintDimensions(format) ? {
          print_width: printMeasurement(fields['briefing.print_width']),
          print_height: printMeasurement(fields['briefing.print_height']),
          print_unit: fields['briefing.print_unit'],
        } : {}),
        mandatory_elements: split(fields['briefing.mandatory_elements']),
        reference_links: request?.briefing.reference_links ?? [],
        campaign_id: request?.briefing.campaign_id ?? campaignId,
        campaign_name: request?.briefing.campaign_name ?? campaignName,
      },
    };
    const validation = validateRequest(data);
    if (!title) validation.title = 'Informe o título da demanda.';
    if (!data.description) validation.description = 'Descreva o objetivo da demanda.';
    if (!fields.deadline) validation.deadline = 'Selecione o prazo de entrega.';
    shouldFocusError.current = Object.keys(validation).length > 0;
    setErrors(validation);
    if (Object.keys(validation).length) return;

    sending.current = true;
    setBusy(true);
    try {
      if (request) await onUpdate(request.id, data, request.updated_at);
      else {
        submissionKey.current ??= globalThis.crypto?.randomUUID?.();
        await onCreate({ ...data, requester_id: currentUser.id, requester_name: currentUser.name, status: 'backlog' }, attachments, submissionKey.current);
        submitted.current = true;
        try { localStorage.removeItem(draftKey); } catch { /* Browser storage is optional. */ }
      }
      if (!inline) onClose();
    } catch (error) {
      shouldFocusError.current = true;
      setErrors(error instanceof ApiError && error.fields
        ? { form: error.message, ...error.fields }
        : { form: error instanceof Error ? error.message : 'Não foi possível salvar a solicitação.' });
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  const fieldProps = (key: keyof Fields) => ({
    id: prefix + key,
    'aria-invalid': Boolean(errors[key]),
    'aria-describedby': errors[key] ? prefix + key + '-error' : undefined,
  });
  const label = (key: keyof Fields, text: string) => (
    <label htmlFor={prefix + key} className="mb-1 block text-sm font-semibold">{text}</label>
  );
  const errorFor = (key: keyof Fields) => errors[key] && (
    <p id={prefix + key + '-error'} className="mt-1 text-xs text-rose-700 dark:text-rose-300">{errors[key]}</p>
  );
  const input = (key: keyof Fields, text: string, placeholder: string, type = 'text', maxLength?: number, required = false, inputMode?: 'decimal') => (
    <div>
      {label(key, text)}
      <input {...fieldProps(key)} type={type} inputMode={inputMode} value={fields[key]} placeholder={placeholder} maxLength={maxLength} required={required}
        onChange={event => update(key, event.target.value as Fields[typeof key])} className={fieldClass} />
      {errorFor(key)}
    </div>
  );
  const otherErrors = Object.entries(errors).filter(([key, message]) => message && key !== 'form' && !Object.hasOwn(fields, key));
  const changeFormat = (format: AssetFormat) => {
    update('format', format);
    setErrors(previous => ({
      ...previous, 'briefing.specs': '', 'briefing.print_width': '',
      'briefing.print_height': '', 'briefing.print_unit': '',
    }));
  };

  const formContent = (
      <form ref={form} noValidate onSubmit={handleSubmit} className="space-y-4">
        <fieldset disabled={busy} className="min-w-0 space-y-4">
        <p className="px-1 text-xs text-[var(--bv-text-muted)]">Os campos com <span className="font-bold text-[var(--bv-text)]">*</span> são obrigatórios.</p>
        {source && <p className="rounded-xl bg-[var(--bv-card-subtle)] p-3 text-sm">
          Cópia de <strong>{source.code}</strong>. Revise o briefing e informe prazo e contatos. Anexos, histórico, atribuições e vínculo com a campanha ficam na original.
        </p>}
        {campaignName && <p className="rounded-xl bg-[var(--bv-card-subtle)] p-3 text-sm">Campanha vinculada: <strong>{campaignName}</strong></p>}
        {!request && <>
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[var(--bv-text-muted)]">
            <div>
              <p role="status">{draftMessage || (dirty ? 'Salvando rascunho…' : 'Salvamento automático neste navegador.')}</p>
              <p>Dados de contato ficam no rascunho. Reanexe os arquivos ao voltar.</p>
            </div>
            {(draft || dirty) && <Button type="button" size="sm" variant="ghost" onClick={discardDraft}>Descartar rascunho</Button>}
          </div>
          <BriefingModels userId={currentUser.id} fields={fields} onApply={values => {
            setFields(previous => ({ ...previous, ...values }));
            setErrors({});
            setDirty(true);
            setDraftMessage('');
            setPrintOnly(false);
            setFormatPickerOpen(false);
          }} />
        </>}
        {(errors.form || otherErrors.length > 0) && (
          <div role="alert" tabIndex={-1} data-form-error className="space-y-1 rounded-lg bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
            {errors.form && <p>{errors.form}</p>}
            {otherErrors.map(([key, message]) => <p key={key}>{message}</p>)}
          </div>
        )}

        <section aria-labelledby={prefix + 'details'} className={sectionClass}>
          <h3 id={prefix + 'details'} className={headingClass}>
            <span className={sectionIconClass}><ClipboardList aria-hidden="true" className="size-4" /></span>
            Dados da demanda
          </h3>
          <div>
            {label('title', 'Título da demanda *')}
            <input {...fieldProps('title')} required data-initial-focus value={fields.title} maxLength={255}
              onChange={event => update('title', event.target.value)} placeholder="Ex: Campanha para um dos departamentos BV" className={fieldClass} />
            {errorFor('title')}
            {!request && <DuplicateWarning title={fields.title} />}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              {label('department_id', 'Departamento solicitante *')}
              <select {...fieldProps('department_id')} required value={departmentId}
                onChange={event => update('department_id', event.target.value)} className={fieldClass}>
                <option value="" disabled>Selecione um departamento</option>
                {departments.map(dept => <option key={dept.id} value={dept.id}>{dept.name} ({dept.code})</option>)}
              </select>
              {errorFor('department_id')}
            </div>
            <div className="min-w-0" onKeyDown={event => {
              if (event.key !== 'Escape' || !formatPickerOpen) return;
              event.preventDefault();
              event.stopPropagation();
              closeFormatPicker();
            }}>
              <label id={prefix + 'format-label'} htmlFor={prefix + 'format'} className="mb-1 block text-sm font-semibold">
                Formato do material *
              </label>
              <button {...fieldProps('format')} ref={formatTrigger} type="button"
                aria-labelledby={prefix + 'format-label ' + prefix + 'format-value'}
                aria-expanded={formatPickerOpen} aria-controls={prefix + 'format-picker'}
                onClick={() => formatPickerOpen ? closeFormatPicker() : setFormatPickerOpen(true)}
                className={fieldClass + ' flex items-center justify-between gap-2 text-left'}>
                <span id={prefix + 'format-value'} className="min-w-0 truncate">{fields.format}</span>
                <ChevronDown aria-hidden="true" className={formatPickerOpen ? 'size-4 shrink-0 rotate-180' : 'size-4 shrink-0'} />
              </button>
              <div id={prefix + 'format-picker'} hidden={!formatPickerOpen}
                className={insetClass + ' mt-1 p-2'}>
                {formatPickerOpen && <>
                  <div className="relative">
                    <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
                    <input ref={formatSearchInput} type="search" aria-label="Pesquisar formato do material"
                      aria-controls={prefix + 'format-options'} autoComplete="off"
                      placeholder="Pesquisar formato" value={formatSearch}
                      onChange={event => setFormatSearch(event.target.value)}
                      onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }}
                      className={fieldClass + ' pl-9'} />
                  </div>
                  <div id={prefix + 'format-options'} className="mt-2 max-h-56 overflow-y-auto">
                    {formatGroups.map(({ label, options }) => (
                      <div key={label} role="group" aria-label={label}>
                        <p className="px-2 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300">{label}</p>
                        {options.map(option => (
                          <button key={option} type="button" aria-pressed={option === fields.format}
                            onClick={() => { changeFormat(option); closeFormatPicker(); }}
                            className="flex w-full items-center justify-between gap-2 rounded px-2 py-2 text-left text-sm hover:bg-slate-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-500 aria-pressed:bg-blue-100 dark:hover:bg-slate-800 dark:aria-pressed:bg-blue-950">
                            {option}
                            {option === fields.format && <Check aria-hidden="true" className="size-4 shrink-0" />}
                          </button>
                        ))}
                      </div>
                    ))}
                    <div role="status" className="text-xs text-slate-600 dark:text-slate-300">
                      {formatGroups.length === 0 && <p className="p-2">Nenhum formato encontrado.</p>}
                    </div>
                  </div>
                </>}
              </div>
              <label className="mt-2 flex min-h-8 cursor-pointer items-center gap-2 text-sm text-[var(--bv-text-muted)]">
                <input type="checkbox" className="size-4 accent-[#2154a2]" checked={printOnly} onChange={event => {
                  const checked = event.target.checked;
                  setPrintOnly(checked);
                  if (checked && !requiresPrintDimensions(fields.format)) changeFormat(PRINT_ASSET_FORMATS[0]);
                }} />
                Mostrar apenas impressos
              </label>
              {errorFor('format')}
            </div>
          </div>
          {requiresPrintDimensions(fields.format) && (
            <fieldset className={insetClass + ' px-3 pb-3 pt-2'}>
              <legend className="px-1 text-sm font-semibold">Dimensões finais da peça</legend>
              <div className="grid gap-3 sm:grid-cols-3">
                {input('briefing.print_width', 'Largura *', 'Ex: 21', 'text', 18, true, 'decimal')}
                {input('briefing.print_height', 'Altura *', 'Ex: 29,7', 'text', 18, true, 'decimal')}
                <div>
                  {label('briefing.print_unit', 'Unidade *')}
                  <select {...fieldProps('briefing.print_unit')} required className={fieldClass} value={fields['briefing.print_unit']}
                    onChange={event => update('briefing.print_unit', event.target.value as Fields['briefing.print_unit'])}>
                    {PRINT_UNITS.map(unit => (
                      <option key={unit} value={unit}>{printUnitLabels[unit]}</option>
                    ))}
                  </select>
                  {errorFor('briefing.print_unit')}
                </div>
              </div>
            </fieldset>
          )}
          <div>
            {label('priority', 'Prioridade')}
            <select {...fieldProps('priority')} value={fields.priority}
              onChange={event => update('priority', event.target.value as RequestPriority)} className={fieldClass}>
              <option value="low">Baixa</option>
              <option value="medium">Média</option>
              <option value="high">Alta</option>
              <option value="urgent">Urgente</option>
            </select>
            {errorFor('priority')}
          </div>
        </section>

        <section aria-labelledby={prefix + 'briefing'} className={sectionClass}>
          <h3 id={prefix + 'briefing'} className={headingClass}>
            <span className={sectionIconClass}><FileText aria-hidden="true" className="size-4" /></span>
            Briefing
          </h3>
          <div>
            {label('description', 'Objetivo e contexto *')}
            <textarea {...fieldProps('description')} required rows={4} maxLength={10000} value={fields.description}
              placeholder={`Ex.: ${template.example}`}
              onChange={event => update('description', event.target.value)} className={fieldClass} />
            {errorFor('description')}
          </div>
          <div>
            {label('briefing.specs', template.field + (requiresCustomAssetSpecs(fields.format) ? ' *' : ' (opcional)'))}
            <textarea {...fieldProps('briefing.specs')} required={requiresCustomAssetSpecs(fields.format)} rows={2} maxLength={2000}
              placeholder={`Ex.: ${template.hint}`} value={fields['briefing.specs']}
              onChange={event => update('briefing.specs', event.target.value)} className={fieldClass} />
            {errorFor('briefing.specs')}
          </div>
          <details open={request ? true : undefined} className={insetClass + ' group px-3'}>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded py-2.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-blue-500 [&::-webkit-details-marker]:hidden">
              Detalhes opcionais do briefing
              <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-[var(--bv-text-muted)] group-open:rotate-180" />
            </summary>
            <div className="grid gap-3 pb-3 sm:grid-cols-2">
              {input('briefing.target_audience', 'Público-alvo', 'Ex: Clientes do Grupo BV', 'text', 2000)}
              {input('briefing.key_message', 'Mensagem principal', 'Ex: Conheça os benefícios da campanha', 'text', 2000)}
              {input('briefing.cta_text', 'Chamada para ação', 'Ex: Saiba mais', 'text', 500)}
              {input('briefing.mandatory_elements', 'Elementos obrigatórios da peça', 'Separe por vírgulas')}
              <div className="sm:col-span-2 sm:mx-auto sm:w-1/2 [&>div>label]:text-center [&>div>input]:text-center">
                {input('tags', 'Tags', 'Separe por vírgulas')}
              </div>
            </div>
          </details>
        </section>

        <section aria-labelledby={prefix + 'delivery'} className={sectionClass}>
          <h3 id={prefix + 'delivery'} className={headingClass}>
            <span className={sectionIconClass}><CalendarDays aria-hidden="true" className="size-4" /></span>
            Entrega
          </h3>
          <div>
            {label('deadline', 'Prazo de entrega *')}
            <DateTimePicker {...fieldProps('deadline')} value={fields.deadline}
              onChange={value => update('deadline', value)} />
            {errorFor('deadline')}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {input('briefing.delivery_email', 'E-mail para envio *', 'nome@empresa.com', 'email', 254, true)}
            {input('briefing.delivery_whatsapp', 'WhatsApp para envio *', '(11) 99999-9999', 'tel', 20, true)}
          </div>
        </section>

        {inline && <section className={sectionClass} aria-labelledby={prefix + 'attachments'}>
          <h3 id={prefix + 'attachments'} className={headingClass}>
            <span className={sectionIconClass}><Paperclip aria-hidden="true" className="size-4" /></span>Anexos e revisão
          </h3>
          <label className="block text-sm font-semibold">Arquivos de referência
            <input type="file" multiple disabled={busy} accept=".pdf,.jpeg,.jpg,.png,.webp,.zip" className="mt-2 block w-full text-sm"
              onChange={event => {
                const selected = Array.from(event.target.files ?? []);
                event.target.value = '';
                if (selected.some(file => !/\.(pdf|jpe?g|png|webp|zip)$/i.test(file.name) || !file.size || file.size > 4 * 1024 * 1024)) {
                  setAttachmentError('Use arquivos PDF, JPEG, PNG, WebP ou ZIP de até 4 MB.'); return;
                }
                if (attachments.length + selected.length > 10) { setAttachmentError('Selecione até 10 arquivos.'); return; }
                setAttachmentError('');
                setAttachments(items => [...items, ...selected]);
              }} />
          </label>
          {attachmentError && <p role="alert" className="hub-inline-alert">{attachmentError}</p>}
          <ul className="space-y-1">{attachments.map((file, index) => <li key={index} className="flex items-center justify-between gap-2 rounded-lg border border-[var(--bv-border)] px-3 py-1">
            <span className="min-w-0 break-all text-sm">{file.name}</span>
            <Button type="button" variant="ghost" size="sm" disabled={busy} aria-label={'Remover ' + file.name} onClick={() => setAttachments(items => items.filter((_, position) => position !== index))}>Remover</Button>
          </li>)}</ul>
          <p className="text-sm text-[var(--bv-text-muted)]">Confira o briefing, a data desejada e os arquivos selecionados antes de enviar.</p>
        </section>}
        </fieldset>
        {draftMessage && <p className="text-sm text-slate-600 dark:text-slate-300">{draftMessage}</p>}
        {uploadProgress && <p role="status" className="text-sm text-[var(--bv-text-muted)]">Enviando anexo {uploadProgress.current} de {uploadProgress.total}…</p>}
        <div className={`request-actions ${inline ? 'sm:sticky sm:bottom-0' : 'sticky bottom-0'} z-10 grid grid-cols-1 gap-2 rounded-2xl border border-[var(--bv-border)] bg-[var(--bv-card)] p-3 shadow-[0_-12px_30px_-24px_rgba(15,23,42,.45)] backdrop-blur-md sm:grid-cols-[1fr_auto_1fr] sm:items-center`}>
          <Button type="button" variant="ghost" disabled={busy} onClick={closeForm} className="min-h-11 sm:justify-self-start">Cancelar</Button>
          {!request && <Button type="button" variant="outline" disabled={busy} onClick={saveDraft}
            icon={<Save aria-hidden="true" className="size-4" />} className="min-h-11 sm:justify-self-center">Salvar rascunho</Button>}
          <Button type="submit" loading={busy} icon={<Send aria-hidden="true" className="size-4" />} className="request-submit min-h-11 sm:justify-self-end">
            {request ? 'Salvar alterações' : 'Cadastrar Solicitação'}
          </Button>
        </div>
      </form>
  );
  if (inline) return <section className="request-dialog mx-auto max-w-4xl space-y-4">
    <h2 className="text-2xl font-bold">Envie seu briefing</h2>
    {formContent}
  </section>;
  return <Modal isOpen={isOpen} onClose={closeForm}
    title={request ? 'Editar Solicitação Criativa' : 'Nova Solicitação Criativa'} maxWidth="2xl" className="request-dialog">
    {formContent}
  </Modal>;
}
