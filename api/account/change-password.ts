import { getAuth } from '../../server/auth.js';
import {
  getSafeClientIp,
  jsonResponse,
  logAuditEvent,
  readJsonBody,
  requireStaffSession,
  verifySameOriginMutation,
} from '../../server/security.js';

async function handlePost(request: Request): Promise<Response> {
  const originError = verifySameOriginMutation(request);
  if (originError) return originError;

  const sessionCheck = await requireStaffSession(request);
  if ('errorResponse' in sessionCheck) return sessionCheck.errorResponse;

  const body = await readJsonBody<{ currentPassword?: string; newPassword?: string }>(
    request
  );
  if (!body) {
    return jsonResponse({ error: 'Invalid JSON request body' }, 400);
  }

  const currentPassword = body.currentPassword || '';
  const newPassword = body.newPassword || '';

  if (!currentPassword) {
    return jsonResponse({ error: 'Please enter your current password.' }, 400);
  }
  if (newPassword.length < 8 || newPassword.length > 128) {
    return jsonResponse(
      { error: 'New password must be between 8 and 128 characters.' },
      400
    );
  }
  if (currentPassword === newPassword) {
    return jsonResponse(
      { error: 'New password must be different from your current password.' },
      400
    );
  }

  try {
    const auth = getAuth();
    await auth.api.changePassword({
      body: {
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      },
      headers: request.headers,
    });

    await logAuditEvent({
      actorId: sessionCheck.user.id,
      actorEmail: sessionCheck.user.email,
      actorRole: sessionCheck.user.role,
      action: 'password_changed',
      details: { selfService: true },
      ipAddress: getSafeClientIp(request),
    });

    return jsonResponse({ ok: true, message: 'Password updated successfully.' });
  } catch (err: unknown) {
    const message =
      err instanceof Error && err.message
        ? err.message
        : 'Current password is incorrect or could not be updated.';
    return jsonResponse({ error: message }, 400);
  }
}

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method === 'POST') return handlePost(request);
    return jsonResponse({ error: 'Method not allowed' }, 405, {
      extraHeaders: { Allow: 'POST' },
    });
  },
};
