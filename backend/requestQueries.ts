import { validCalendarDate } from '../src/utils/portal.js';
import { Router } from 'express';
import { getPool, type DatabaseClient } from './database.js';
import { requireUser, type AuthenticatedRequest } from './auth.js';
import { ACCESS_SQL, scope } from './permissions.js';
import { calculateProductivityMetrics } from '../src/utils/workflow.js';
import { toCsv } from '../src/utils/csv.js';
import { FORMAT_CATEGORIES } from '../src/constants/assetFormats.js';

export const requestQueries = Router();
export async function getRequestHistory(requestId: string, client: Pick<DatabaseClient, 'query'> = getPool()) {
  const { rows } = await client.query(
    `SELECT e.id, e.actor_id, u.name AS actor_name, e.action, e.reason, e.snapshot, e.created_at
     FROM request_events e LEFT JOIN app_users u ON u.id=e.actor_id
     WHERE e.request_id=$1 ORDER BY e.created_at,e.id`,
    [requestId],
  );
  return rows;
}
const SUMMARY = `(data - ARRAY['briefing','description','comments','approvals','versions','history'])
 || jsonb_build_object('campaign_name',data->'briefing'->>'campaign_name',
 'campaign_id',data->'briefing'->>'campaign_id',
 'has_review',CASE WHEN jsonb_typeof(data->'approvals') = 'array' THEN jsonb_array_length(data->'approvals')>0 ELSE false END,
 'had_changes_requested',COALESCE(data->'approvals','[]') @> '[{"decision":"changes_requested"}]',
 'adjustments_requested',COALESCE((data->'approvals'->-1->>'decision')='changes_requested' AND (data->>'status')='in_progress',false),
 'first_time_approved',(CASE WHEN data->>'current_version' ~ '^[0-9]{1,9}$' THEN (data->>'current_version')::int<=1 ELSE true END)
 AND NOT (COALESCE(data->'approvals','[]') @> '[{"decision":"changes_requested"}]'))`;

// Validate calendar dates before casting legacy values. Only internal SQL expressions are passed here.
function parsedDeadline(column: string) {
  return `CASE WHEN ${column} ~ '^[1-9][0-9]{3}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]([.][0-9]{3})?Z$'
            THEN CASE WHEN substring(${column},9,2)::int <= extract(day FROM
              make_date(substring(${column},1,4)::int,substring(${column},6,2)::int,1) + interval '1 month - 1 day')
              THEN ${column}::timestamptz END END`;
}

const deadlineSql = parsedDeadline("(data->>'deadline')");
const alertWindow = 36 * 60 * 60 * 1000;

// Compare both titles with the same case, accent and punctuation rules.
function normalizedTitle(expression: string) {
  return `trim(regexp_replace(translate(lower(${expression}), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc'), '[^[:alnum:]]+', ' ', 'g'))`;
}

requestQueries.post('/requests/possible-duplicates', requireUser, async (req: AuthenticatedRequest, res) => {
  if (req.user!.role !== 'requester') { res.sendStatus(403); return; }
  const title = req.body?.title;
  if (typeof title !== 'string' || title.trim().length < 3 || title.length > 255) {
    res.status(400).json({ error: 'Confira o título.' }); return;
  }
  try {
    const { rows } = await getPool().query(`
      SELECT id, code, data->>'status' AS status, data->>'format' AS format
      FROM creative_requests
      WHERE requester_id = $1::uuid AND data->>'archived_at' IS NULL AND data->>'status' <> 'approved'
        AND ${normalizedTitle("data->>'title'")} = ${normalizedTitle('$2::text')}
      ORDER BY created_at DESC, id DESC LIMIT 3`, [req.user!.id, title]);
    res.json({ matches: rows });
  } catch {
    res.status(503).json({ error: 'Não foi possível verificar duplicatas.' });
  }
});

requestQueries.get('/requests/deadline-alerts', requireUser, async (req: AuthenticatedRequest, res) => {
  const now = Date.now();
  try {
    const { rows } = await getPool().query(`
      WITH active AS (
        SELECT ${deadlineSql} AS deadline FROM creative_requests
        WHERE ${ACCESS_SQL} AND data->>'archived_at' IS NULL AND data->>'status' <> 'approved'
      )
      SELECT count(*) FILTER (WHERE deadline < $4::timestamptz)::int AS overdue,
        count(*) FILTER (WHERE deadline BETWEEN $4::timestamptz AND $5::timestamptz)::int AS due
      FROM active`, [...scope(req), new Date(now).toISOString(), new Date(now + alertWindow).toISOString()]);
    res.json(rows[0]);
  } catch {
    res.status(503).json({ error: 'Alertas de prazo indisponíveis.' });
  }
});

