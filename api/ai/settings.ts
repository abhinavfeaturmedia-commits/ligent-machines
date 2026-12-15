import { ensureAppSchema, getPool } from '../../server/db.js';
import {
  type AiRoutingMode,
  CURATED_FREE_MODELS,
  DEFAULT_FREE_MODEL,
  fetchOpenRouterFreeCatalog,
  isFreeOpenRouterModel,
  loadAiSettings,
} from '../../server/aiConfig.js';
import {
  getSafeClientIp,
  jsonResponse,
  logAuditEvent,
  readJsonBody,
  requireStaffSession,
  verifySameOriginMutation,
} from '../../server/security.js';

function sanitizeSettingsResponse(
  settings: Awaited<ReturnType<typeof loadAiSettings>>
) {
  return {
    configured: settings.configured,
    maskedKey: settings.maskedKey,
    source: settings.source,
    routingMode: settings.routingMode,
    selectedModel: settings.selectedModel,
    freeModelsOnly: settings.freeModelsOnly,
    autoExtractEnabled: settings.autoExtractEnabled,
    updatedBy: settings.updatedBy,
    updatedAt: settings.updatedAt,
  };
}

async function handleGet(request: Request): Promise<Response> {
  try {
    const sessionCheck = await requireStaffSession(request);
    if ('errorResponse' in sessionCheck) return sessionCheck.errorResponse;

    const settings = await loadAiSettings();
    const includeModels =
      new URL(request.url, 'http://localhost').searchParams.get('includeModels') === '1';
    const models = includeModels ? await fetchOpenRouterFreeCatalog() : CURATED_FREE_MODELS;

    return jsonResponse({
      settings: sanitizeSettingsResponse(settings),
      models,
    });
  } catch (err) {
    console.error('[AI Settings GET] Failed:', err);
    return jsonResponse({ error: 'Unable to load AI settings' }, 500);
  }
}

async function handlePut(request: Request): Promise<Response> {
  const originError = verifySameOriginMutation(request);
  if (originError) return originError;

  const sessionCheck = await requireStaffSession(request, {
    allowedRoles: ['Director', 'Admin'],
  });
  if ('errorResponse' in sessionCheck) return sessionCheck.errorResponse;

  const body = await readJsonBody<{
    openrouterApiKey?: string;
    clearApiKey?: boolean;
    routingMode?: AiRoutingMode;
    selectedModel?: string;
    freeModelsOnly?: boolean;
    autoExtractEnabled?: boolean;
  }>(request);
  if (!body) {
    return jsonResponse({ error: 'Invalid JSON request body' }, 400);
  }

  try {
    await ensureAppSchema();
    const existing = await loadAiSettings();

    const freeModelsOnly =
      typeof body.freeModelsOnly === 'boolean' ? body.freeModelsOnly : existing.freeModelsOnly;
    const autoExtractEnabled =
      typeof body.autoExtractEnabled === 'boolean'
        ? body.autoExtractEnabled
        : existing.autoExtractEnabled;
    const routingMode: AiRoutingMode =
      body.routingMode === 'manual'
        ? 'manual'
        : body.routingMode === 'auto_by_file'
          ? 'auto_by_file'
          : existing.routingMode;

    const requestedModel =
      typeof body.selectedModel === 'string' && body.selectedModel.trim()
        ? body.selectedModel.trim().slice(0, 140)
        : existing.selectedModel || DEFAULT_FREE_MODEL;

    if (freeModelsOnly && !isFreeOpenRouterModel(requestedModel)) {
      return jsonResponse(
        {
          error:
            'Only OpenRouter free models (openrouter/free or *:free) are allowed while Free Models Only is enabled.',
        },
        400
      );
    }

    let nextKeyToStore: string | undefined;
    if (body.clearApiKey) {
      nextKeyToStore = '';
    } else if (typeof body.openrouterApiKey === 'string' && body.openrouterApiKey.trim()) {
      const candidate = body.openrouterApiKey.trim();
      if (/[\r\n\s]/.test(candidate) || candidate.length < 10 || candidate.length > 300) {
        return jsonResponse(
          { error: 'Please enter a valid OpenRouter API key (no spaces or line breaks).' },
          400
        );
      }
      nextKeyToStore = candidate;
    }

    const dbRes = await getPool().query<{ openrouter_api_key: string }>(
      `SELECT openrouter_api_key FROM erp_ai_settings WHERE id = 'default' LIMIT 1`
    );
    const currentDbKey = dbRes.rows[0]?.openrouter_api_key ?? '';
    const finalDbKey = nextKeyToStore !== undefined ? nextKeyToStore : currentDbKey;

    await getPool().query(
      `INSERT INTO erp_ai_settings (id, openrouter_api_key, selected_model, routing_mode, free_models_only, auto_extract_enabled, updated_by, updated_at)
       VALUES ('default', $1, $2, $3, $4, $5, $6, NOW())
       ON CONFLICT (id)
       DO UPDATE SET
         openrouter_api_key = EXCLUDED.openrouter_api_key,
         selected_model = EXCLUDED.selected_model,
         routing_mode = EXCLUDED.routing_mode,
         free_models_only = EXCLUDED.free_models_only,
         auto_extract_enabled = EXCLUDED.auto_extract_enabled,
         updated_by = EXCLUDED.updated_by,
         updated_at = NOW()`,
      [finalDbKey, requestedModel, routingMode, freeModelsOnly, autoExtractEnabled, sessionCheck.user.email]
    );

    await logAuditEvent({
      actorId: sessionCheck.user.id,
      actorEmail: sessionCheck.user.email,
      actorRole: sessionCheck.user.role,
      action: 'AI_SETTINGS_UPDATED',
      details: {
        routingMode,
        selectedModel: requestedModel,
        freeModelsOnly,
        autoExtractEnabled,
        keyUpdated: nextKeyToStore !== undefined && nextKeyToStore.length > 0,
        keyCleared: Boolean(body.clearApiKey),
      },
      ipAddress: getSafeClientIp(request),
    });

    const refreshed = await loadAiSettings();
    return jsonResponse({
      ok: true,
      settings: sanitizeSettingsResponse(refreshed),
    });
  } catch (err) {
    console.error('[AI Settings PUT] Failed:', err);
    return jsonResponse({ error: 'Unable to save AI settings' }, 500);
  }
}

