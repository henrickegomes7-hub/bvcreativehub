import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, Check, ChevronDown, Save, Search, Send } from 'lucide-react';
import { FORMAT_CATEGORIES, PRINT_ASSET_FORMATS, PRINT_UNITS, isAssetFormat, normalizeAssetFormat, requiresCustomAssetSpecs, requiresPrintDimensions } from '../../constants/assetFormats';
import { ApiError } from '../../services/apiClient';
import type { AssetFormat, CreativeRequest, CreativeRequestEditableFields, Department, RequestPriority, UserProfile } from '../../types';
import { validateRequest } from '../../utils/requestRules';
import { Button } from '../ui/Button';
import { DateTimePicker } from '../ui/DateTimePicker';

interface SolicitacaoFormPageProps {
  onClose: () => void;
  departments: Department[];
  currentUser: UserProfile;
  request: CreativeRequest | null;
  onCreate: (data: Omit<CreativeRequest, 'id' | 'code' | 'created_at' | 'updated_at' | 'current_version' | 'versions' | 'comments' | 'approvals'>) => Promise<void>;
  onUpdate: (id: string, data: CreativeRequestEditableFields) => Promise<void>;
}

function toLocalDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function initialFields(request: CreativeRequest | null, profileEmail = '') {
  return {
    title: request?.title ?? '',
    department_id: request?.department_id ?? '',
    priority: request?.priority ?? 'medium',
    format: request?.format ?? normalizeAssetFormat('social_feed'),
    'briefing.specs': request?.briefing.specs ?? '',
    'briefing.print_width': request?.briefing.print_width?.toString() ?? '',
    'briefing.print_height': request?.briefing.print_height?.toString() ?? '',
    'briefing.print_unit': request?.briefing.print_unit ?? ('cm' as const),
    description: request?.description ?? '',
    'briefing.target_audience': request?.briefing.target_audience ?? '',
    'briefing.key_message': request?.briefing.key_message ?? '',
    'briefing.cta_text': request?.briefing.cta_text ?? '',
    'briefing.mandatory_elements': request?.briefing.mandatory_elements?.join(', ') ?? '',
    tags: request?.tags.join(', ') ?? '',
    deadline: request ? toLocalDateTime(request.deadline) : '',
    'briefing.delivery_email': request ? (request.briefing.delivery_email ?? '') : profileEmail,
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

function formatLabel(format: AssetFormat) {
  const label = normalizeAssetFormat(format);
  if (label === 'Post Instagram Feed (1080x1350 4:5)') return 'Feed do Instagram · 1080 × 1350 px';
  return label;
}

const formatFilters = [
  { value: 'all', label: 'Todos' },
  { value: 'digital', label: 'Digital' },
  { value: 'print', label: 'Impresso' },
] as const;
type FormatFilter = (typeof formatFilters)[number]['value'];

const formatCatalog = [
  { label: 'Impressos e grandes formatos', options: PRINT_ASSET_FORMATS },
  ...FORMAT_CATEGORIES.map(({ label, options }) => ({
    label: label.replace(/^\d+ — /, ''),
    options: options.filter(option => !requiresPrintDimensions(option)),
  })),
];

function readDraft(key: string): Partial<Fields> | null {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    return Object.fromEntries(Object.keys(initialFields(null))
      .filter(field => typeof value[field] === 'string' && (field !== 'format' || isAssetFormat(value[field])))
      .map(field => [field, value[field]]));
  } catch {
    return null;
  }
}

const fieldClass = 'hub-field min-h-11 w-full min-w-0 rounded-lg border px-3 py-2 text-base aria-invalid:border-rose-600 dark:aria-invalid:border-rose-400 sm:text-sm';
const sectionClass = 'space-y-5 border-b border-[var(--bv-border)] pb-6 sm:pb-8';
const headingClass = 'text-lg font-bold text-[var(--bv-text)] sm:text-xl';
const insetClass = 'rounded-xl border border-[var(--bv-border)] bg-[var(--bv-card-subtle)]';
const printUnitLabels = { m: 'Metros', cm: 'Centímetros', mm: 'Milímetros' } as const;

export function SolicitacaoFormPage({ onClose, departments, currentUser, request, onCreate, onUpdate }: SolicitacaoFormPageProps) {
  const prefix = useId();
  const titleHeading = useRef<HTMLHeadingElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const sending = useRef(false);
  const shouldFocusError = useRef(false);
  const draftKey = 'bv_creative_request_draft:' + currentUser.id;
  const [draft] = useState(() => request ? null : readDraft(draftKey));
  const [fields, setFields] = useState(() => ({ ...initialFields(request, currentUser.email), ...draft }));
  const selectedFormat = normalizeAssetFormat(fields.format);
  const category = FORMAT_CATEGORIES.find(item => (item.options as readonly string[]).includes(selectedFormat));
  const template = (category ?? FORMAT_CATEGORIES[15]).briefing;
  const isPrint = requiresPrintDimensions(fields.format);
  const customFormat = requiresCustomAssetSpecs(fields.format);
  const briefingQuestion = isPrint ? 'O que esse material impresso precisa comunicar?'
    : category === FORMAT_CATEGORIES[0] ? 'O que esse post precisa comunicar?'
    : 'O que você quer alcançar com essa peça?';
  const optionalFields = [fields['briefing.target_audience'], fields['briefing.key_message'], fields['briefing.cta_text'],
    fields['briefing.mandatory_elements'], fields.tags];
  const hasOptionalDetails = optionalFields.some(value => value.trim());
  const [formatFilter, setFormatFilter] = useState<FormatFilter>('all');
  const [formatPickerOpen, setFormatPickerOpen] = useState(false);
  const formatTrigger = useRef<HTMLButtonElement>(null);
  const formatSearchInput = useRef<HTMLInputElement>(null);
  const [formatSearch, setFormatSearch] = useState('');
  const formatSearchTerms = normalizeFormatSearch(formatSearch).split(/\s+/).filter(Boolean);
  const formatGroups = formatPickerOpen ? formatCatalog.map(({ label, options }) => ({
    label,
    options: options.filter(option => {
      if (formatFilter === 'print' && !requiresPrintDimensions(option)) return false;
      if (formatFilter === 'digital' && (requiresPrintDimensions(option) || requiresCustomAssetSpecs(option))) return false;
      const searchable = normalizeFormatSearch(option + ' ' + formatLabel(option) + ' ' + label);
      return formatSearchTerms.every(term => searchable.includes(term));
    }),
  })).filter(group => group.options.length > 0) : [];
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [draftMessage, setDraftMessage] = useState(draft ? 'Rascunho deste navegador recuperado.' : '');
  const departmentId = fields.department_id || departments.find(dept => dept.id === currentUser.department_id)?.id || departments[0]?.id || '';
  const department = departments.find(item => item.id === departmentId);

  useEffect(() => { titleHeading.current?.focus({ preventScroll: true }); }, []);

  useEffect(() => {
    if (formatPickerOpen) formatSearchInput.current?.focus();
  }, [formatPickerOpen]);

  function closeFormatPicker() {
    setFormatPickerOpen(false);
    setFormatSearch('');
    formatTrigger.current?.focus();
  }

  function update<Key extends keyof Fields>(key: Key, value: Fields[Key]) {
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

  function saveDraft() {
    try {
      localStorage.setItem(draftKey, JSON.stringify({ ...fields, department_id: departmentId }));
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
      deadline: request && fields.deadline === toLocalDateTime(request.deadline) ? request.deadline
        : Number.isFinite(Date.parse(fields.deadline)) ? new Date(fields.deadline).toISOString() : fields.deadline,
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
        campaign_name: request?.briefing.campaign_name,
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
      if (request) await onUpdate(request.id, data);
      else {
        await onCreate({ ...data, requester_id: currentUser.id, requester_name: currentUser.name, status: 'backlog' });
        try { localStorage.removeItem(draftKey); } catch { /* Browser storage is optional. */ }
      }
      onClose();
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

  return (
    <div className="mx-auto w-full max-w-4xl px-3 py-5 sm:px-6 sm:py-8">
      <header className="mb-5 sm:mb-7">
        <Button type="button" variant="ghost" onClick={onClose} disabled={busy}
          icon={<ArrowLeft aria-hidden="true" className="size-4" />} className="mb-3 min-h-11">
          Voltar
        </Button>
        <h1 ref={titleHeading} tabIndex={-1} className="text-2xl font-bold text-[var(--bv-text)] outline-none sm:text-3xl">
          {request ? 'Editar solicitação criativa' : 'Nova solicitação criativa'}
        </h1>
      </header>
      <form ref={form} noValidate onSubmit={handleSubmit}
        className="space-y-6 rounded-2xl border border-[var(--bv-border)] bg-[var(--bv-surface)] p-4 sm:space-y-8 sm:p-7">
        <p className="text-sm text-[var(--bv-text-muted)]">Os campos com <span className="font-bold text-[var(--bv-text)]">*</span> são obrigatórios.</p>
        {(errors.form || otherErrors.length > 0) && (
          <div role="alert" tabIndex={-1} data-form-error className="space-y-1 rounded-lg bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
            {errors.form && <p>{errors.form}</p>}
            {otherErrors.map(([key, message]) => <p key={key}>{message}</p>)}
          </div>
        )}

        <section aria-labelledby={prefix + 'details'} className={sectionClass}>
          <h2 id={prefix + 'details'} className={headingClass}>Dados da demanda</h2>
          <div>
            {label('title', 'Título da demanda *')}
            <input {...fieldProps('title')} required value={fields.title} maxLength={255}
              onChange={event => update('title', event.target.value)} placeholder="Ex.: Divulgação da Festa do Carmo" className={fieldClass} />
            {errorFor('title')}
          </div>
          <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div className="min-w-0">
              {label('department_id', 'Departamento solicitante *')}
              <div style={errors.department_id ? { borderColor: 'var(--bv-danger)' } : undefined}
                className={fieldClass + ' relative flex items-center justify-between gap-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--bv-focus)]'}>
                <span aria-hidden="true" className="min-w-0 break-words">
                  {department ? `${department.name} (${department.code})` : 'Selecione um departamento'}
                </span>
                <ChevronDown aria-hidden="true" className="size-4 shrink-0" />
                <select {...fieldProps('department_id')} required value={departmentId}
                  onChange={event => update('department_id', event.target.value)}
                  className="absolute inset-0 size-full cursor-pointer opacity-0">
                  <option value="" disabled>Selecione um departamento</option>
                  {departmentId && !department && <option value={departmentId} disabled>Departamento indisponível</option>}
                  {departments.map(dept => <option key={dept.id} value={dept.id}>{dept.name} ({dept.code})</option>)}
                </select>
              </div>
              {errorFor('department_id')}
            </div>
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
          </div>
          <div className="min-w-0" onKeyDown={event => {
            if (event.key !== 'Escape' || !formatPickerOpen) return;
            event.preventDefault();
            event.stopPropagation();
            closeFormatPicker();
          }}>
            <label id={prefix + 'format-label'} htmlFor={prefix + 'format'} className="mb-2 block text-sm font-semibold">
              Formato do material *
            </label>
            <fieldset aria-label="Filtrar por tipo de material" className="mb-2 inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-[var(--bv-border)] bg-[var(--bv-card-subtle)] p-1">
              {formatFilters.map(({ value, label }) => (
                <label key={value} className="relative cursor-pointer">
                  <input type="radio" name={prefix + 'format-type'} value={value} checked={formatFilter === value}
                    onChange={() => setFormatFilter(value)} className="peer sr-only" />
                  <span className="flex min-h-9 items-center rounded-lg px-3 text-sm font-medium text-[var(--bv-text-muted)] hover:bg-[var(--bv-bg)] peer-checked:bg-[var(--bv-selection)] peer-checked:font-semibold peer-checked:text-[var(--bv-selection-text)] peer-focus-visible:outline-2 peer-focus-visible:outline-[var(--bv-focus)]">
                    {label}
                  </span>
                </label>
              ))}
            </fieldset>
            <button {...fieldProps('format')} ref={formatTrigger} type="button"
              aria-labelledby={prefix + 'format-label ' + prefix + 'format-value'}
              aria-expanded={formatPickerOpen} aria-controls={prefix + 'format-picker'}
              onClick={() => formatPickerOpen ? closeFormatPicker() : setFormatPickerOpen(true)}
              className={fieldClass + ' flex items-center justify-between gap-2 text-left'}>
              <span id={prefix + 'format-value'} className="min-w-0 break-words">{formatLabel(fields.format)}</span>
              <ChevronDown aria-hidden="true" className={formatPickerOpen ? 'size-4 shrink-0 rotate-180' : 'size-4 shrink-0'} />
            </button>
            <div id={prefix + 'format-picker'} hidden={!formatPickerOpen}
              className={insetClass + ' mt-1 p-2'}>
              {formatPickerOpen && <>
                <div className="relative">
                  <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--bv-text-muted)]" />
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
                      <p className="px-2 py-1 text-xs font-semibold text-[var(--bv-text-muted)]">{label}</p>
                      {options.map(option => (
                        <button key={option} type="button" aria-pressed={option === selectedFormat}
                          onClick={() => { if (option !== selectedFormat) changeFormat(option); closeFormatPicker(); }}
                          className="flex min-h-10 w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-[var(--bv-bg)] focus-visible:-outline-offset-2 aria-pressed:bg-[var(--bv-selection)] aria-pressed:font-semibold aria-pressed:text-[var(--bv-selection-text)]">
                          <span className="min-w-0 break-words">{formatLabel(option)}</span>
                          {option === selectedFormat && <Check aria-hidden="true" className="size-4 shrink-0" />}
                        </button>
                      ))}
                    </div>
                  ))}
                  <div role="status" className="text-sm text-[var(--bv-text-muted)]">
                    {formatGroups.length === 0 && <p className="p-2">Nenhum formato encontrado.</p>}
                  </div>
                </div>
              </>}
            </div>
            {errorFor('format')}
          </div>
          {isPrint && (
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
        </section>

        <section aria-labelledby={prefix + 'briefing'} className={sectionClass}>
          <h2 id={prefix + 'briefing'} className={headingClass}>Briefing</h2>
          <div>
            {label('description', briefingQuestion + ' *')}
            <textarea {...fieldProps('description')} required rows={4} maxLength={10000} value={fields.description}
              placeholder={`Ex.: ${template.example}`}
              onChange={event => update('description', event.target.value)} className={fieldClass} />
            {errorFor('description')}
          </div>
          <div>
            {label('briefing.specs', customFormat ? 'Dimensões e especificações *' : 'O que precisa aparecer na peça? (opcional)')}
            <textarea {...fieldProps('briefing.specs')} required={customFormat} rows={2} maxLength={2000}
              placeholder={customFormat ? `Ex.: ${template.hint}` : 'Ex.: Data do evento, local, telefone e chamada para inscrição'} value={fields['briefing.specs']}
              onChange={event => update('briefing.specs', event.target.value)} className={fieldClass} />
            {errorFor('briefing.specs')}
          </div>
          <details className={insetClass + ' group px-3'}>
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded py-2.5 text-sm font-medium [&::-webkit-details-marker]:hidden">
              <span>
                Detalhes opcionais do briefing
                {hasOptionalDetails && <span className="block text-xs text-[var(--bv-text-muted)]">Contém informações preenchidas</span>}
              </span>
              <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-[var(--bv-text-muted)] group-open:rotate-180" />
            </summary>
            <div className="grid gap-3 pb-3 sm:grid-cols-2">
              {input('briefing.target_audience', 'Público-alvo', 'Ex: Clientes do Grupo BV', 'text', 2000)}
              {input('briefing.key_message', 'Mensagem principal', 'Ex: Conheça os benefícios da campanha', 'text', 2000)}
              {input('briefing.cta_text', 'Chamada para ação', 'Ex: Saiba mais', 'text', 500)}
              {input('briefing.mandatory_elements', 'Elementos obrigatórios da peça', 'Separe por vírgulas')}
              {input('tags', 'Tags', 'Separe por vírgulas')}
            </div>
          </details>
        </section>

        <section aria-labelledby={prefix + 'delivery'} className={sectionClass}>
          <h2 id={prefix + 'delivery'} className={headingClass}>Entrega</h2>
          <div>
            {label('deadline', 'Para quando você precisa da peça? *')}
            <DateTimePicker {...fieldProps('deadline')} value={fields.deadline}
              onChange={value => update('deadline', value)} />
            {errorFor('deadline')}
          </div>
          <p className="text-sm text-[var(--bv-text-muted)]">Informe o e-mail para receber a peça e o WhatsApp para a equipe entrar em contato sobre a entrega.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {input('briefing.delivery_email', 'E-mail para envio *', 'nome@empresa.com', 'email', 254, true)}
            {input('briefing.delivery_whatsapp', 'WhatsApp para envio *', '(11) 99999-9999', 'tel', 20, true)}
          </div>
        </section>

        <p role="status" className={draftMessage ? 'text-sm text-[var(--bv-text-muted)]' : 'sr-only'}>{draftMessage}</p>
        <div className="grid gap-2 sm:flex sm:flex-wrap sm:justify-end">
          <Button type="button" variant="ghost" disabled={busy} onClick={onClose} className="min-h-11">Cancelar</Button>
          {!request && <Button type="button" variant="outline" disabled={busy} onClick={saveDraft}
            icon={<Save aria-hidden="true" className="size-4" />} className="min-h-11">Salvar rascunho</Button>}
          <Button type="submit" variant="accent" loading={busy} icon={<Send aria-hidden="true" className="size-4" />} className="min-h-11">
            {busy ? (request ? 'Salvando alterações…' : 'Enviando solicitação…') : (request ? 'Salvar alterações' : 'Enviar solicitação')}
          </Button>
        </div>
      </form>
    </div>
  );
}
