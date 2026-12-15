import { ensureAppSchema, getPool } from './db.js';

export type AiRoutingMode = 'auto_by_file' | 'manual';

export interface FreeModelOption {
  id: string;
  name: string;
  contextLength: number;
  supportsVision: boolean;
  supportsJson: boolean;
  recommendedFor?: string;
}

export interface StoredAiSettings {
  apiKey: string;
  maskedKey: string;
  configured: boolean;
  source: 'settings' | 'env' | 'none';
  routingMode: AiRoutingMode;
  selectedModel: string;
  freeModelsOnly: boolean;
  autoExtractEnabled: boolean;
  updatedBy: string | null;
  updatedAt: string | null;
}

export const DEFAULT_FREE_MODEL = 'google/gemma-4-31b-it:free';

export const MODELS_WITHOUT_RESPONSE_FORMAT = new Set([
  'nvidia/nemotron-3-ultra-550b-a55b:free',
  'nvidia/nemotron-3.5-lightning:free',
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
  'scaledown/toolcall:free',
]);

export const TEXT_ONLY_FREE_MODELS = new Set([
  'nvidia/nemotron-3-ultra-550b-a55b:free',
  'nvidia/nemotron-3.5-lightning:free',
  'recursive/flint-v1.1:free',
  '~recursive/flint-latest:free',
  'liquid/lfm-3-1.7b:free',
]);

export const CURATED_FREE_MODELS: FreeModelOption[] = [
  {
    id: 'google/gemma-4-31b-it:free',
    name: 'Google Gemma 4 31B Instruct (Dense Multimodal · Best Overall Text/PDF/WhatsApp)',
    contextLength: 262144,
    supportsVision: true,
    supportsJson: true,
    recommendedFor: 'PDFs, Word, WhatsApp & Email RFQs',
  },
  {
    id: 'nvidia/nemotron-3.5-super-vl:free',
    name: 'NVIDIA Nemotron 3.5 Super VL (120B MoE Vision · 1M Context · Best for Tables & Diagrams)',
    contextLength: 1000000,
    supportsVision: true,
    supportsJson: true,
    recommendedFor: 'Images, Diagram PDFs & Large Excel BOQs',
  },
  {
    id: 'nvidia/nemotron-3-ultra-550b-a55b:free',
    name: 'NVIDIA Nemotron 3 Ultra (550B Frontier Reasoning · 1M Context)',
    contextLength: 1000000,
    supportsVision: false,
    supportsJson: false,
    recommendedFor: 'Deep multi-sheet technical reasoning',
  },
  {
    id: 'google/gemma-4-26b-a4b-it:free',
    name: 'Google Gemma 4 26B A4B (Fast Multimodal MoE)',
    contextLength: 262144,
    supportsVision: true,
    supportsJson: true,
    recommendedFor: 'Fast text & image fallback',
  },
  {
    id: 'nvidia/nemotron-3.5-lightning:free',
    name: 'NVIDIA Nemotron 3.5 Lightning (30B MoE Fast Text)',
    contextLength: 1000000,
    supportsVision: false,
    supportsJson: false,
  },
  {
    id: 'meta/muse-ember-1.1:free',
    name: 'Meta Muse Ember 1.1 (1M Context Multimodal)',
    contextLength: 1048576,
    supportsVision: true,
    supportsJson: true,
  },
  {
    id: 'recursive/flint-v1.1:free',
    name: 'Recursive Flint 1.1 (40B MoE Fast Text + JSON)',
    contextLength: 262144,
    supportsVision: false,
    supportsJson: true,
  },
  {
    id: 'openrouter/free',
    name: 'OpenRouter Random Free Router (Fallback Pool)',
    contextLength: 200000,
    supportsVision: true,
    supportsJson: true,
  },
];

export function isFreeOpenRouterModel(modelId: string): boolean {
  const trimmed = (modelId || '').trim();
  return trimmed === 'openrouter/free' || trimmed.endsWith(':free');
}

