import { AuditLog } from '../models/AuditLog';
import { AuthUser } from '../middleware/auth';

export async function recordAuditLog(params: {
  actor?: AuthUser;
  action: string;
  resourceType: string;
  resourceId?: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
}): Promise<void> {
  try {
    await AuditLog.create({
      actorId: params.actor?.id,
      actorEmail: params.actor?.email,
      actorRole: params.actor?.role,
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId,
      details: params.details,
      ipAddress: params.ipAddress,
    });
  } catch (err) {
    console.error('[AuditLog] Failed to record audit log:', err);
  }
}
