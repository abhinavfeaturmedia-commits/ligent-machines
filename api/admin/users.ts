import { getAuth, VALID_DIVISIONS, VALID_ROLES } from '../../server/auth.js';
import { getPool } from '../../server/db.js';
import {
  buildAvatarInitials,
  getSafeClientIp,
  jsonResponse,
  logAuditEvent,
  normalizeDivision,
  normalizeRole,
  readJsonBody,
  requireStaffSession,
  verifySameOriginMutation,
} from '../../server/security.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateAllocatedPassword(password: string, label = 'Password'): string | null {
  if (password.length < 8 || password.length > 128) {
    return `${label} must be between 8 and 128 characters.`;
  }
  if (password.trim() !== password) {
    return `${label} cannot begin or end with spaces.`;
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return `${label} must include at least 1 letter and 1 number.`;
  }
  return null;
}

async function handleGet(request: Request): Promise<Response> {
  const sessionCheck = await requireStaffSession(request, {
    allowedRoles: ['Director', 'Admin'],
  });
  if ('errorResponse' in sessionCheck) return sessionCheck.errorResponse;

  const { rows } = await getPool().query<{
    id: string;
    name: string;
    email: string;
    role: string;
    assignedBusiness: string;
    designation: string;
    avatar: string;
    isActive: boolean;
    createdAt: string;
  }>(
    `SELECT id, name, email, role, "assignedBusiness", designation, avatar, "isActive", "createdAt"
     FROM "user"
     ORDER BY "createdAt" ASC`
  );

  return jsonResponse({
    users: rows.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: normalizeRole(u.role),
      assignedBusiness: normalizeDivision(u.assignedBusiness),
      designation: u.designation,
      avatar: u.avatar || buildAvatarInitials(u.name),
      isActive: u.isActive,
      createdAt: u.createdAt,
    })),
  });
}

async function handlePost(request: Request): Promise<Response> {
  const originError = verifySameOriginMutation(request);
  if (originError) return originError;

  const sessionCheck = await requireStaffSession(request, {
    allowedRoles: ['Director', 'Admin'],
  });
  if ('errorResponse' in sessionCheck) return sessionCheck.errorResponse;

  const body = await readJsonBody<{
    name?: string;
    email?: string;
    password?: string;
    role?: string;
    assignedBusiness?: string;
    designation?: string;
  }>(request);
  if (!body) {
    return jsonResponse({ error: 'Invalid JSON request body' }, 400);
  }

  const name = (body.name || '').trim();
  const email = (body.email || '').trim().toLowerCase();
  const password = body.password || '';
  const designation = (body.designation || '').trim() || 'Operations Staff';

  if (name.length < 2 || name.length > 100) {
    return jsonResponse({ error: 'Staff name must be at least 2 characters.' }, 400);
  }
  if (!EMAIL_RE.test(email) || email.length > 180) {
    return jsonResponse({ error: 'Please provide a valid corporate email address.' }, 400);
  }
  const pwdError = validateAllocatedPassword(password, 'Initial password');
  if (pwdError) {
    return jsonResponse({ error: pwdError }, 400);
  }
  if (!VALID_ROLES.includes(body.role as (typeof VALID_ROLES)[number])) {
    return jsonResponse({ error: 'Invalid staff role selected.' }, 400);
  }
  if (!VALID_DIVISIONS.includes(body.assignedBusiness as (typeof VALID_DIVISIONS)[number])) {
    return jsonResponse({ error: 'Invalid division selected.' }, 400);
  }

  const role = normalizeRole(body.role);
  const assignedBusiness = normalizeDivision(body.assignedBusiness);

  // Only Director/Admin can grant Director role
  if (role === 'Director' && sessionCheck.user.role !== 'Director') {
    return jsonResponse(
      { error: 'Only an existing Director can create another Director account.' },
      403
    );
  }

  try {
    const auth = getAuth();
    const ctx = await auth.$context;

    const existing = await ctx.internalAdapter.findUserByEmail(email);
    if (existing?.user) {
      return jsonResponse(
        { error: 'A staff account with this email already exists.' },
        409
      );
    }

    const passwordHash = await ctx.password.hash(password);
    const avatar = buildAvatarInitials(name);
    const created = await ctx.internalAdapter.createUser(
      {
        name,
        email,
        emailVerified: true,
        role,
        assignedBusiness,
        designation,
        avatar,
        isActive: true,
      },
      { method: 'admin' }
    );

    await ctx.internalAdapter.linkAccount({
      userId: created.id,
      accountId: created.id,
      providerId: 'credential',
      password: passwordHash,
    });

    await logAuditEvent({
      actorId: sessionCheck.user.id,
      actorEmail: sessionCheck.user.email,
      actorRole: sessionCheck.user.role,
      action: 'user_created',
      details: { targetUserId: created.id, targetEmail: email, role, assignedBusiness },
      ipAddress: getSafeClientIp(request),
    });

    return jsonResponse(
      {
        user: {
          id: created.id,
          name: created.name,
          email: created.email,
          role,
          assignedBusiness,
          designation,
          avatar,
          isActive: true,
        },
      },
      201
    );
  } catch (err) {
    console.error('[Admin Users POST] Failed:', err);
    return jsonResponse({ error: 'Unable to create staff account.' }, 500);
  }
}