function filter(req:AuthenticatedRequest) {
  const params: unknown[] = scope(req);
  const conditions=[ACCESS_SQL];
  if(req.query.archived!=='true') conditions.push("data->>'archived_at' IS NULL");
  if (req.query.attention === 'due' || req.query.attention === 'overdue') {
    const now = Date.now();
    conditions.push("data->>'status' <> 'approved'", "data->>'archived_at' IS NULL");
    params.push(new Date(now).toISOString());
    if (req.query.attention === 'due') {
      params.push(new Date(now + alertWindow).toISOString());
      conditions.push(`${deadlineSql} BETWEEN $${params.length - 1}::timestamptz AND $${params.length}::timestamptz`);
    } else {
      conditions.push(`${deadlineSql} < $${params.length}::timestamptz`);
    }
  } else if (req.query.attention === 'approval') {
    conditions.push("data->>'status' IN ('review','client_approval')", "data->>'archived_at' IS NULL");
  } else if (req.query.attention === 'production') {
    conditions.push("data->>'status' IN ('in_progress','review')");
  } else if (req.query.attention === 'unassigned' || req.query.attention === 'critical') {
    conditions.push("data->>'status' <> 'approved'", "data->>'archived_at' IS NULL");
    if (req.query.attention === 'unassigned') {
      conditions.push("NULLIF(data->>'assignee_id','') IS NULL");
    } else {
      // Briefing deadlines are stored in UTC ISO format. Normalize optional milliseconds before comparing.
      params.push(new Date(Date.now() + 43_380_000).toISOString());
      conditions.push("data->>'deadline' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}([.][0-9]{3})?Z$'",
        `regexp_replace(data->>'deadline', '(:[0-9]{2})Z$', '\\1.000Z') COLLATE "C" < $${params.length}`);
    }
  }
  if (req.query.workload === 'true') {
    conditions.push("data->>'archived_at' IS NULL", `(data->>'status' <> 'approved' OR
      CASE WHEN jsonb_typeof(data->'approvals') = 'array' THEN jsonb_array_length(data->'approvals') > 0 ELSE false END)`);
  }
  const { calendarFrom, calendarTo } = req.query;
  if (calendarFrom !== undefined || calendarTo !== undefined) {
    if (!validCalendarDate(calendarFrom) || !validCalendarDate(calendarTo) || calendarFrom > calendarTo) {
      throw new RangeError('Período do calendário inválido.');
    }
    const start = '$' + params.push(calendarFrom) + '::date';
    const end = '$' + params.push(calendarTo) + '::date';
    // Campaigns can include deliveries outside their publication period.
    conditions.push(`((${deadlineSql} AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN ${start} AND ${end}
      OR EXISTS (SELECT 1 FROM app_portal_content campaign
        WHERE campaign.kind='campaign' AND campaign.state='published'
        AND campaign.starts_on <= ${end} AND campaign.ends_on >= ${start}
        AND CASE WHEN NULLIF(data->'briefing'->>'campaign_id','') IS NOT NULL
          THEN campaign.id::text = data->'briefing'->>'campaign_id'
          ELSE lower(trim(campaign.title)) = lower(trim(data->'briefing'->>'campaign_name')) END))`);
  }
  const category = FORMAT_CATEGORIES.find(item => item.label === req.query.category);
  if (category) {
    params.push(category.options);
    conditions.push(`data->>'format'=ANY($${params.length}::text[])`);
  }
  for(const key of ['status','department_id','priority']) {
    const value=req.query[key];
    if(typeof value==='string' && value && value!=='all') {params.push(value);conditions.push(`data->>'${key}'=$${params.length}`);}
  }
  if(typeof req.query.q==='string' && req.query.q.trim()){
    params.push('%'+req.query.q.trim().slice(0,200).replace(/[\\%_]/g,'\\$&')+'%');
    conditions.push(`(code ILIKE $${params.length} OR data->>'title' ILIKE $${params.length} OR data->>'tags' ILIKE $${params.length})`);
  }
  for(const [key,operator] of [['from','>='],['to','<=']]){
    const value=req.query[key];
    if(typeof value==='string' && value){
      if(!Number.isFinite(Date.parse(value))) throw new RangeError('Filtro de data inválido.');
      params.push(new Date(value).toISOString());conditions.push(`created_at ${operator} $${params.length}::timestamptz`);
    }
  }
  return {params,where:conditions.join(' AND ')};
}

