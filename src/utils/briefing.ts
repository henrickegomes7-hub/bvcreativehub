import { isAssetFormat } from '../constants/assetFormats.js';

export function draftStorageKey(userId: string, campaignId?: string) {
  return 'bv_creative_request_draft:' + userId + (campaignId ? ':campaign:' + campaignId : '');
}

const reusable = [
  'format', 'description', 'tags', 'briefing.specs', 'briefing.print_width',
  'briefing.print_height', 'briefing.print_unit', 'briefing.target_audience',
  'briefing.key_message', 'briefing.cta_text', 'briefing.mandatory_elements',
] as const;

export function reusableFields(fields: Record<string, string>) {
  return Object.fromEntries(reusable.filter(key => typeof fields[key] === 'string')
    .map(key => [key, fields[key]]));
}

export type BriefingModel = { name: string; fields: Record<string, string> };

export function parseModels(raw: string | null): BriefingModel[] {
  const items = JSON.parse(raw ?? '[]');
  if (!Array.isArray(items)) throw new Error('Modelos inválidos');
  return items.map(item => {
    if (typeof item?.name !== 'string' || !isAssetFormat(item.fields?.format)) {
      throw new Error('Modelo inválido');
    }
    return { name: item.name, fields: reusableFields(item.fields) };
  });
}
