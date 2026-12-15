import { randomUUID } from 'node:crypto';
import { Router, raw, type Response } from 'express';
import { ensureDatabaseSchema, getPool } from './database.js';
import { requireUser, type AuthenticatedRequest } from './auth.js';
import { ACCESS_SQL, scope } from './permissions.js';
import { notifyRequestParticipants } from './notifications.js';
import { getRequestHistory } from './requestQueries.js';

export const requestFilesRouter = Router();

const fileLimit = 4 * 1024 * 1024;
const allowedTypes: Record<string, { mime: string; signature: (file: Buffer) => boolean }> = {
  '.pdf': { mime: 'application/pdf', signature: file => file.subarray(0, 5).toString('ascii') === '%PDF-' },
  '.jpg': { mime: 'image/jpeg', signature: file => file[0] === 0xff && file[1] === 0xd8 && file.at(-2) === 0xff && file.at(-1) === 0xd9 },
  '.jpeg': { mime: 'image/jpeg', signature: file => file[0] === 0xff && file[1] === 0xd8 && file.at(-2) === 0xff && file.at(-1) === 0xd9 },
  '.png': { mime: 'image/png', signature: file => file.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) },
  '.webp': { mime: 'image/webp', signature: file => file.subarray(0, 4).toString('ascii') === 'RIFF' && file.subarray(8, 12).toString('ascii') === 'WEBP' },
  '.zip': { mime: 'application/zip', signature: file => file[0] === 0x50 && file[1] === 0x4b && [0x03, 0x05, 0x07].includes(file[2]) },
};

function validId(value: string): boolean {
  return /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value);
}

function safeFileName(header: string | undefined): string | null {
  if (!header) return null;
  try {
    const decoded = decodeURIComponent(header);
    const name = decoded.replace(/\\/g, '/').split('/').pop()?.replace(/[\u0000-\u001f\u007f]/g, '').trim();
    return name && name.length <= 255 && name !== '.' && name !== '..' ? name : null;
  } catch {
    return null;
  }
}

function handleUploadError(error: { status?: number }, _req: AuthenticatedRequest, res: Response, next: (error?: unknown) => void) {
  if (error.status !== 413) { next(error); return; }
  res.status(413).json({ error: 'Cada arquivo deve ter no máximo 4 MB.' });
}

requestFilesRouter.get('/requests/:requestId/files', requireUser, async (req: AuthenticatedRequest, res) => {
  if (!validId(req.params.requestId)) { res.status(400).json({ error: 'Demanda inválida.' }); return; }
  try {
    await ensureDatabaseSchema();
    const result = await getPool().query(
      `SELECT f.id::text AS id,f.request_id::text AS request_id,f.file_name,f.mime_type,
              f.size_bytes,f.uploaded_by::text AS uploader_id,u.name AS uploader_name,
              f.created_at::text AS created_at
       FROM app_request_files f
       JOIN creative_requests r ON r.id=f.request_id
       JOIN app_users u ON u.id=f.uploaded_by
       WHERE ${ACCESS_SQL} AND f.request_id=$4
       ORDER BY f.created_at,f.id`,
      [...scope(req), req.params.requestId],
    );
    res.json({ files: result.rows });
  } catch {
    res.status(503).json({ error: 'Não foi possível carregar os arquivos da demanda.' });
  }
});

