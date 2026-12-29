import type { EventEmitter } from 'node:events';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Pool, type QueryResult, type QueryResultRow } from 'pg';
import { Pool as NeonPool } from '@neondatabase/serverless';
import * as webpush from 'web-push';

export interface DatabaseClient {
  query<Row extends QueryResultRow = any>(sql: string, values?: unknown[]): Promise<QueryResult<Row>>;
  release(error?: Error | boolean): void;
}

interface DatabasePool extends Pick<DatabaseClient, 'query'>, Pick<Pool, 'end' | 'emit'> {
  connect(): Promise<DatabaseClient>;
}

let pool: DatabasePool | null = null;
let schemaReady: Promise<void> | null = null;

const portalMigration = '20261215000000_requester_portal';

export function databaseErrorCode(error: unknown): string {
  if (!error || typeof error !== 'object') return 'unknown';
  const value = error as { code?: unknown; name?: unknown };
  if (typeof value.code === 'string' && /^[A-Z0-9_]+$/i.test(value.code)) return value.code;
  if (typeof value.name === 'string' && /^[A-Za-z]+Error$/.test(value.name)) return value.name;
  return 'unknown';
}

function logConnectionError(error: Error): void {
  console.warn('Conexão PostgreSQL interrompida:', { code: databaseErrorCode(error) });
}

export function getPool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL não foi configurada.');
  }

  if (!pool) {
    const PoolDriver = process.env.DATABASE_TRANSPORT === 'neon-websocket' ? NeonPool : Pool;
    const selectedPool = new PoolDriver({
      connectionString,
      max: 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 5_000,
    });
    selectedPool.on('error', logConnectionError);
    // The pool handles idle clients itself. A checked-out client can also fail between queries.
    selectedPool.on('acquire', (client: EventEmitter) => client.on('error', logConnectionError));
    selectedPool.on('release', (_error: Error | null, client: EventEmitter) => client.removeListener('error', logConnectionError));
    pool = selectedPool;
  }

  return pool;
}