requestQueries.get('/requests',requireUser,async(req:AuthenticatedRequest,res)=>{
  try{
    const {params,where}=filter(req);
    const pageParams = [...params];
    const ascending = req.query.sort === 'oldest';
    const direction = ascending ? 'ASC' : 'DESC';
    let cursor='';
    if(req.query.cursor){
      const encoded = req.query.cursor;
      if (typeof encoded !== 'string' || encoded.length > 512 || !/^[a-z0-9_-]+$/i.test(encoded)) throw new RangeError('Cursor inválido.');
      const value=JSON.parse(Buffer.from(encoded,'base64url').toString());
      if(typeof value?.created_at !== 'string' || !Number.isFinite(Date.parse(value.created_at)) ||
        typeof value.id !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value.id)) throw new RangeError('Cursor inválido.');
      pageParams.push(value.created_at,value.id);cursor=` AND (created_at,id)${ascending ? '>' : '<'}($${pageParams.length-1}::timestamptz,$${pageParams.length}::uuid)`;
    }
    const limit=Math.min(200,Math.max(1,Math.trunc(Number(req.query.limit))||50));
    pageParams.push(limit+1);
    const total=await getPool().query(`SELECT COUNT(*)::int AS total FROM creative_requests WHERE ${where}`,params);
    const rows=(await getPool().query(`SELECT ${SUMMARY} AS data,created_at::text AS created_at,id FROM creative_requests WHERE ${where}${cursor} ORDER BY created_at ${direction},id ${direction} LIMIT $${pageParams.length}`,pageParams)).rows;
    const page=rows.slice(0,limit),last=page.at(-1);
    res.json({requests:page.map(r=>r.data),total:total.rows[0].total,nextCursor:rows.length>limit?Buffer.from(JSON.stringify({created_at:last.created_at,id:last.id})).toString('base64url'):null});
  }catch(error) {const badFilter=error instanceof SyntaxError || error instanceof RangeError;res.status(badFilter?400:503).json({error:badFilter?'Confira os filtros da fila.':'A fila está temporariamente indisponível.'});}
});

requestQueries.get('/requests/my-pending', requireUser, async (req: AuthenticatedRequest, res) => {
  const pageSize = 6;
  const page = Number(req.query.page ?? 0);
  if (!Number.isSafeInteger(page) || page < 0 || page > Math.floor(Number.MAX_SAFE_INTEGER / pageSize)) {
    res.status(400).json({ error: 'Página inválida.' });
    return;
  }

  const categories = {
    all: 'TRUE',
    overdue: 'deadline < NOW()',
    due: "deadline BETWEEN NOW() AND NOW() + INTERVAL '36 hours'",
    awaiting: "data->>'status'='client_approval' AND data->>'current_version' ~ '^[1-9][0-9]*$'",
    review: "data->>'status' IN ('review','client_approval')",
    adjustments: "(data->>'adjustments_requested')::boolean",
    unassigned: "data->>'status' IN ('backlog','in_progress') AND NULLIF(data->>'assignee_id','') IS NULL",
    mine: "((data->>'status' IN ('backlog','in_progress') AND data->>'assignee_id'=($2::uuid)::text) OR (data->>'status' IN ('review','client_approval') AND data->>'approver_id'=($2::uuid)::text))",
  };
  const category = req.query.category ?? 'all';
  if (typeof category !== 'string' || !Object.hasOwn(categories, category)) {
    res.status(400).json({ error: 'Categoria inválida.' }); return;
  }
  try {
    const { rows } = await getPool().query(`
      WITH pending AS (
        SELECT ${SUMMARY} AS data, ${deadlineSql} AS deadline, created_at, id
        FROM creative_requests
        WHERE ${ACCESS_SQL} AND data->>'archived_at' IS NULL AND data->>'status' <> 'approved'
          AND ($1::boolean OR $3='requester'
            OR ($3='designer' AND data->>'status' IN ('backlog','in_progress') AND data->>'assignee_id'=($2::uuid)::text)
            OR ($3='art_director' AND data->>'status' IN ('review','client_approval') AND data->>'approver_id'=($2::uuid)::text))
      )
      SELECT data, count(*) OVER()::int AS total FROM pending
      WHERE ${categories[category as keyof typeof categories]}
      ORDER BY deadline ASC NULLS LAST,
        CASE data->>'priority' WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,
        created_at ASC, id ASC
      LIMIT $4 OFFSET $5`, [...scope(req), pageSize + 1, page * pageSize]);
    res.json({ requests: rows.slice(0, pageSize).map(row => row.data), hasMore: rows.length > pageSize, total: rows[0]?.total ?? 0 });
  } catch {
    res.status(503).json({ error: 'Não foi possível carregar suas pendências.' });
  }
});

