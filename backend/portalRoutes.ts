import { Router, raw, type NextFunction, type Request, type Response } from 'express';
import { requireAdmin, requireUser, type AuthenticatedRequest } from './auth.js';
import { getPool } from './database.js';
import { validCalendarDate } from '../src/utils/portal.js';
import type { PortalContentInput } from '../src/types/portal.js';

export const portalRouter = Router();
const idPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const contentFields = `id, kind, state, title, description, category, guidance, starts_on::text,
  ends_on::text, featured, notify, published_at, updated_at, (cover_image IS NOT NULL) AS has_cover`;
const coverLimit = 750_000;

export function readPortalContent(value: unknown): PortalContentInput | null {
  if (!value || typeof value !== 'object') return null;
  const input = value as Record<string, unknown>;
  const { kind, featured, notify } = input;
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const description = typeof input.description === 'string' ? input.description.trim() : '';
  const category = typeof input.category === 'string' ? input.category.trim() : '';
  const guidance = typeof input.guidance === 'string' ? input.guidance.trim() : '';
  if ((kind !== 'campaign' && kind !== 'announcement') ||
      !title || title.length > 160 || !description || description.length > 6000 ||
      !category || category.length > 80 || guidance.length > 4000 ||
      typeof featured !== 'boolean' || typeof notify !== 'boolean') return null;
  const starts_on = kind === 'campaign' ? input.starts_on : null;
  const ends_on = kind === 'campaign' ? input.ends_on : null;
  if (kind === 'campaign' && (!validCalendarDate(starts_on) || !validCalendarDate(ends_on) || starts_on > ends_on)) return null;
  return { kind, title, description, category, guidance, starts_on: starts_on as string | null,
    ends_on: ends_on as string | null, featured, notify };
}

portalRouter.get('/portal/content/:id', requireUser, async (req, res) => {
  if (!idPattern.test(req.params.id)) { res.sendStatus(400); return; }
  try {
    const { rows } = await getPool().query(
      `SELECT ${contentFields} FROM app_portal_content WHERE id=$1 AND state='published'`, [req.params.id],
    );
    if (!rows[0]) { res.status(404).json({ error: 'Publicação indisponível.' }); return; }
    res.json({ item: rows[0] });
  } catch {
    res.status(503).json({ error: 'Não foi possível abrir a publicação.' });
  }
});

portalRouter.get('/portal/content/:id/cover', requireUser, async (req, res) => {
  if (!idPattern.test(req.params.id)) { res.sendStatus(400); return; }
  try {
    const { rows } = await getPool().query(
      "SELECT cover_image FROM app_portal_content WHERE id=$1 AND kind='campaign' AND state='published'", [req.params.id],
    );
    if (!rows[0]?.cover_image) { res.sendStatus(404); return; }
    res.type('jpeg').send(rows[0].cover_image);
  } catch {
    res.sendStatus(503);
  }
});

portalRouter.get('/portal/content', requireUser, async (req, res) => {
  const { kind, from, to, featured, limit } = req.query;
  const maxItems = limit === undefined ? null : Number(limit);
  if ((kind !== 'campaign' && kind !== 'announcement') ||
      (maxItems !== null && (!Number.isInteger(maxItems) || maxItems < 1 || maxItems > 100)) ||
      ((from !== undefined || to !== undefined) && (!validCalendarDate(from) || !validCalendarDate(to) || from > to))) {
    res.status(400).json({ error: 'Confira o período e o tipo de publicação.' });
    return;
  }
  try {
    const { rows } = await getPool().query(
      `SELECT ${contentFields} FROM app_portal_content
       WHERE kind=$1 AND state='published' AND (NOT $4::boolean OR featured)
        AND ($2::date IS NULL OR ends_on >= $2) AND ($3::date IS NULL OR starts_on <= $3)
       ORDER BY starts_on ASC NULLS LAST, published_at DESC, id DESC LIMIT $5`,
      [kind, from ?? null, to ?? null, featured === 'true', maxItems],
    );
    res.json({ items: rows });
  } catch {
    res.status(503).json({ error: 'Não foi possível carregar as publicações.' });
  }
});

portalRouter.get('/admin/portal-content', requireUser, requireAdmin, async (_req, res) => {
  try {
    const { rows } = await getPool().query(
      `SELECT ${contentFields} FROM app_portal_content ORDER BY updated_at DESC, id DESC`,
    );
    res.json({ items: rows });
  } catch {
    res.status(503).json({ error: 'Não foi possível carregar a gestão de publicações.' });
  }
});