async function handlePost(request: Request): Promise<Response> {
  const originError = verifySameOriginMutation(request);
  if (originError) return originError;

  const sessionCheck = await requireStaffSession(request, {
    allowedRoles: ['Director', 'Admin'],
  });
  if ('errorResponse' in sessionCheck) return sessionCheck.errorResponse;

  const body = await readJsonBody<{
    action?: 'test' | 'models';
    openrouterApiKey?: string;
  }>(request);
  if (!body) {
    return jsonResponse({ error: 'Invalid JSON request body' }, 400);
  }

  if (body.action === 'models') {
    const models = await fetchOpenRouterFreeCatalog();
    return jsonResponse({ ok: true, models });
  }

  try {
    const settings = await loadAiSettings();
    const candidateKey =
      typeof body.openrouterApiKey === 'string' && body.openrouterApiKey.trim()
        ? body.openrouterApiKey.trim()
        : settings.apiKey;

    if (!candidateKey) {
      return jsonResponse({
        ok: false,
        valid: false,
        error: 'No OpenRouter API key entered or saved yet.',
      });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    const keyRes = await fetch('https://openrouter.ai/api/v1/key', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${candidateKey}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));

    if (!keyRes.ok) {
      const errText = await keyRes.text().catch(() => '');
      return jsonResponse({
        ok: false,
        valid: false,
        status: keyRes.status,
        error:
          keyRes.status === 401 || keyRes.status === 403
            ? 'OpenRouter rejected this API key (401 Unauthorized). Please verify the key.'
            : `OpenRouter key check failed (HTTP ${keyRes.status}): ${errText.slice(0, 160)}`,
      });
    }

    const keyData = (await keyRes.json()) as {
      data?: {
        label?: string;
        usage?: number;
        limit?: number | null;
        limit_remaining?: number | null;
        is_free_tier?: boolean;
        rate_limit?: { requests?: number; interval?: string };
      };
    };

    return jsonResponse({
      ok: true,
      valid: true,
      label: keyData.data?.label || 'OpenRouter API Key',
      isFreeTier: keyData.data?.is_free_tier ?? true,
      limit: keyData.data?.limit ?? null,
      limitRemaining: keyData.data?.limit_remaining ?? null,
      usage: keyData.data?.usage ?? 0,
      rateLimit: keyData.data?.rate_limit ?? null,
    });
  } catch (err: any) {
    console.error('[AI Settings Test] Failed:', err);
    return jsonResponse({
      ok: false,
      valid: false,
      error: err?.name === 'AbortError'
        ? 'Timed out while contacting OpenRouter.'
        : 'Network error while verifying OpenRouter key.',
    });
  }
}

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method === 'GET') return handleGet(request);
    if (request.method === 'PUT') return handlePut(request);
    if (request.method === 'POST') return handlePost(request);
    return jsonResponse({ error: 'Method not allowed' }, 405, {
      extraHeaders: { Allow: 'GET, PUT, POST' },
    });
  },
};
