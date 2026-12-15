import { metric } from '@vercel/functions';
import { ensureAppSchema, getPool } from '../../server/db.js';
import {
  getSafeClientIp,
  jsonResponse,
  logAuditEvent,
  readJsonBody,
  verifySameOriginMutation,
} from '../../server/security.js';
import {
  createCleanWorkspaceSnapshot,
  type WorkspaceSnapshot,
} from '../../server/workspaceDefaults.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function inferVerticalFromServices(selectedServices: string[]): string {
  const joined = selectedServices.join(' ').toLowerCase();
  if (
    joined.includes('cnc') ||
    joined.includes('retrofit') ||
    joined.includes('boring') ||
    joined.includes('machin')
  ) {
    return joined.includes('retrofit') ||
      joined.includes('shifting') ||
      joined.includes('rigging')
      ? 'Machine Repair & Selling'
      : 'Machine Shop';
  }
  if (
    joined.includes('vessel') ||
    joined.includes('fabricat') ||
    joined.includes('ss316') ||
    joined.includes('boiler')
  ) {
    return 'Fabrication';
  }
  return 'Civil Construction';
}

async function handlePost(request: Request): Promise<Response> {
  const startedAt = performance.now();
  let outcome = 'success';
  let vertical = 'Civil Construction';

  try {
    const originError = verifySameOriginMutation(request);
    if (originError) {
      outcome = 'rejected';
      return originError;
    }

    const body = await readJsonBody<{
      companyName?: string;
      contactPerson?: string;
      email?: string;
      phone?: string;
      selectedServices?: unknown;
      notes?: string;
      companyWebsite?: string; // invisible anti-spam honeypot
    }>(request);
    if (!body) {
      outcome = 'invalid';
      return jsonResponse({ error: 'Invalid JSON request body' }, 400);
    }

    // Honeypot check: silently accept bots without writing to Postgres
    if (typeof body.companyWebsite === 'string' && body.companyWebsite.trim().length > 0) {
      outcome = 'spam_honeypot';
      return jsonResponse({ ok: true, rfqId: 'accepted' }, 200);
    }

    const companyName = (body.companyName || '').trim().slice(0, 160);
    const contactPerson = (body.contactPerson || 'Industrial Buyer').trim().slice(0, 120);
    const email = (body.email || '').trim().toLowerCase().slice(0, 180);
    const phone = (body.phone || '').trim().slice(0, 40);
    const notes = (body.notes || '').trim().slice(0, 2000);
    const selectedServices = Array.isArray(body.selectedServices)
      ? body.selectedServices
          .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
          .slice(0, 12)
      : [];

    if (companyName.length < 2) {
      outcome = 'invalid';
      return jsonResponse({ error: 'Please enter your company or plant name.' }, 400);
    }
    if (!EMAIL_RE.test(email)) {
      outcome = 'invalid';
      return jsonResponse({ error: 'Please enter a valid work email address.' }, 400);
    }

    vertical = inferVerticalFromServices(selectedServices);
    const now = Date.now();
    const rfqId = `rfq-${now}-${Math.random().toString(36).slice(2, 7)}`;
    const leadId = `lead-${now}-${Math.random().toString(36).slice(2, 6)}`;
    const notifId = `notif-${now}-${Math.random().toString(36).slice(2, 6)}`;
    const nextActionDate = new Date(now + 86_400_000).toISOString().split('T')[0];

    await ensureAppSchema();
    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const wsRes = await client.query<{ data: WorkspaceSnapshot; version: number }>(
        `SELECT data, version FROM erp_workspace_state WHERE id = 'main' FOR UPDATE`
      );

      let snapshot: WorkspaceSnapshot;
      let nextVersion = 1;
      if (!wsRes.rows[0]) {
        snapshot = createCleanWorkspaceSnapshot();
      } else {
        snapshot = {
          ...createCleanWorkspaceSnapshot(),
          ...wsRes.rows[0].data,
        };
        nextVersion = (wsRes.rows[0].version || 1) + 1;
      }

      const newLead = {
        id: leadId,
        companyName,
        contactPerson,
        email,
        phone: phone || 'Not provided',
        vertical,
        estimatedValue: 0,
        stage: 'New',
        owner: 'Sales Team (Website Intake)',
        assignedTo: ['Sales Lead'],
        nextActionDate,
        leadSource: 'Website RFQ Form',
        notes: `Selected RFQ Services: ${
          selectedServices.length > 0 ? selectedServices.join(', ') : 'General Inquiry'
        }. Project Scope Notes: ${notes || 'Standard Turnkey Inquiry'}`,
      };

      const newNotification = {
        id: notifId,
        type: 'milestone',
        title: `Web RFQ Received: ${companyName}`,
        message: `Website inquiry from ${email} for ${
          selectedServices.length || 1
        } service(s) under ${vertical}. Open Lead to review scope and prepare quotation.`,
        urgency: 'info',
        timestamp: new Date().toLocaleTimeString('en-IN', {
          hour: 'numeric',
          minute: '2-digit',
        }),
        createdAt: new Date().toISOString(),
        read: false,
        actionRoute: 'commercial',
        recipientRole: 'All',
        metadata: {
          subCategory: 'web_rfq',
          leadId,
          vertical,
          customerName: companyName,
        },
      };

      snapshot.leads = [newLead, ...(snapshot.leads || [])];
      snapshot.notifications = [newNotification, ...(snapshot.notifications || [])];

      await client.query(
        `INSERT INTO erp_workspace_state (id, data, version, updated_by, updated_at)
         VALUES ('main', $1::jsonb, $2, $3, NOW())
         ON CONFLICT (id)
         DO UPDATE SET data = EXCLUDED.data, version = EXCLUDED.version, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
        [JSON.stringify(snapshot), nextVersion, `public_rfq:${email}`]
      );

      await client.query(
        `INSERT INTO erp_public_rfqs (id, company_name, contact_person, email, phone, vertical, selected_services, notes, lead_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9)`,
        [
          rfqId,
          companyName,
          contactPerson,
          email,
          phone || null,
          vertical,
          JSON.stringify(selectedServices),
          notes || null,
          leadId,
        ]
      );

      await client.query('COMMIT');
    } catch (txErr) {
      await client.query('ROLLBACK').catch(() => {});
      throw txErr;
    } finally {
      client.release();
    }

    await logAuditEvent({
      actorEmail: email,
      actorRole: 'Public Visitor',
      action: 'public_rfq_submitted',
      details: { rfqId, leadId, companyName, vertical },
      ipAddress: getSafeClientIp(request),
    });

    return jsonResponse({ ok: true, rfqId, leadId, vertical }, 201);
  } catch (err) {
    outcome = 'error';
    console.error('[Public RFQ POST] Failed:', err);
    return jsonResponse(
      { error: 'Unable to submit your request right now. Please try again or call us directly.' },
      500
    );
  } finally {
    metric('rfq.submitted', 1, { outcome, vertical });
    metric('rfq.duration_ms', performance.now() - startedAt, { outcome });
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
