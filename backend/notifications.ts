import type { DatabaseClient } from './database.js';

export type RequestNotificationType = 'new_request' | 'approval' | 'comment' | 'assignment' | 'status';

export async function notifyRequestParticipants(
  client: Pick<DatabaseClient, 'query'>,
  input: {
    requestId: string;
    requesterId: string;
    assigneeId?: string | null;
    approverId?: string | null;
    actorId: string;
    sourceKey: string;
    type: RequestNotificationType;
    title: string;
    message: string;
  },
): Promise<void> {
  await client.query(
    `INSERT INTO app_notifications(user_id,request_id,source_key,type,title,message)
     SELECT DISTINCT u.id,$1,$2,$3,$4,$5
     FROM app_users u
     WHERE u.active AND u.id<>$6
       AND (u.id=$7 OR u.id=$8 OR u.id=$9 OR u.role='admin')
     ON CONFLICT(user_id,source_key) DO NOTHING`,
    [
      input.requestId,
      input.sourceKey,
      input.type,
      input.title,
      input.message,
      input.actorId,
      input.requesterId,
      input.assigneeId ?? null,
      input.approverId ?? null,
    ],
  );
}

export async function notifyAdminsOfNewRequest(
  client: Pick<DatabaseClient, 'query'>,
  requestId: string,
  title: string,
  requesterId: string,
): Promise<void> {
  await client.query(
    `INSERT INTO app_notifications(user_id,request_id,source_key,type,title,message)
     SELECT id,$1,$2,'new_request','Nova solicitação recebida',$3
     FROM app_users
     WHERE active AND role='admin' AND id<>$4
     ON CONFLICT(user_id,source_key) DO NOTHING`,
    [requestId, `request:${requestId}:created`, title, requesterId],
  );
}