portalRouter.put('/admin/portal-content/:id?', requireUser, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const input = readPortalContent(req.body);
  if (!input || (id && !idPattern.test(id))) {
    res.status(400).json({ error: 'Confira o título, o conteúdo, a categoria e as datas.' });
    return;
  }
  const params = [input.kind, input.title, input.description, input.category, input.guidance,
    input.starts_on, input.ends_on, input.featured, input.notify];
  try {
    const sql = id
      ? `UPDATE app_portal_content SET title=$2, description=$3, category=$4, guidance=$5, starts_on=$6,
          ends_on=$7, featured=$8, notify=$9, updated_at=now()
         WHERE id=$10 AND kind=$1 AND state<>'archived' RETURNING ${contentFields}`
      : `INSERT INTO app_portal_content(kind,title,description,category,guidance,starts_on,ends_on,featured,notify)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING ${contentFields}`;
    const { rows } = await getPool().query(sql, id ? [...params, id] : params);
    if (!rows[0]) { res.status(404).json({ error: 'Publicação indisponível para edição.' }); return; }
    res.status(id ? 200 : 201).json({ item: rows[0] });
  } catch {
    res.status(503).json({ error: 'Não foi possível salvar a publicação.' });
  }
});

portalRouter.patch('/admin/portal-content/:id/state', requireUser, requireAdmin, async (req: AuthenticatedRequest, res) => {
  const { state } = req.body ?? {};
  if (!idPattern.test(req.params.id) || !['draft', 'published', 'archived'].includes(state)) {
    res.status(400).json({ error: 'Estado da publicação inválido.' });
    return;
  }
  try {
    const { rows } = await getPool().query(
      `WITH changed AS (
         UPDATE app_portal_content
         SET state=$2, updated_at=now(),
             published_at=CASE WHEN $2='published' THEN coalesce(published_at,now()) ELSE published_at END
         WHERE id=$1 AND state<>'archived' AND state<>$2
         RETURNING *
       ), alerts AS (
         INSERT INTO app_notifications(user_id,portal_content_id,source_key,type,title,message)
         SELECT u.id,c.id,'portal:'||c.id,c.kind,
                CASE c.kind WHEN 'campaign' THEN 'Nova campanha publicada' ELSE 'Novo comunicado' END,c.title
         FROM changed c CROSS JOIN app_users u
         WHERE c.state='published' AND c.notify AND u.active AND u.role='requester'
         ON CONFLICT(user_id,source_key) DO NOTHING
       )
       SELECT ${contentFields} FROM changed`, [req.params.id, state],
    );
    if (!rows[0]) { res.status(409).json({ error: 'A publicação já está neste estado ou foi arquivada.' }); return; }
    res.json({ item: rows[0] });
  } catch {
    res.status(503).json({ error: 'Não foi possível alterar a publicação.' });
  }
});

async function updateCampaignCover(req: Request, res: Response) {
  if (!idPattern.test(req.params.id)) { res.sendStatus(400); return; }
  const cover = req.method === 'DELETE' ? null : req.body;
  if (req.method !== 'DELETE' && (!Buffer.isBuffer(cover) || cover.length < 4 || cover.length > coverLimit ||
      cover[0] !== 255 || cover[1] !== 216 || cover.at(-2) !== 255 || cover.at(-1) !== 217)) {
    res.status(400).json({ error: 'Envie uma capa JPEG de até 750 kB.' }); return;
  }
  try {
    const result = await getPool().query(
      "UPDATE app_portal_content SET cover_image=$2,updated_at=now() WHERE id=$1 AND kind='campaign' AND state<>'archived'",
      [req.params.id, cover],
    );
    if (!result.rowCount) { res.sendStatus(404); return; }
    res.sendStatus(204);
  } catch {
    res.status(503).json({ error: 'Não foi possível atualizar a capa.' });
  }
}

portalRouter.put('/admin/portal-content/:id/cover', requireUser, requireAdmin,
  raw({ type: 'image/jpeg', limit: coverLimit }), updateCampaignCover,
  (error: { status?: number }, _req: Request, res: Response, next: NextFunction) => {
    if (error.status !== 413) { next(error); return; }
    res.status(413).json({ error: 'A capa deve ter até 750 kB.' });
  });
portalRouter.delete('/admin/portal-content/:id/cover', requireUser, requireAdmin, updateCampaignCover);

portalRouter.get('/portal/preferences', requireUser, async (req: AuthenticatedRequest, res) => {
  try {
    const { rows } = await getPool().query('SELECT portal_theme AS theme FROM app_users WHERE id=$1 AND active', [req.user!.id]);
    res.json({ theme: rows[0]?.theme ?? null });
  } catch {
    res.status(503).json({ error: 'Não foi possível carregar suas preferências.' });
  }
});

portalRouter.put('/portal/preferences', requireUser, async (req: AuthenticatedRequest, res) => {
  const { theme } = req.body ?? {};
  if (theme !== 'light' && theme !== 'dark') { res.status(400).json({ error: 'Selecione um tema válido.' }); return; }
  try {
    const result = await getPool().query('UPDATE app_users SET portal_theme=$2 WHERE id=$1 AND active', [req.user!.id, theme]);
    if (!result.rowCount) { res.sendStatus(404); return; }
    res.json({ theme });
  } catch {
    res.status(503).json({ error: 'Não foi possível salvar suas preferências.' });
  }
});