export function maskApiKey(key: string): string {
  const trimmed = (key || '').trim();
  if (!trimmed) return '';
  if (trimmed.length <= 10) return '••••••••';
  const prefix = trimmed.slice(0, Math.min(9, trimmed.length - 4));
  const suffix = trimmed.slice(-4);
  return `${prefix}••••••${suffix}`;
}

export interface FileModelRoutingPlan {
  primaryModel: string;
  primaryModels: string[];
  backupModels: string[];
  categoryLabel: string;
  rationale: string;
}

export type AiDocumentKind = 'rfq' | 'po' | 'inquiry' | 'quotation';

const DOC_KIND_LABELS: Record<AiDocumentKind, string> = {
  rfq: 'RFQ',
  po: 'Customer PO',
  inquiry: 'Customer Inquiry',
  quotation: 'Quotation',
};

export function chooseBestFreeModelsForDocument(params: {
  documentType?: AiDocumentKind;
  formatLabel: string;
  rawTextLength: number;
  hasImages: boolean;
  routingMode: AiRoutingMode;
  manualModel: string;
  freeModelsOnly: boolean;
}): FileModelRoutingPlan {
  const fmt = (params.formatLabel || '').toUpperCase();
  const docLabel = DOC_KIND_LABELS[params.documentType || 'rfq'];

  if (params.routingMode === 'manual' && params.manualModel) {
    let chosen = params.manualModel;
    if (params.freeModelsOnly && !isFreeOpenRouterModel(chosen)) {
      chosen = DEFAULT_FREE_MODEL;
    }
    if (params.hasImages && TEXT_ONLY_FREE_MODELS.has(chosen)) {
      return {
        primaryModel: 'nvidia/nemotron-3.5-super-vl:free',
        primaryModels: [
          'nvidia/nemotron-3.5-super-vl:free',
          'google/gemma-4-31b-it:free',
          'openrouter/free',
        ],
        backupModels: ['google/gemma-4-26b-a4b-it:free', 'meta/muse-ember-1.1:free'],
        categoryLabel: 'Vision / Image Upgrade',
        rationale: `Switched from text-only ${chosen} to Vision-capable Nemotron 3.5 Super VL because the ${docLabel} includes images/diagrams.`,
      };
    }
    const secondary =
      chosen === 'nvidia/nemotron-3.5-super-vl:free'
        ? 'google/gemma-4-31b-it:free'
        : 'nvidia/nemotron-3.5-super-vl:free';
    return {
      primaryModel: chosen,
      primaryModels: [chosen, secondary, 'openrouter/free'],
      backupModels: params.hasImages
        ? ['google/gemma-4-26b-a4b-it:free', 'openrouter/free']
        : ['nvidia/nemotron-3.5-lightning:free', 'recursive/flint-v1.1:free'],
      categoryLabel: 'Manual Selection',
      rationale: `Using manually configured free model (${chosen}) for ${docLabel} analysis with automatic free fallback.`,
    };
  }

  // Smart Auto-Routing by File Type (prioritizes live-reliable high-accuracy free models + native OpenRouter models[] failover)
  if (params.hasImages || fmt === 'IMAGE') {
    return {
      primaryModel: 'nvidia/nemotron-3.5-super-vl:free',
      primaryModels: [
        'nvidia/nemotron-3.5-super-vl:free',
        'google/gemma-4-31b-it:free',
        'google/gemma-4-26b-a4b-it:free',
      ],
      backupModels: ['meta/muse-ember-1.1:free', 'openrouter/free'],
      categoryLabel: fmt === 'PDF' ? `Diagram / Scanned PDF (Vision)` : `Image / Screenshot ${docLabel} (Vision)`,
      rationale: `Routed ${docLabel} to NVIDIA Nemotron 3.5 Super VL (120B Vision, 1M ctx) with Gemma 4 Vision fallback to read diagrams, tables, and screenshots.`,
    };
  }

  if (['XLSX', 'XLS', 'ODS', 'CSV', 'TSV'].includes(fmt)) {
    const isMassiveSheet = params.rawTextLength > 100_000;
    const primary = isMassiveSheet ? 'nvidia/nemotron-3.5-super-vl:free' : 'recursive/flint-v1.1:free';
    const second = isMassiveSheet ? 'nvidia/nemotron-3-ultra-550b-a55b:free' : 'google/gemma-4-31b-it:free';
    const third = isMassiveSheet ? 'google/gemma-4-31b-it:free' : 'nvidia/nemotron-3.5-super-vl:free';
    return {
      primaryModel: primary,
      primaryModels: [primary, second, third],
      backupModels: ['nvidia/nemotron-3-ultra-550b-a55b:free', 'nvidia/nemotron-3.5-lightning:free', 'openrouter/free'],
      categoryLabel: isMassiveSheet ? 'Large Multi-Sheet BOQ (1M Ctx)' : 'Structured Spreadsheet BOQ',
      rationale: isMassiveSheet
        ? `Routed oversized spreadsheet ${docLabel} to 1M-context Nemotron 3.5 Super VL & Ultra for multi-sheet BOQ extraction.`
        : `Routed structured spreadsheet ${docLabel} to fast JSON-first Recursive Flint 1.1 with Gemma 4 & Nemotron VL fallback.`,
    };
  }

  if (['PDF', 'DOCX', 'DOC', 'HTML', 'HTM', 'XML'].includes(fmt)) {
    return {
      primaryModel: 'google/gemma-4-31b-it:free',
      primaryModels: [
        'google/gemma-4-31b-it:free',
        'nvidia/nemotron-3.5-super-vl:free',
        'recursive/flint-v1.1:free',
      ],
      backupModels: ['nvidia/nemotron-3-ultra-550b-a55b:free', 'nvidia/nemotron-3.5-lightning:free'],
      categoryLabel: 'Digital Technical Document / Spec',
      rationale: `Routed text-selectable ${docLabel} to Google Gemma 4 31B Instruct (best PDF/Word accuracy) with Nemotron fallback.`,
    };
  }

  // WhatsApp, Email, Plain Text, JSON
  const shortMessage = params.rawTextLength > 0 && params.rawTextLength <= 16_000;
  const textPrimary = shortMessage ? 'google/gemma-4-26b-a4b-it:free' : 'google/gemma-4-31b-it:free';
  return {
    primaryModel: textPrimary,
    primaryModels: [
      textPrimary,
      'google/gemma-4-31b-it:free',
      'recursive/flint-v1.1:free',
    ].filter((m, idx, arr) => arr.indexOf(m) === idx),
    backupModels: ['nvidia/nemotron-3.5-lightning:free', 'nvidia/nemotron-3.5-super-vl:free'],
    categoryLabel: 'WhatsApp / Email / Structured Text',
    rationale: `Routed ${docLabel} text message to ${shortMessage ? 'fast Gemma 4 26B MoE' : 'Gemma 4 31B'} with Flint & Nemotron Lightning fallback.`,
  };
}