async function handlePatch(request: Request): Promise<Response> {
  const originError = verifySameOriginMutation(request);
  if (originError) return originError;

  const sessionCheck = await requireStaffSession(request, {
    allowedRoles: ['Director', 'Admin'],
  });
  if ('errorResponse' in sessionCheck) return sessionCheck.errorResponse;

  const body = await readJsonBody<{
    userId?: string;
    name?: string;
    email?: string;
    role?: string;
    assignedBusiness?: string;
    designation?: string;
    isActive?: boolean;
    newPassword?: string;
  }>(request);
  if (!body) {
    return jsonResponse({ error: 'Invalid JSON request body' }, 400);
  }

  const userId = (body.userId || '').trim();
  if (!userId) {
    return jsonResponse({ error: 'userId is required.' }, 400);
  }

  const pool = getPool();
  const targetRes = await pool.query<{
    id: string;
    email: string;
    name: string;
    role: string;
    assignedBusiness: string;
    designation: string;
    isActive: boolean;
  }>(
    `SELECT id, email, name, role, "assignedBusiness", designation, "isActive"
     FROM "user" WHERE id = $1 LIMIT 1`,
    [userId]
  );

  const target = targetRes.rows[0];
  if (!target) {
    return jsonResponse({ error: 'Staff account not found.' }, 404);
  }

  if (target.role === 'Director' && sessionCheck.user.role !== 'Director') {
    return jsonResponse(
      { error: 'Only a Director can modify another Director account.' },
      403
    );
  }

  const nextRole =
    body.role !== undefined
      ? VALID_ROLES.includes(body.role as (typeof VALID_ROLES)[number])
        ? normalizeRole(body.role)
        : null
      : normalizeRole(target.role);
  if (!nextRole) {
    return jsonResponse({ error: 'Invalid role selected.' }, 400);
  }
  if (nextRole === 'Director' && sessionCheck.user.role !== 'Director') {
    return jsonResponse(
      { error: 'Only a Director can assign the Director role.' },
      403
    );
  }

  const nextDivision =
    body.assignedBusiness !== undefined
      ? VALID_DIVISIONS.includes(body.assignedBusiness as (typeof VALID_DIVISIONS)[number])
        ? normalizeDivision(body.assignedBusiness)
        : null
      : normalizeDivision(target.assignedBusiness);
  if (!nextDivision) {
    return jsonResponse({ error: 'Invalid division selected.' }, 400);
  }

  const nextIsActive =
    typeof body.isActive === 'boolean' ? body.isActive : target.isActive;
  const nextName =
    body.name !== undefined ? body.name.trim() : target.name;
  const nextDesignation =
    body.designation !== undefined ? body.designation.trim() : target.designation;
  const nextEmail =
    body.email !== undefined ? body.email.trim().toLowerCase() : target.email;

  if (nextName.length < 2 || nextName.length > 100) {
    return jsonResponse({ error: 'Staff name must be at least 2 characters.' }, 400);
  }
  if (!EMAIL_RE.test(nextEmail) || nextEmail.length > 180) {
    return jsonResponse({ error: 'Please provide a valid corporate email address.' }, 400);
  }

  if (nextEmail !== target.email) {
    const dupRes = await pool.query<{ id: string }>(
      `SELECT id FROM "user" WHERE LOWER(email) = $1 AND id <> $2 LIMIT 1`,
      [nextEmail, target.id]
    );
    if (dupRes.rows.length > 0) {
      return jsonResponse(
        { error: 'Another staff account already uses that login email.' },
        409
      );
    }
  }

  // Prevent locking out the last active Director/Admin
  if (target.id === sessionCheck.user.id && !nextIsActive) {
    return jsonResponse(
      { error: 'You cannot deactivate your own active account.' },
      400
    );
  }

  const wasPrivileged = target.role === 'Director' || target.role === 'Admin';
  const remainsPrivileged =
    nextIsActive && (nextRole === 'Director' || nextRole === 'Admin');
  if (wasPrivileged && !remainsPrivileged) {
    const privRes = await pool.query<{ cnt: number }>(
      `SELECT COUNT(*)::int AS cnt FROM "user"
       WHERE "isActive" = TRUE AND role IN ('Director', 'Admin') AND id <> $1`,
      [target.id]
    );
    if ((privRes.rows[0]?.cnt ?? 0) === 0) {
      return jsonResponse(
        { error: 'At least one active Director or Admin account must remain.' },
        400
      );
    }
  }

  const newPassword = body.newPassword || '';
  if (newPassword) {
    const pwdError = validateAllocatedPassword(newPassword, 'Reset password');
    if (pwdError) {
      return jsonResponse({ error: pwdError }, 400);
    }
  }

  try {
    const auth = getAuth();
    const ctx = await auth.$context;

    await ctx.internalAdapter.updateUser(target.id, {
      name: nextName,
      email: nextEmail,
      role: nextRole,
      assignedBusiness: nextDivision,
      designation: nextDesignation || 'Operations Staff',
      avatar: buildAvatarInitials(nextName),
      isActive: nextIsActive,
    });

    if (newPassword) {
      const passwordHash = await ctx.password.hash(newPassword);
      await ctx.internalAdapter.updatePassword(target.id, passwordHash);
    }

    // Revoke user sessions whenever login, access, or password changes
    if (
      !nextIsActive ||
      nextEmail !== target.email ||
      nextRole !== target.role ||
      nextDivision !== target.assignedBusiness ||
      Boolean(newPassword)
    ) {
      await ctx.internalAdapter.deleteUserSessions(target.id);
    }

    await logAuditEvent({
      actorId: sessionCheck.user.id,
      actorEmail: sessionCheck.user.email,
      actorRole: sessionCheck.user.role,
      action: newPassword ? 'user_password_reset' : 'user_updated',
      details: {
        targetUserId: target.id,
        targetEmail: nextEmail,
        role: nextRole,
        assignedBusiness: nextDivision,
        isActive: nextIsActive,
      },
      ipAddress: getSafeClientIp(request),
    });

    return jsonResponse({
      user: {
        id: target.id,
        name: nextName,
        email: nextEmail,
        role: nextRole,
        assignedBusiness: nextDivision,
        designation: nextDesignation || 'Operations Staff',
        avatar: buildAvatarInitials(nextName),
        isActive: nextIsActive,
      },
    });
  } catch (err) {
    console.error('[Admin Users PATCH] Failed:', err);
    return jsonResponse({ error: 'Unable to update staff account.' }, 500);
  }
}

