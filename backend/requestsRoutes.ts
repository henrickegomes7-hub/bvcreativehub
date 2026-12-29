import { randomBytes, randomUUID } from 'node:crypto';
import { Router } from 'express';
import * as webpush from 'web-push';
import { allowedPushEndpoint } from './pushDestination.js';
import { canAccessAdmin, requireAdmin, requireUser, type AuthenticatedRequest } from './auth.js';
import { type DatabaseClient, getPool } from './database.js';
import { canReviewOwnMaterial, parseRequestInput, REQUIRED_CHECKLIST } from '../src/utils/requestRules.js';
import { getRequestHistory, requestQueries } from './requestQueries.js';
import { ACCESS_SQL, scope, mayReview, mayProduce } from './permissions.js';
import { notifyAdminsOfNewRequest, notifyRequestParticipants } from './notifications.js';

export const requestsRouter = Router();
requestsRouter.use(requestQueries);

const STATUS_LABELS: Record<string,string> = {
  backlog:'Triagem / Backlog',
  in_progress:'Em Produção',
  review:'Revisão Criativa / QA',
  client_approval:'Aprovação do Solicitante',
  approved:'Concluído e aprovado',
};

async function sendStatusPush(requesterId:string,requestId:string) {
  try {
    const pool=getPool();
    const config=(await pool.query('SELECT public_key,private_key FROM app_push_config WHERE id=1')).rows[0];
    if(!config) return;
    webpush.setVapidDetails(process.env.APP_URL?.startsWith('https://') ? process.env.APP_URL : 'mailto:support@bvcreativehub.com',config.public_key,config.private_key);
    const subscriptions=(await pool.query(
      'SELECT s.endpoint,s.p256dh,s.auth FROM app_push_subscriptions s JOIN app_users u ON u.id=s.user_id WHERE u.active AND u.id=$1',
      [requesterId],
    )).rows.filter(row => allowedPushEndpoint(row.endpoint));
    const payload=JSON.stringify({
      title:'BV Creative Hub',
      message:'Uma demanda mudou de etapa. Entre no Hub para consultar.',
      requestId,
    });
    const results = await Promise.allSettled(subscriptions.map(subscription=>webpush.sendNotification({
      endpoint:subscription.endpoint,
      keys:{p256dh:subscription.p256dh,auth:subscription.auth},
    },payload)));
    await Promise.all(results.map(async (result, index) => {
      if (result.status !== 'rejected') return;
      const statusCode = (result.reason as { statusCode?: number } | null)?.statusCode;
      if (statusCode === 404 || statusCode === 410) {
        await pool.query(
          'DELETE FROM app_push_subscriptions WHERE user_id=$1 AND endpoint=$2',
          [requesterId, subscriptions[index].endpoint],
        );
      }
    }));
  } catch (error) {
    console.warn('Falha ao enviar notificação push:', databaseErrorName(error));
  }
}

async function sendNewRequestPush(requestId:string) {
  try {
    const pool=getPool();
    const config=(await pool.query('SELECT public_key,private_key FROM app_push_config WHERE id=1')).rows[0];
    if(!config) return;
    webpush.setVapidDetails(process.env.APP_URL?.startsWith('https://') ? process.env.APP_URL : 'mailto:support@bvcreativehub.com',config.public_key,config.private_key);
    const subscriptions=(await pool.query(
      `SELECT s.endpoint,s.p256dh,s.auth
       FROM app_push_subscriptions s
       JOIN app_users u ON u.id=s.user_id
       WHERE u.role='admin' AND u.active=true AND u.email=$1`,
      [process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? ''],
    )).rows.filter(row => allowedPushEndpoint(row.endpoint));
    const payload=JSON.stringify({
      title:'BV Creative Hub',
      message:'Uma nova demanda está disponível no Hub.',
      requestId,
    });
    const results = await Promise.allSettled(subscriptions.map(subscription=>webpush.sendNotification({
      endpoint:subscription.endpoint,
      keys:{p256dh:subscription.p256dh,auth:subscription.auth},
    },payload)));
    await Promise.all(results.map(async (result, index) => {
      if (result.status !== 'rejected') return;
      const statusCode = (result.reason as { statusCode?: number } | null)?.statusCode;
      if (statusCode === 404 || statusCode === 410) {
        await pool.query(
          'DELETE FROM app_push_subscriptions WHERE endpoint=$1',
          [subscriptions[index].endpoint],
        );
      }
    }));
  } catch (error) {
    console.warn('Falha ao enviar notificação de nova demanda:', databaseErrorName(error));
  }
}