requestQueries.get('/requests/metrics',requireUser,async(req:AuthenticatedRequest,res)=>{
  try {
    const {params,where}=filter(req);
    const [rows,departments]=await Promise.all([
      getPool().query(`SELECT (${SUMMARY}) || jsonb_build_object(
        'versions', jsonb_build_array(jsonb_build_object(
          'created_at', data->'versions'->-1->>'created_at',
          'version_number', data->'versions'->-1->'version_number')),
        'approvals', jsonb_build_array(jsonb_build_object(
          'created_at', data->'approvals'->-1->>'created_at',
          'version_number', data->'approvals'->-1->'version_number',
          'decision', data->'approvals'->-1->>'decision'))
      ) AS data FROM creative_requests WHERE ${where}`,params),
      getPool().query('SELECT id,name,color FROM app_departments'),
    ]);
    res.json(calculateProductivityMetrics(rows.rows.map(r=>r.data),departments.rows));
  }catch{res.status(503).json({error:'Indicadores temporariamente indisponíveis.'});}
});
requestQueries.get('/requests/export',requireUser,async(req:AuthenticatedRequest,res)=>{
  try{
    const {params,where}=filter(req);
    const rows=(await getPool().query(`SELECT data, (SELECT name FROM app_departments WHERE id=data->>'department_id') AS department FROM creative_requests WHERE ${where} ORDER BY created_at DESC,id DESC`,params)).rows;
    const csv=toCsv([['Código','Título','Departamento','Solicitante','Responsável','Prioridade','Status','Horas estimadas','Versões','Prazo','Conclusão'],...rows.map(({data,department})=>[data.code,data.title,department,data.requester_name,data.assignee_name,data.priority,data.status,data.estimated_hours,data.current_version,data.deadline,data.completed_at])]);
    res.setHeader('Content-Disposition','attachment; filename="demandas.csv"');res.type('text/csv').send(csv);
  }catch{res.status(503).json({error:'Não foi possível exportar as demandas.'});}
});

requestQueries.get('/requests/portal-summary', requireUser, async (req: AuthenticatedRequest, res) => {
  if (req.user!.role !== 'requester') { res.sendStatus(403); return; }
  try {
    const { params, where } = filter(req);
    const now = new Date();
    const nextWeek = new Date(now.getTime() + 7 * 86_400_000);
    params.push(now.toISOString(), nextWeek.toISOString());
    const { rows: [summary] } = await getPool().query(`
      WITH filtered AS (
        SELECT data->>'status' AS status, data->>'format' AS format, created_at,
          EXISTS(SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(data->'versions')='array' THEN data->'versions' ELSE '[]'::jsonb END) v
            WHERE v->'version_number'=data->'current_version' AND v ? 'file_id') AS has_material,
          data->>'deadline' AS deadline_text
        FROM creative_requests WHERE requester_id=$2 AND ${where}
      ), own AS (
        SELECT filtered.*,
          ${parsedDeadline('deadline_text')} AS deadline
        FROM filtered
      ), by_status AS (
        SELECT status,count(*)::int AS count FROM own WHERE status IS NOT NULL GROUP BY status
      ), by_month AS (
        SELECT to_char(created_at AT TIME ZONE 'America/Sao_Paulo','YYYY-MM') AS month,count(*)::int AS count
        FROM own GROUP BY 1 ORDER BY 1
      ), by_format AS (
        SELECT format,count(*)::int AS count FROM own WHERE format IS NOT NULL GROUP BY format ORDER BY count DESC,format
      )
      SELECT count(*)::int AS total,
        count(*) FILTER (WHERE status='client_approval' AND has_material)::int AS "pendingApprovals",
        count(*) FILTER (WHERE status<>'approved' AND deadline<$${params.length - 1}::timestamptz)::int AS overdue,
        count(*) FILTER (WHERE status<>'approved' AND deadline BETWEEN $${params.length - 1}::timestamptz AND $${params.length}::timestamptz)::int AS upcoming,
        coalesce((SELECT jsonb_object_agg(status,count) FROM by_status),'{}') AS counts,
        coalesce((SELECT jsonb_agg(by_month ORDER BY month) FROM by_month),'[]') AS months,
        coalesce((SELECT jsonb_agg(by_format ORDER BY count DESC,format) FROM by_format),'[]') AS categories
      FROM own`, params);
    res.json(summary);
  } catch (error) {
    res.status(error instanceof RangeError ? 400 : 503).json({ error: 'Não foi possível carregar seus indicadores.' });
  }
});