requestFilesRouter.post('/requests/:requestId/files', requireUser,
  raw({ type: 'application/octet-stream', limit: fileLimit }),
  async (req: AuthenticatedRequest, res: Response) => {
    const requestId = req.params.requestId;
    const file = req.body;
    const fileName = safeFileName(req.header('x-file-name'));
    const extension = fileName?.slice(fileName.lastIndexOf('.')).toLowerCase();
    const type = extension ? allowedTypes[extension] : undefined;
    const declaredMime = req.header('x-file-type');
    if (!validId(requestId)) { res.status(400).json({ error: 'Demanda inválida.' }); return; }
    if (!Buffer.isBuffer(file) || !file.length || file.length > fileLimit) {
      res.status(400).json({ error: 'Selecione um arquivo válido de até 4 MB.' });
      return;
    }
    if (!fileName || !type || (declaredMime && declaredMime !== type.mime) || !type.signature(file)) {
      res.status(400).json({ error: 'Tipo de arquivo não permitido ou conteúdo inválido. Use PDF, JPEG, PNG, WebP ou ZIP.' });
      return;
    }

    let client;
    let failed = false;
    try {
      await ensureDatabaseSchema();
      client = await getPool().connect();
      await client.query('BEGIN');
      const request = (await client.query(
        `SELECT data FROM creative_requests WHERE ${ACCESS_SQL} AND id=$4 FOR UPDATE`,
        [...scope(req), requestId],
      )).rows[0];
      if (!request) {
        await client.query('ROLLBACK');
        res.status(404).json({ error: 'Demanda não encontrada.' });
        return;
      }
      if (request.data.archived_at) {
        await client.query('ROLLBACK');
        res.status(409).json({ error: 'Não é possível adicionar arquivos a uma demanda arquivada.' });
        return;
      }
      const reference = req.user!.id === request.data.requester_id;
      const count = await client.query(
        'SELECT COUNT(*)::int AS count FROM app_request_files WHERE request_id=$1 AND (uploaded_by=$2)=$3::boolean',
        [requestId, request.data.requester_id, reference],
      );
      if (count.rows[0].count >= 10) {
        await client.query('ROLLBACK');
        res.status(409).json({ error: reference
          ? 'A demanda já atingiu o limite de 10 arquivos de referência do solicitante.'
          : 'A demanda já atingiu o limite de 10 arquivos da equipe.' });
        return;
      }
      const inserted = await client.query(
        `INSERT INTO app_request_files(request_id,file_name,mime_type,size_bytes,content,uploaded_by)
         VALUES($1,$2,$3,$4,$5,$6)
         RETURNING id::text AS id,request_id::text AS request_id,file_name,mime_type,
                   size_bytes,uploaded_by::text AS uploader_id,created_at::text AS created_at`,
        [requestId, fileName, type.mime, file.length, file, req.user!.id],
      );
      const uploaded = inserted.rows[0];
      const eventId = randomUUID();
      await client.query(
        'INSERT INTO request_events(id,request_id,actor_id,action,reason,snapshot) VALUES($1,$2,$3,$4,$5,$6)',
        [eventId, requestId, req.user!.id, 'file', fileName, { after: { file_id: uploaded.id, file_name: fileName } }],
      );
      await notifyRequestParticipants(client, {
        requestId,
        requesterId: request.data.requester_id,
        assigneeId: request.data.assignee_id,
        approverId: request.data.approver_id,
        actorId: req.user!.id,
        sourceKey: `file:${uploaded.id}`,
        type: 'comment',
        title: 'Arquivo adicionado à demanda',
        message: `${req.user!.name} adicionou o arquivo "${fileName}".`,
      });
      const history = await getRequestHistory(requestId, client);
      await client.query('COMMIT');
      res.status(201).json({ file: { ...uploaded, uploader_name: req.user!.name }, history });
    } catch {
      failed = true;
      res.status(503).json({ error: 'Não foi possível salvar o arquivo.' });
    } finally {
      client?.release(failed);
    }
  },
  handleUploadError,
);

requestFilesRouter.get('/requests/:requestId/files/:fileId', requireUser, async (req: AuthenticatedRequest, res) => {
  if (!validId(req.params.requestId) || !validId(req.params.fileId)) {
    res.status(400).json({ error: 'Arquivo inválido.' });
    return;
  }
  try {
    await ensureDatabaseSchema();
    const result = await getPool().query(
      `SELECT f.file_name,f.mime_type,f.content
       FROM app_request_files f
       JOIN creative_requests r ON r.id=f.request_id
       WHERE ${ACCESS_SQL} AND f.request_id=$4 AND f.id=$5`,
      [...scope(req), req.params.requestId, req.params.fileId],
    );
    const storedFile = result.rows[0];
    if (!storedFile) { res.sendStatus(404); return; }
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const displayInline = req.query.preview === '1' && ['image/jpeg', 'image/png', 'image/webp'].includes(storedFile.mime_type);
    res.setHeader('Content-Disposition', `${displayInline ? 'inline' : 'attachment'}; filename="download"; filename*=UTF-8''${encodeURIComponent(storedFile.file_name)}`);
    res.type(storedFile.mime_type).send(storedFile.content);
  } catch {
    res.status(503).json({ error: 'Não foi possível baixar o arquivo.' });
  }
});