function databaseErrorName(error:unknown):string {
  if(error && typeof error==='object' && 'statusCode' in error) return String((error as {statusCode?:unknown}).statusCode || 'push_error');
  return 'push_error';
}

requestsRouter.get('/push/vapid-public-key',requireUser,async(req:AuthenticatedRequest,res)=>{
  try {
    const row=(await getPool().query('SELECT public_key FROM app_push_config WHERE id=1')).rows[0];
    res.json({publicKey:row?.public_key || null});
  } catch {
    res.status(503).json({error:'Não foi possível configurar as notificações.'});
  }
});

requestsRouter.post('/push/subscribe',requireUser,async(req:AuthenticatedRequest,res)=>{
  if(!req.user){res.status(401).json({error:'Faça login para continuar.'});return;}
  const subscription=req.body?.subscription;
  const keys=subscription?.keys;
  if(!allowedPushEndpoint(subscription?.endpoint) || typeof keys?.p256dh!=='string' ||
    !/^[A-Za-z0-9_-]{87}$/.test(keys.p256dh) || typeof keys.auth!=='string' || !/^[A-Za-z0-9_-]{22}$/.test(keys.auth)){
    res.status(400).json({error:'Dados de notificação inválidos.'});return;
  }
  try {
    await getPool().query(
      `INSERT INTO app_push_subscriptions(user_id,endpoint,p256dh,auth,updated_at)
       VALUES($1,$2,$3,$4,NOW())
       ON CONFLICT(endpoint) DO UPDATE SET user_id=EXCLUDED.user_id,p256dh=EXCLUDED.p256dh,auth=EXCLUDED.auth,updated_at=NOW()`,
      [req.user.id,subscription.endpoint,keys.p256dh,keys.auth],
    );
    res.status(201).json({enabled:true});
  } catch {
    res.status(503).json({error:'Não foi possível ativar as notificações.'});
  }
});

requestsRouter.delete('/push/subscribe',requireUser,async(req:AuthenticatedRequest,res)=>{
  if(!req.user){res.status(401).json({error:'Faça login para continuar.'});return;}
  const endpoint=typeof req.body?.endpoint==='string'?req.body.endpoint:'';
  try {
    await getPool().query('DELETE FROM app_push_subscriptions WHERE user_id=$1 AND endpoint=$2',[req.user.id,endpoint]);
    res.status(204).end();
  } catch {
    res.status(503).json({error:'Não foi possível desativar as notificações.'});
  }
});

export function formatRequestCode(year: string, sequence: string): string {
  return `BV-${year}-${sequence.padStart(3, '0')}`;
}

function validId(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}

