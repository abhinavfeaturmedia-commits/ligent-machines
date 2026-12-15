// Workspace JSON backup sanitization & strict schema validation helpers

const SENSITIVE_EINVOICE_KEYS = ['clientSecret', 'authKey', 'password'] as const;

export function sanitizeWorkspaceBackupSnapshot(
  snapshot: Record<string, any>
): Record<string, any> {
  const cloned = JSON.parse(JSON.stringify(snapshot || {}));
  if (cloned.einvoiceConfig && typeof cloned.einvoiceConfig === 'object') {
    for (const secretKey of SENSITIVE_EINVOICE_KEYS) {
      delete cloned.einvoiceConfig[secretKey];
    }
  }
  return cloned;
}

const REQUIRED_ARRAY_KEYS = [
  'projects',
  'quotations',
  'customers',
  'leads',
  'invoices',
  'purchaseOrders',
] as const;

export function parseAndValidateBackupJson(rawJson: string): {
  valid: boolean;
  state?: Record<string, any>;
  error?: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err: any) {
    return { valid: false, error: err?.message || 'Malformed JSON backup text.' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { valid: false, error: 'Invalid backup format: Root must be a JSON object.' };
  }
  const root = parsed as Record<string, any>;
  const st = root.state;
  if (!st || typeof st !== 'object' || Array.isArray(st)) {
    return { valid: false, error: 'Invalid backup schema: Missing valid state container.' };
  }
  for (const key of REQUIRED_ARRAY_KEYS) {
    if (!Array.isArray(st[key])) {
      return { valid: false, error: `Invalid backup schema: Missing or malformed "${key}" collection.` };
    }
  }
  if (!st.systemSettings || typeof st.systemSettings !== 'object' || Array.isArray(st.systemSettings)) {
    return { valid: false, error: 'Invalid backup schema: Missing valid systemSettings object.' };
  }
  return { valid: true, state: st };
}