export function chooseBestFreeModelsForRfq(params: {
  formatLabel: string;
  rawTextLength: number;
  hasImages: boolean;
  routingMode: AiRoutingMode;
  manualModel: string;
  freeModelsOnly: boolean;
}): FileModelRoutingPlan {
  return chooseBestFreeModelsForDocument({ ...params, documentType: 'rfq' });
}

export async function loadAiSettings(): Promise<StoredAiSettings> {
  await ensureAppSchema();
  const res = await getPool().query<{
    openrouter_api_key: string;
    selected_model: string;
    routing_mode: string;
    free_models_only: boolean;
    auto_extract_enabled: boolean;
    updated_by: string | null;
    updated_at: string | null;
  }>(
    `SELECT openrouter_api_key, selected_model, routing_mode, free_models_only, auto_extract_enabled, updated_by, updated_at
     FROM erp_ai_settings
     WHERE id = 'default'
     LIMIT 1`
  );

  const row = res.rows[0];
  const dbKey = (row?.openrouter_api_key || '').trim();
  const envKey = (process.env.OPENROUTER_API_KEY || '').trim();
  const effectiveKey = dbKey || envKey;
  const source: StoredAiSettings['source'] = dbKey ? 'settings' : envKey ? 'env' : 'none';

  const freeModelsOnly = row?.free_models_only ?? true;
  const routingMode: AiRoutingMode =
    row?.routing_mode === 'manual' ? 'manual' : 'auto_by_file';
  const rawModel = (row?.selected_model || DEFAULT_FREE_MODEL).trim() || DEFAULT_FREE_MODEL;
  const selectedModel =
    freeModelsOnly && !isFreeOpenRouterModel(rawModel) ? DEFAULT_FREE_MODEL : rawModel;

  return {
    apiKey: effectiveKey,
    maskedKey: maskApiKey(effectiveKey),
    configured: Boolean(effectiveKey),
    source,
    routingMode,
    selectedModel,
    freeModelsOnly,
    autoExtractEnabled: row?.auto_extract_enabled ?? true,
    updatedBy: row?.updated_by ?? null,
    updatedAt: row?.updated_at ?? null,
  };
}