requestsRouter.post('/requests', requireUser, async (req: AuthenticatedRequest, res) => {
  if (!req.user) {
    res.status(401).json({ error: 'Faça login para continuar.' });
    return;
  }
  if (req.user.role !== 'requester') {
    res.status(403).json({ error: 'Somente colaboradores podem abrir solicitações.' });
    return;
  }
  const parsed = parseRequestInput(req.body);
  if(!parsed.valid){res.status(400).json({error:'Confira os campos indicados.',fields:parsed.errors});return;}
  const body = parsed.data;
  const idempotencyKey = req.header('idempotency-key');
  if (idempotencyKey !== undefined && !validId(idempotencyKey)) {
    res.status(400).json({ error: 'Identificador de envio inválido.' }); return;
  }
  try {
    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const department = await client.query(
        'SELECT 1 FROM app_departments WHERE id = $1',
        [body.department_id],
      );
      if (department.rowCount === 0) {
        await client.query('ROLLBACK');
        res.status(400).json({ error: 'Selecione um departamento válido.' });
        return;
      }
      const sequence = await client.query<{ year: string; number: string }>(
        `SELECT EXTRACT(YEAR FROM NOW())::text AS year,
                nextval('creative_request_code_seq')::text AS number`,
      );
      const requestId = idempotencyKey ?? randomUUID();
      const now = new Date().toISOString();
      const data = {
        title: body.title.trim().slice(0, 255),
        description: body.description.trim(),
        department_id: body.department_id,
        priority: body.priority,
        format: body.format,
        deadline: body.deadline,
        estimated_hours: body.estimated_hours,
        tags: body.tags.slice(0, 30).map((tag: string) => tag.slice(0, 100)),
        briefing: body.briefing,
        id: requestId,
        code: formatRequestCode(sequence.rows[0].year, sequence.rows[0].number),
        requester_id: req.user.id,
        requester_name: req.user.name,
        status: 'backlog',
        assignee_id: undefined,
        assignee_name: undefined,
        created_at: now,
        updated_at: now,
        current_version: 0,
        versions: [],
        comments: [],
        approvals: [],
      };
      const inserted = await client.query(
        'INSERT INTO creative_requests (id, requester_id, code, data) VALUES ($1, $2, $3, $4) ON CONFLICT (id) DO NOTHING',
        [requestId, req.user.id, data.code, data],
      );
      if (inserted.rowCount === 0) {
        const { rows } = await client.query('SELECT data FROM creative_requests WHERE id=$1 AND requester_id=$2', [requestId, req.user.id]);
        await client.query('ROLLBACK');
        if (!rows[0]) { res.status(409).json({ error: 'Identificador de envio indisponível.' }); return; }
        res.json({ request: rows[0].data }); return;
      }
      await notifyAdminsOfNewRequest(client, requestId, `${req.user.name} enviou: ${data.title}`, req.user.id);
      await client.query(
        `INSERT INTO app_notifications(user_id,request_id,source_key,type,title,message)
         VALUES($1,$2,$3,'new_request','Solicitação recebida',$4) ON CONFLICT(user_id,source_key) DO NOTHING`,
        [req.user.id, requestId, `request:${requestId}:created`, data.title],
      );
      await client.query('COMMIT');
      await sendNewRequestPush(requestId);
      res.status(201).json({ request: data });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Erro ao criar demanda:');
    res.status(503).json({ error: 'Não foi possível criar a demanda.' });
  }
});

requestsRouter.patch('/requests/:id', requireUser, async (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  if (!req.user || req.user.role !== 'requester') {
    res.status(403).json({ error: 'Somente colaboradores podem editar suas próprias solicitações.' });
    return;
  }
  const parsed = parseRequestInput(req.body);
  if(!validId(id) || !parsed.valid){res.status(400).json({error:'Confira os campos indicados.',fields:parsed.valid ? {} : parsed.errors});return;}
  const body = parsed.data;
  let client: DatabaseClient | undefined;
  let failed = false;
  try {
    client = await getPool().connect();
    await client.query('BEGIN');
    const department = await client.query('SELECT 1 FROM app_departments WHERE id = $1', [body.department_id]);
    if (department.rowCount === 0) {
      await client.query('ROLLBACK');
      res.status(400).json({ error: 'Selecione um departamento válido.' });
      return;
    }
    const existing = (await client.query(
      `SELECT data FROM creative_requests
       WHERE id=$1 AND requester_id=$2 AND data->>'status'<>'approved' AND data->>'archived_at' IS NULL
       FOR UPDATE`,
      [id, req.user.id],
    )).rows[0];
    if (!existing) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Solicitação não encontrada ou sem permissão.' });
      return;
    }
    if (req.body.expected_updated_at !== undefined && existing.data.updated_at !== req.body.expected_updated_at) {
      await client.query('ROLLBACK');
      res.status(409).json({ error: 'A solicitação mudou durante a edição. Copie suas alterações e reabra a solicitação.' });
      return;
    }
    const before = Object.fromEntries(
      ['title', 'description', 'department_id', 'priority', 'format', 'deadline', 'estimated_hours', 'tags', 'briefing']
        .map(key => [key, existing.data[key]]),
    );
    const result = await client.query(
      `UPDATE creative_requests
       SET data = data || jsonb_build_object(
         'title', $3::text,
         'description', $4::text,
         'department_id', $5::text,
         'priority', $6::text,
         'format', $7::text,
         'deadline', $8::text,
         'estimated_hours', $9::numeric,
         'tags', $10::jsonb,
         'briefing', $11::jsonb,
         'updated_at', NOW()
       )
       WHERE id = $1 AND requester_id = $2 AND data->>'status'<>'approved' AND data->>'archived_at' IS NULL
       RETURNING data`,
      [
        id,
        req.user.id,
        body.title.trim(),
        body.description.trim(),
        body.department_id,
        body.priority,
        body.format,
        new Date(body.deadline).toISOString(),
        body.estimated_hours,
        JSON.stringify(body.tags.slice(0, 30).map((tag: string) => tag.trim().slice(0, 100))),
        JSON.stringify(body.briefing),
      ],
    );
    const after = Object.fromEntries(
      ['title', 'description', 'department_id', 'priority', 'format', 'deadline', 'estimated_hours', 'tags', 'briefing']
        .map(key => [key, result.rows[0].data[key]]),
    );
    await client.query(
      `INSERT INTO request_events(id,request_id,actor_id,action,reason,snapshot)
       VALUES($1,$2,$3,'edit','Solicitação atualizada',$4)`,
      [randomUUID(), id, req.user.id, { before, after }],
    );
    await client.query('COMMIT');
    res.json({ request: result.rows[0].data });
  } catch (error) {
    failed = true;
    await client?.query('ROLLBACK').catch(() => undefined);
    console.error('Erro ao editar demanda:');
    res.status(503).json({ error: 'Não foi possível editar a solicitação.' });
  } finally {
    client?.release(failed);
  }
});