requestQueries.get('/requests/portal-approvals', requireUser, async (req: AuthenticatedRequest, res) => {
  if (req.user!.role !== 'requester') { res.sendStatus(403); return; }
  const mode = req.query.mode ?? 'pending';
  const page = Number(req.query.page ?? 0);
  if (!['pending', 'approved', 'changes_requested', 'history'].includes(String(mode)) || !Number.isInteger(page) || page < 0 || page > 10000) {
    res.status(400).json({ error: 'Filtro de aprovações inválido.' }); return;
  }
  try {
    const { rows } = await getPool().query(`
      WITH own AS (
        SELECT id,code,data,
          CASE WHEN jsonb_typeof(data->'versions')='array' THEN data->'versions' ELSE '[]'::jsonb END AS versions,
          CASE WHEN jsonb_typeof(data->'approvals')='array' THEN data->'approvals' ELSE '[]'::jsonb END AS approvals
        FROM creative_requests WHERE requester_id=$1
      ),
      reviews AS (
        SELECT id AS request_id, code, data->>'title' AS title, v->'version_number' AS version,
           v->>'created_at' AS date, 'pending' AS decision, v->>'changelog' AS feedback,
           v->>'file_name' AS file_name, v->>'id' AS entry
        FROM own CROSS JOIN LATERAL jsonb_array_elements(versions) v
        WHERE data->>'status'='client_approval' AND data->>'archived_at' IS NULL
          AND v->'version_number'=data->'current_version' AND v ? 'file_id'
        UNION ALL
        SELECT own.id, code, data->>'title', a->'version_number', a->>'created_at', a->>'decision',
           a->>'feedback', (SELECT v->>'file_name' FROM jsonb_array_elements(versions) v
             WHERE v->'version_number'=a->'version_number' LIMIT 1), a->>'id'
        FROM own CROSS JOIN LATERAL jsonb_array_elements(approvals) a
      )
      SELECT request_id,code,title,version,date,decision,feedback,file_name FROM reviews
      WHERE (decision=$2 OR ($2='approved' AND decision='approved_with_notes') OR ($2='history' AND decision<>'pending'))
      ORDER BY date DESC NULLS LAST, entry DESC LIMIT 21 OFFSET $3`, [req.user!.id, mode, page * 20]);
    res.json({ items: rows.slice(0, 20), hasMore: rows.length > 20 });
  } catch {
    res.status(503).json({ error: 'Não foi possível carregar as aprovações.' });
  }
});

// One reminder per recipient, deadline and stage. Only the currently relevant stage is visible.
function reminderStage(deadline: string) {
  return `CASE WHEN ${deadline} < NOW() THEN 'overdue'
    WHEN ${deadline} <= NOW() + INTERVAL '12 hours' THEN 'critical'
    WHEN ${deadline} <= NOW() + INTERVAL '36 hours' THEN 'due' END`;
}