export function ensureDatabaseSchema(): Promise<void> {
  if (schemaReady) return schemaReady;
  schemaReady = (async () => {
    let client: DatabaseClient | undefined;
    try {
      client = await getPool().connect();
      await client.query('BEGIN');
      await client.query("SELECT pg_advisory_xact_lock(hashtext('bv_creative_hub_schema_v2'))");
      await client.query(`CREATE TABLE IF NOT EXISTS app_schema_migrations (
        name TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`);
      await client.query(`CREATE TABLE IF NOT EXISTS app_registration_verifications (
        email VARCHAR(254) PRIMARY KEY,
        token_hash CHAR(64) NOT NULL UNIQUE,
        expires_at TIMESTAMPTZ NOT NULL
      )`);
      const applied = await client.query("SELECT 1 FROM app_schema_migrations WHERE name = '20261124000000_invites_workflow'");
      const photos = await client.query("SELECT 1 FROM app_schema_migrations WHERE name = '20261127000000_add_profile_photos'");
      if (!photos.rowCount) {
        await client.query(`ALTER TABLE app_users
          ADD COLUMN IF NOT EXISTS avatar_image BYTEA,
          ADD COLUMN IF NOT EXISTS avatar_revision TEXT`);
        await client.query("INSERT INTO app_schema_migrations(name) VALUES ('20261127000000_add_profile_photos')");
      }
      await client.query(`CREATE TABLE IF NOT EXISTS app_push_config (
        id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
        public_key TEXT NOT NULL,
        private_key TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`);
      await client.query(`CREATE TABLE IF NOT EXISTS app_push_subscriptions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
        endpoint TEXT NOT NULL,
        p256dh TEXT NOT NULL,
        auth TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (user_id, endpoint)
      )`);
      await client.query(`CREATE TABLE IF NOT EXISTS app_notifications (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
        request_id UUID NOT NULL REFERENCES creative_requests(id) ON DELETE CASCADE,
        source_key TEXT NOT NULL,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        read_at TIMESTAMPTZ,
        UNIQUE (user_id, source_key)
      )`);
      await client.query('CREATE INDEX IF NOT EXISTS app_notifications_user_order ON app_notifications(user_id,created_at DESC,id DESC)');
      for (const name of [portalMigration, '20261229000000_push_owner_and_auth_windows']) {
        const existing = await client.query('SELECT 1 FROM app_schema_migrations WHERE name=$1', [name]);
        if (existing.rowCount) continue;
        const migration = await readFile(join(process.cwd(), 'database', 'migrations', name + '.sql'), 'utf8');
        const transaction = /^\s*BEGIN;([\s\S]+)COMMIT;\s*$/i.exec(migration);
        if (!transaction) throw new Error('O arquivo da migração do portal deve ter uma única transação.');
        await client.query("SET LOCAL lock_timeout = '5s'");
        await client.query(transaction[1]);
        await client.query('INSERT INTO app_schema_migrations(name) VALUES ($1)', [name]);
        await client.query('SET LOCAL lock_timeout TO DEFAULT');
      }
      await client.query(`CREATE TABLE IF NOT EXISTS app_request_files (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        request_id UUID NOT NULL REFERENCES creative_requests(id) ON DELETE CASCADE,
        file_name VARCHAR(255) NOT NULL,
        mime_type TEXT NOT NULL,
        size_bytes INTEGER NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 4194304),
        content BYTEA NOT NULL,
        uploaded_by UUID NOT NULL REFERENCES app_users(id),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`);
      await client.query('CREATE INDEX IF NOT EXISTS app_request_files_order ON app_request_files(request_id,created_at,id)');
      await client.query(`CREATE TABLE IF NOT EXISTS request_events (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        request_id UUID NOT NULL REFERENCES creative_requests(id) ON DELETE RESTRICT,
        actor_id UUID NOT NULL REFERENCES app_users(id),
        action TEXT NOT NULL,
        reason TEXT NOT NULL DEFAULT '',
        snapshot JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`);
      await client.query('CREATE INDEX IF NOT EXISTS request_events_timeline ON request_events(request_id,created_at,id)');
      await client.query('ALTER TABLE app_users ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT true');
      await client.query(`INSERT INTO app_notifications(user_id,request_id,source_key,type,title,message,created_at)
        SELECT u.id,r.id,'request:'||r.id||':created','new_request','Nova solicitação recebida',
               COALESCE(r.data->>'requester_name','Um solicitante')||' enviou: '||COALESCE(r.data->>'title','Nova demanda'),
               r.created_at
        FROM app_users u CROSS JOIN creative_requests r
        WHERE u.role='admin' AND u.active
        ON CONFLICT(user_id,source_key) DO NOTHING`);
      await client.query(`INSERT INTO app_notifications(user_id,request_id,source_key,type,title,message,created_at)
        SELECT r.requester_id,r.id,'event:'||e.id,'status',
               'Demanda em '||CASE e.snapshot->'after'->>'status'
                 WHEN 'backlog' THEN 'Triagem / Backlog'
                 WHEN 'in_progress' THEN 'Em Produção'
                 WHEN 'review' THEN 'Revisão Criativa / QA'
                 WHEN 'client_approval' THEN 'Aprovação do Solicitante'
                 WHEN 'approved' THEN 'Concluído e aprovado'
                 ELSE COALESCE(e.snapshot->'after'->>'status','etapa atual') END,
               COALESCE(r.data->>'title','Demanda atualizada'),e.created_at
        FROM request_events e JOIN creative_requests r ON r.id=e.request_id
        WHERE e.action='status'
        ON CONFLICT(user_id,source_key) DO NOTHING`);
      await client.query(`INSERT INTO app_notifications(user_id,request_id,source_key,type,title,message,created_at)
        SELECT r.requester_id,r.id,'approval:'||(approval->>'id'),'approval',
               CASE WHEN approval->>'decision'='changes_requested' THEN 'Ajustes solicitados' ELSE 'Demanda concluída' END,
               COALESCE(r.data->>'title','Demanda atualizada'),(approval->>'created_at')::timestamptz
        FROM creative_requests r
        CROSS JOIN LATERAL jsonb_array_elements(
          CASE WHEN jsonb_typeof(r.data->'approvals')='array' THEN r.data->'approvals' ELSE '[]'::jsonb END
        ) AS approvals(approval)
        WHERE approval->>'id' IS NOT NULL
          AND approval->>'created_at' ~ '^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}([.]\\d{3})?Z$'
          AND approval->>'decision' IN ('changes_requested','approved','approved_with_notes')
        ON CONFLICT(user_id,source_key) DO NOTHING`);
      const pushConfig = await client.query('SELECT public_key, private_key FROM app_push_config WHERE id = 1');
      if (!pushConfig.rowCount) {
        const keys = webpush.generateVAPIDKeys();
        await client.query(
          'INSERT INTO app_push_config(id,public_key,private_key) VALUES(1,$1,$2)',
          [keys.publicKey, keys.privateKey],
        );
      }
      if (applied.rowCount) {
        await client.query(`INSERT INTO app_departments (id,code,name,manager_name,icon,color,description)
          VALUES ('dept-grupo-bv','GBV','GRUPO BV','A definir','Building2','#172F62','Departamento solicitante do BV Creative Hub.')
          ON CONFLICT (id) DO UPDATE SET code=EXCLUDED.code,name=EXCLUDED.name,manager_name=EXCLUDED.manager_name,
          icon=EXCLUDED.icon,color=EXCLUDED.color,description=EXCLUDED.description`);
        await client.query('COMMIT');
        return;
      }
      await client.query('ALTER TABLE app_users DROP CONSTRAINT IF EXISTS app_users_role_check');
      await client.query("ALTER TABLE app_users ADD CONSTRAINT app_users_role_check CHECK (role IN ('requester','designer','art_director','admin'))");
      await client.query('ALTER TABLE app_users ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT true');
      await client.query(`CREATE TABLE IF NOT EXISTS app_invitations (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email VARCHAR(254) NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('requester','designer','art_director')),
        token_hash CHAR(64) NOT NULL UNIQUE,
        created_by UUID NOT NULL REFERENCES app_users(id),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        expires_at TIMESTAMPTZ NOT NULL,
        used_at TIMESTAMPTZ,
        revoked_at TIMESTAMPTZ
      )`);
      await client.query('CREATE UNIQUE INDEX IF NOT EXISTS app_invitation_pending_email ON app_invitations(email) WHERE used_at IS NULL AND revoked_at IS NULL');
      await client.query(`CREATE TABLE IF NOT EXISTS request_events (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        request_id UUID NOT NULL REFERENCES creative_requests(id) ON DELETE RESTRICT,
        actor_id UUID NOT NULL REFERENCES app_users(id),
        action TEXT NOT NULL,
        reason TEXT NOT NULL DEFAULT '',
        snapshot JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`);
      await client.query('CREATE INDEX IF NOT EXISTS request_events_timeline ON request_events(request_id,created_at,id)');
      await client.query('CREATE INDEX IF NOT EXISTS request_order_idx ON creative_requests(created_at DESC,id DESC)');
      await client.query('CREATE INDEX IF NOT EXISTS request_owner_order_idx ON creative_requests(requester_id,created_at DESC,id DESC)');
      await client.query("CREATE INDEX IF NOT EXISTS request_assignee_idx ON creative_requests((data->>'assignee_id'))");
      await client.query("CREATE INDEX IF NOT EXISTS request_approver_idx ON creative_requests((data->>'approver_id'))");
      await client.query("CREATE INDEX IF NOT EXISTS request_status_idx ON creative_requests((data->>'status'))");
      await client.query("INSERT INTO app_schema_migrations(name) VALUES ('20261124000000_invites_workflow') ON CONFLICT DO NOTHING");
      await client.query(`INSERT INTO app_departments (id,code,name,manager_name,icon,color,description)
        VALUES ('dept-grupo-bv','GBV','GRUPO BV','A definir','Building2','#172F62','Departamento solicitante do BV Creative Hub.')
        ON CONFLICT (id) DO UPDATE SET code=EXCLUDED.code,name=EXCLUDED.name,manager_name=EXCLUDED.manager_name,
        icon=EXCLUDED.icon,color=EXCLUDED.color,description=EXCLUDED.description`);
      await client.query('COMMIT');
    } catch (error) {
      await client?.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client?.release();
    }
  })().catch((error) => {
    schemaReady = null;
    throw error;
  });
  return schemaReady;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}