requestsRouter.delete('/requests/:id', requireUser, async (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  if (!req.user || req.user.role !== 'requester') {
    res.status(403).json({ error: 'Somente colaboradores podem excluir suas próprias solicitações.' });
    return;
  }
  if (!validId(id)) {
    res.status(400).json({ error: 'Solicitação inválida.' });
    return;
  }
  try {
    const result = await getPool().query(
      `DELETE FROM creative_requests WHERE id = $1 AND requester_id = $2 AND data->>'status'='backlog' AND data->>'archived_at' IS NULL AND NOT EXISTS(SELECT 1 FROM request_events WHERE request_id=$1) RETURNING id`,
      [id, req.user.id],
    );
    if (!result.rows[0]) {
      res.status(404).json({ error: 'Solicitação não encontrada ou sem permissão.' });
      return;
    }
    res.status(204).end();
  } catch (error) {
    console.error('Erro ao excluir demanda:');
    res.status(503).json({ error: 'Não foi possível excluir a solicitação.' });
  }
});


type WorkflowAction = 'status' | 'assignee' | 'approver' | 'comments' | 'approvals' | 'reopen' | 'archive';
async function changeRequest(req: AuthenticatedRequest, res: import('express').Response, action: WorkflowAction) {
  const {id}=req.params, body=req.body??{};
  if(!req.user || !validId(id)){res.status(400).json({error:'Demanda inválida.'});return;}
  let client: DatabaseClient | undefined;
  let failed=false;
  try {
    client=await getPool().connect();await client.query('BEGIN');
    const row=(await client.query(`SELECT data FROM creative_requests WHERE ${ACCESS_SQL} AND id=$4 FOR UPDATE`,[...scope(req),id])).rows[0];
    if(!row){await client.query('ROLLBACK');res.status(404).json({error:'Demanda não encontrada.'});return;}
    const data=row.data, original={status:data.status,deadline:data.deadline,completed_at:data.completed_at,completion_deadline:data.completion_deadline,approval:data.approvals?.at(-1)};
    const now=new Date().toISOString();
    const reject = async (code:number,error:string) => {await client!.query('ROLLBACK');res.status(code).json({error});};
    let notificationSource: string | undefined;
    if(data.archived_at){await reject(409,'Esta demanda está arquivada.');return;}
    if(action==='comments'){
      if(typeof body.content!=='string' || !body.content.trim() || body.content.length>5000){await reject(400,'Use um comentário de 1 a 5000 caracteres.');return;}
      const commentId=randomUUID();
      notificationSource=`comment:${commentId}`;
      data.comments=[...(data.comments??[]),{id:commentId,request_id:id,user_id:req.user.id,user_name:req.user.name,user_role:req.user.role,content:body.content.trim(),is_adjustment:body.is_adjustment === true,resolved:false,version_number:data.current_version,created_at:now}];
    } else if(action==='assignee' || action==='approver'){
      if(!canAccessAdmin(req)){await reject(403,'Somente a administração pode delegar responsabilidades.');return;}
      if (data.status === 'approved' || (Object.hasOwn(body, 'expected') && (data[action + '_id'] ?? null) !== body.expected)) {
        await reject(409, 'A demanda foi concluída ou a atribuição mudou. Atualize a fila.'); return;
      }
      const field=action==='assignee'?'assigneeId':'approverId';
      const personId=body[field];
      if(personId!==null && (typeof personId!=='string' || !validId(personId))){await reject(400,'Selecione uma conta válida.');return;}
      const person=personId===null?null:(await client.query('SELECT id,name,role FROM app_users WHERE id=$1 AND active FOR SHARE',[personId])).rows[0];
      if(personId!==null && (!person || ![action==='assignee'?'designer':'art_director','admin'].includes(person.role))){await reject(400,'Selecione uma pessoa com a responsabilidade correspondente.');return;}
      data[action+'_id']=person?.id??null;data[action+'_name']=person?.name??null;
    } else if(action==='status'){
      if(!mayProduce(req,data) && !(body.status === 'client_approval' && mayReview(req,data))){
        await reject(403,'Você não tem permissão para movimentar esta demanda.');return;
      }
      if(body.status==='approved'){await reject(409,'Para concluir, registre um parecer de aprovação.');return;}
      if(data.status==='approved'){await reject(409,'Reabra a demanda informando o motivo.');return;}
      const next: Record<string,string[]>={backlog:['in_progress'],in_progress:['review'],review:['client_approval','in_progress'],client_approval:['in_progress']};
      if(!next[data.status]?.includes(body.status)){await reject(409,'Transição indisponível nesta etapa.');return;}
      if (body.status === 'client_approval') {
        if (typeof body.fileId !== 'string' || !validId(body.fileId) ||
          typeof body.guidance !== 'string' || body.guidance.length > 2000) {
          await reject(400, 'Selecione o arquivo da versão que será enviada para aprovação.'); return;
        }
        const { rows: [file] } = await client.query(
          'SELECT id,file_name,mime_type,size_bytes FROM app_request_files WHERE id=$1 AND request_id=$2 AND uploaded_by<>$3',
          [body.fileId, id, data.requester_id],
        );
        if (!file) { await reject(400, 'Selecione um arquivo de produção desta solicitação.'); return; }
        const currentVersion = Number.isSafeInteger(data.current_version) ? data.current_version : 0;
        data.current_version = currentVersion + 1;
        data.versions = [...(data.versions ?? []), {
          id: randomUUID(), request_id: id, version_number: data.current_version,
          file_id: file.id, file_name: file.file_name, file_type: file.mime_type, file_size: String(file.size_bytes),
          file_url: '', preview_url: '', changelog: body.guidance.trim(),
          created_by: req.user.id, created_by_name: req.user.name, created_at: now,
        }];
      }
      data.status=body.status;
    } else if(action==='approvals'){
      const requesterReview = req.user.role === 'requester';
      const canReviewMaterial = requesterReview
        ? canReviewOwnMaterial({ id: req.user.id, role: 'requester' }, data)
        : mayReview(req,data);
      if (!canReviewMaterial) {
        await reject(requesterReview && data.requester_id === req.user.id && (data.current_version ?? 0) > 0 ? 409 : 403,
          'Esta versão não está disponível para seu parecer.'); return;
      }
      if (data.status === 'approved' ||
          ((requesterReview || body.expected_version !== undefined) && body.expected_version !== (data.current_version ?? 0))) {
        await reject(409, 'A versão ou a etapa mudou. Abra novamente a solicitação antes de enviar seu parecer.'); return;
      }
      if(!['approved','approved_with_notes','changes_requested'].includes(body.decision) ||
         typeof body.feedback!=='string' || body.feedback.length>5000 ||
         !Array.isArray(body.checklist) || body.checklist.length>50 ||
         body.checklist.some((item:any)=>!item || typeof item.item!=='string' || item.item.length>500 || typeof item.checked!=='boolean') ||
         (body.delivery_reference!==undefined && (typeof body.delivery_reference!=='string' || body.delivery_reference.length>2000))){
        await reject(400,'Confira o parecer e o checklist.');return;
      }
      if (body.decision === 'changes_requested' && !body.feedback.trim()) {
        await reject(400, 'Descreva as alterações necessárias.'); return;
      }
      if(!requesterReview && body.decision!=='changes_requested' && !REQUIRED_CHECKLIST.every(item=>body.checklist.some((entry:any)=>entry.item===item && entry.checked))){
        await reject(400,'Confirme todos os itens obrigatórios para aprovar.');return;
      }
      const referenceFiles: unknown = body.reference_file_ids ?? [];
      if (!Array.isArray(referenceFiles) || referenceFiles.length > 10 ||
          referenceFiles.some(file => typeof file !== 'string' || !validId(file))) {
        await reject(400, 'Confira os arquivos de referência.'); return;
      }
      const referenceIds = [...new Set(referenceFiles as string[])];
      if (referenceIds.length) {
        const { rows } = await client.query(
          'SELECT id FROM app_request_files WHERE request_id=$1 AND uploaded_by=$2 AND id=ANY($3::uuid[])',
          [id, req.user.id, referenceIds],
        );
        if (rows.length !== referenceIds.length) { await reject(400, 'Selecione seus arquivos desta solicitação.'); return; }
      }
      const approval={id:randomUUID(),request_id:id,reviewer_id:req.user.id,reviewer_name:req.user.name,reviewer_role:req.user.role,decision:body.decision,feedback:body.feedback,checklist:body.checklist,delivery_reference:body.delivery_reference??'',reference_file_ids:referenceIds,version_number:data.current_version??0,created_at:now};
      data.approvals=[...(data.approvals??[]),approval];
      data.status=body.decision==='changes_requested'?'in_progress':'approved';
      if(data.status==='approved'){data.completed_at=now;data.completion_deadline=data.deadline;}
    } else {
      if(!canAccessAdmin(req) && !(action==='reopen' && mayReview(req,data))){await reject(403,'Você não tem permissão para esta ação.');return;}
      if(typeof body.reason!=='string' || !body.reason.trim() || body.reason.length>2000){await reject(400,'Informe o motivo de até 2000 caracteres.');return;}
      if(action==='reopen'){
        if(data.status!=='approved'){await reject(409,'Somente demandas concluídas podem ser reabertas.');return;}
        data.status='in_progress';data.completed_at=null;data.completion_deadline=null;
      } else data.archived_at=now;
    }
    data.updated_at=now;
    await client.query('UPDATE creative_requests SET data=$2 WHERE id=$1',[id,data]);
    if (action !== 'comments') {
      const snapshot = { ...original, after: { status: data.status, assignee_name: data.assignee_name, approver_name: data.approver_name } };
      const reason = action === 'reopen' || action === 'archive' ? body.reason.trim() : '';
      const eventId=randomUUID();
      notificationSource=`event:${eventId}`;
      await client.query(
        'INSERT INTO request_events(id,request_id,actor_id,action,reason,snapshot) VALUES($1,$2,$3,$4,$5,$6)',
        [eventId, id, req.user.id, action, reason, snapshot],
      );
    }
    if(notificationSource){
      const handoff = action === 'status' && data.status === 'client_approval';
      const notificationType=action==='approvals'||handoff?'approval':action==='comments'?'comment':action==='assignee'||action==='approver'?'assignment':'status';
      const notificationTitle=action==='comments'?'Novo comentário na demanda'
        :action==='approvals'?'Parecer registrado'
        :action==='assignee'?'Responsável pela execução atualizado'
        :action==='approver'?'Aprovador atualizado'
        :handoff?'Material encaminhado para aprovação'
        :action==='reopen'?'Demanda reaberta'
        :action==='archive'?'Demanda arquivada'
        :`Demanda em ${STATUS_LABELS[data.status] || data.status}`;
      const notificationMessage=action==='comments'
        ? `${req.user.name} comentou em "${data.title}".`
        : action==='approvals'
          ? `${req.user.name} registrou um parecer para "${data.title}".`
          : action==='assignee'||action==='approver'
            ? `${req.user.name} atualizou as responsabilidades de "${data.title}".`
            : `${req.user.name} atualizou "${data.title}".`;
      await notifyRequestParticipants(client,{
        requestId:id,
        requesterId:data.requester_id,
        assigneeId:data.assignee_id,
        approverId:data.approver_id,
        actorId:req.user.id,
        sourceKey:notificationSource,
        type:notificationType,
        title:notificationTitle,
        message:notificationMessage,
      });
    }
    const history = await getRequestHistory(id, client);
    await client.query('COMMIT');
    if(action==='status'){
      void sendStatusPush(data.requester_id,id);
    }
    res.json({request:{ ...data, history }});
  }catch{failed=true;res.status(503).json({error:'Não foi possível salvar a alteração. Tente novamente.'});}
  finally{client?.release(failed);}
}
for(const action of ['status','assignee','approver'] as const) requestsRouter.patch('/requests/:id/'+action,requireUser,(req,res)=>{void changeRequest(req,res,action);});
for(const action of ['comments','approvals','reopen','archive'] as const) requestsRouter.post('/requests/:id/'+action,requireUser,(req,res)=>{void changeRequest(req,res,action);});