const PREFERRED_CATALOG_ORDER = [
  'google/gemma-4-31b-it:free',
  'nvidia/nemotron-3.5-super-vl:free',
  'nvidia/nemotron-3-ultra-550b-a55b:free',
  'google/gemma-4-26b-a4b-it:free',
  'nvidia/nemotron-3.5-lightning:free',
  'meta/muse-ember-1.1:free',
  'recursive/flint-v1.1:free',
  '~recursive/flint-latest:free',
  'liquid/lfm-3-1.7b:free',
  'openrouter/free',
];

export async function fetchOpenRouterFreeCatalog(): Promise<FreeModelOption[]> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch('https://openrouter.ai/api/v1/models', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));

    if (!res.ok) {
      return CURATED_FREE_MODELS;
    }

    const payload = (await res.json()) as {
      data?: Array<{
        id?: string;
        name?: string;
        context_length?: number;
        architecture?: { input_modalities?: string[]; output_modalities?: string[] };
        supported_parameters?: string[];
      }>;
    };

    const curatedMap = new Map(CURATED_FREE_MODELS.map((m) => [m.id, m]));

    const models = (payload.data || [])
      .filter((m) => {
        if (!m?.id) return false;
        if (m.id === 'scaledown/toolcall:free') return false;
        const isFreeId = m.id === 'openrouter/free' || m.id.endsWith(':free');
        if (!isFreeId) return false;
        const outputModalities = m.architecture?.output_modalities;
        if (Array.isArray(outputModalities) && !outputModalities.includes('text')) {
          return false;
        }
        return true;
      })
      .map((m): FreeModelOption => {
        const modalities = m.architecture?.input_modalities || ['text'];
        const params = m.supported_parameters || [];
        const curated = curatedMap.get(m.id!);
        return {
          id: m.id!,
          name: curated?.name || m.name || m.id!,
          contextLength: Number(m.context_length) || 128000,
          supportsVision: modalities.includes('image'),
          supportsJson:
            params.includes('structured_outputs') || params.includes('response_format'),
          recommendedFor: curated?.recommendedFor,
        };
      });

    if (models.length === 0) {
      return CURATED_FREE_MODELS;
    }

    models.sort((a, b) => {
      const aRank = PREFERRED_CATALOG_ORDER.indexOf(a.id);
      const bRank = PREFERRED_CATALOG_ORDER.indexOf(b.id);
      if (aRank !== -1 || bRank !== -1) {
        if (aRank === -1) return 1;
        if (bRank === -1) return -1;
        return aRank - bRank;
      }
      const aScore = (a.supportsVision ? 2 : 0) + (a.supportsJson ? 1 : 0);
      const bScore = (b.supportsVision ? 2 : 0) + (b.supportsJson ? 1 : 0);
      if (bScore !== aScore) return bScore - aScore;
      return b.contextLength - a.contextLength;
    });

    return models;
  } catch {
    return CURATED_FREE_MODELS;
  }
}