async function handleDelete(request: Request): Promise<Response> {
  const originError = verifySameOriginMutation(request);
  if (originError) return originError;

  const sessionCheck = await requireStaffSession(request, {
    allowedRoles: ['Director', 'Admin'],
  });
  if ('errorResponse' in sessionCheck) return sessionCheck.errorResponse;

  const url = new URL(request.url, 'http://localhost');
  const body = await readJsonBody<{ userId?: string }>(request);
  const userId = (body?.userId || url.searchParams.get('userId') || '').trim();

  if (!userId) {
    return jsonResponse({ error: 'userId is required.' }, 400);
  }
  if (userId === sessionCheck.user.id) {
    return jsonResponse({ error: 'You cannot delete your own active account.' }, 400);
  }

  const pool = getPool();
  const targetRes = await pool.query<{
    id: string;
    email: string;
    name: string;
    role: string;
  }>(`SELECT id, email, name, role FROM "user" WHERE id = $1 LIMIT 1`, [userId]);

  const target = targetRes.rows[0];
  if (!target) {
    return jsonResponse({ error: 'Staff account not found.' }, 404);
  }
  if (target.role === 'Director' && sessionCheck.user.role !== 'Director') {
    return jsonResponse(
      { error: 'Only a Director can delete another Director account.' },
      403
    );
  }

  if (target.role === 'Director' || target.role === 'Admin') {
    const privRes = await pool.query<{ cnt: number }>(
      `SELECT COUNT(*)::int AS cnt FROM "user"
       WHERE "isActive" = TRUE AND role IN ('Director', 'Admin') AND id <> $1`,
      [target.id]
    );
    if ((privRes.rows[0]?.cnt ?? 0) === 0) {
      return jsonResponse(
        { error: 'At least one active Director or Admin account must remain.' },
        400
      );
    }
  }

  try {
    await pool.query(`DELETE FROM "user" WHERE id = $1`, [target.id]);

    await logAuditEvent({
      actorId: sessionCheck.user.id,
      actorEmail: sessionCheck.user.email,
      actorRole: sessionCheck.user.role,
      action: 'user_deleted',
      details: {
        deletedUserId: target.id,
        deletedEmail: target.email,
        deletedName: target.name,
        deletedRole: target.role,
      },
      ipAddress: getSafeClientIp(request),
    });

    return jsonResponse({ ok: true, deletedUserId: target.id });
  } catch (err) {
    console.error('[Admin Users DELETE] Failed:', err);
    return jsonResponse({ error: 'Unable to delete staff account.' }, 500);
  }
}

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method === 'GET') return handleGet(request);
    if (request.method === 'POST') return handlePost(request);
    if (request.method === 'PATCH') return handlePatch(request);
    if (request.method === 'DELETE') return handleDelete(request);
    return jsonResponse({ error: 'Method not allowed' }, 405, {
      extraHeaders: { Allow: 'GET, POST, PATCH, DELETE' },
    });
  },
};