const syncReminders = `
  WITH scoped AS (
    SELECT id, code, data->>'title' AS title, data->>'deadline' AS stamp, ${deadlineSql} AS deadline
    FROM creative_requests
    WHERE ${ACCESS_SQL} AND data->>'status' <> 'approved' AND data->>'archived_at' IS NULL
  ), reminders AS (
    SELECT *, ${reminderStage('deadline')} AS stage FROM scoped
  )
  INSERT INTO app_notifications(user_id,request_id,source_key,type,title,message)
  SELECT $2::uuid, id, 'deadline:' || id::text || ':' || stamp || ':' || stage, 'sla_risk',
    CASE stage WHEN 'overdue' THEN 'Prazo vencido' WHEN 'critical' THEN 'Prazo em até 12 horas' ELSE 'Prazo em até 36 horas' END,
    code || ' · ' || COALESCE(title,'Demanda') || ' · ' ||
      to_char(deadline AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') || ' (Brasília)'
  FROM reminders WHERE stage IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM app_notifications prior WHERE prior.user_id=$2::uuid
        AND prior.source_key='deadline:' || reminders.id::text || ':' || reminders.stamp || ':' || reminders.stage
    )
  ON CONFLICT (user_id,source_key) DO NOTHING`;

requestQueries.get('/requests/notifications', requireUser, async (req: AuthenticatedRequest, res) => {
  const page = Number(req.query.page ?? 0);
  if (!Number.isInteger(page) || page < 0 || page > 10000) { res.sendStatus(400); return; }
  try {
    const pool = getPool();
    const visible = `FROM app_notifications n
       LEFT JOIN creative_requests r ON r.id=n.request_id
       LEFT JOIN app_portal_content p ON p.id=n.portal_content_id
       WHERE n.user_id=$2 AND ((r.id IS NOT NULL AND ${ACCESS_SQL}) OR p.state='published')
         AND (n.type <> 'sla_risk' OR (
           r.data->>'status' <> 'approved' AND r.data->>'archived_at' IS NULL
           AND n.source_key = 'deadline:' || r.id::text || ':' || (r.data->>'deadline') || ':' ||
             (${reminderStage('(' + deadlineSql + ')')})
         ))`;
    const params = scope(req);
    if (page === 0) await pool.query(syncReminders, params);
    const list = pool.query(
      `SELECT n.id::text AS id,n.created_at::text AS created_at,
              n.request_id::text AS request_id,r.code AS request_code,
              n.portal_content_id::text,
              n.message,n.type,n.title,(n.read_at IS NOT NULL) AS read
       ${visible}
       ORDER BY n.created_at DESC,n.id DESC
       LIMIT 101 OFFSET $4`,
      [...params, page * 100],
    );
    const total = req.query.page === undefined ? null : pool.query(
      `SELECT count(*)::int AS count ${visible} AND n.read_at IS NULL`,
      params,
    );
    const [{ rows }, unread] = await Promise.all([list, total]);
    const notifications = rows.slice(0, 100);
    res.json(unread ? { notifications, hasMore: rows.length > 100, unreadCount: unread.rows[0].count } : { notifications });
  } catch {
    res.status(503).json({ error: 'Não foi possível carregar os avisos.' });
  }
});
requestQueries.post('/requests/notifications/read-all', requireUser, async (req: AuthenticatedRequest, res) => {
  try {
    await getPool().query(
      'UPDATE app_notifications SET read_at=NOW() WHERE user_id=$1 AND read_at IS NULL',
      [req.user!.id],
    );
    res.status(204).end();
  } catch {
    res.status(503).json({ error: 'Não foi possível atualizar as notificações.' });
  }
});
requestQueries.post('/requests/notifications/:id/read', requireUser, async (req: AuthenticatedRequest, res) => {
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(req.params.id)) {
    res.status(400).json({ error: 'Notificação inválida.' });
    return;
  }
  try {
    const result = await getPool().query(
      'UPDATE app_notifications SET read_at=NOW() WHERE id=$1 AND user_id=$2',
      [req.params.id, req.user!.id],
    );
    if (!result.rowCount) { res.sendStatus(404); return; }
    res.status(204).end();
  } catch {
    res.status(503).json({ error: 'Não foi possível atualizar a notificação.' });
  }
});
requestQueries.get('/requests/:id',requireUser,async(req:AuthenticatedRequest,res)=>{
  if(!/^[a-f0-9-]{36}$/i.test(req.params.id)){res.status(400).json({error:'Demanda inválida.'});return;}
  try{
    const row=(await getPool().query(`SELECT data FROM creative_requests WHERE ${ACCESS_SQL} AND id=$4`,[...scope(req),req.params.id])).rows[0];
    if(!row){res.status(404).json({error:'Demanda não encontrada.'});return;}
    const history = await getRequestHistory(req.params.id);
    res.json({request:{...row.data,history}});
  }catch{res.status(503).json({error:'Não foi possível abrir a demanda.'});}
});
