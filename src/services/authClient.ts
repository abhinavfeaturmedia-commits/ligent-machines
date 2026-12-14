import { createAuthClient } from 'better-auth/react';
import type { BusinessScope, UserProfile, UserRole } from '../types';

export const authClient = createAuthClient({
  basePath: '/api/auth',
});

export interface SessionStatusResponse {
  authenticated: boolean;
  needsSetup: boolean;
  user: (UserProfile & { isActive?: boolean }) | null;
}

export interface StaffAdminUser extends UserProfile {
  isActive: boolean;
  createdAt?: string;
}

export interface WorkspaceLoadResponse {
  version: number;
  updatedAt: string;
  updatedBy: string | null;
  state: Record<string, any>;
  directory: UserProfile[];
}

async function parseJsonSafe<T>(res: Response): Promise<T & { error?: string }> {
  try {
    return (await res.json()) as T & { error?: string };
  } catch {
    return {} as T & { error?: string };
  }
}

export async function fetchSessionStatus(): Promise<SessionStatusResponse> {
  const res = await fetch('/api/session/me', {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
  });
  const data = await parseJsonSafe<SessionStatusResponse>(res);
  if (!res.ok) {
    throw new Error(data.error || 'Unable to verify session status');
  }
  return data;
}

export async function completeInitialAdminSetup(input: {
  name: string;
  email: string;
  password: string;
  designation?: string;
}): Promise<void> {
  const res = await fetch('/api/bootstrap/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(input),
  });
  const data = await parseJsonSafe<{ ok?: boolean; error?: string }>(res);
  if (!res.ok) {
    throw new Error(data.error || 'Initial setup failed');
  }

  const signInRes = await authClient.signIn.email({
    email: input.email.trim().toLowerCase(),
    password: input.password,
    rememberMe: true,
  });
  if (signInRes.error) {
    throw new Error(signInRes.error.message || 'Account created, but automatic sign-in failed.');
  }
}

export async function signInWithCredentials(input: {
  email: string;
  password: string;
  rememberMe: boolean;
}): Promise<void> {
  const res = await authClient.signIn.email({
    email: input.email.trim().toLowerCase(),
    password: input.password,
    rememberMe: input.rememberMe,
  });
  if (res.error) {
    throw new Error(res.error.message || 'Invalid email address or password.');
  }
}

export async function signOutStaff(): Promise<void> {
  try {
    await authClient.signOut();
  } catch {
    // Always continue clearing local memory even if offline
  }
}

export async function changeOwnPassword(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  const res = await fetch('/api/account/change-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(input),
  });
  const data = await parseJsonSafe<{ ok?: boolean; error?: string }>(res);
  if (!res.ok) {
    throw new Error(data.error || 'Could not update password');
  }
}

export async function fetchAdminUsers(): Promise<StaffAdminUser[]> {
  const res = await fetch('/api/admin/users', {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
  });
  const data = await parseJsonSafe<{ users?: StaffAdminUser[]; error?: string }>(res);
  if (!res.ok) {
    throw new Error(data.error || 'Unable to fetch staff directory');
  }
  return data.users || [];
}

export async function createAdminUser(input: {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  assignedBusiness: BusinessScope;
  designation: string;
}): Promise<StaffAdminUser> {
  const res = await fetch('/api/admin/users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(input),
  });
  const data = await parseJsonSafe<{ user?: StaffAdminUser; error?: string }>(res);
  if (!res.ok || !data.user) {
    throw new Error(data.error || 'Unable to create staff account');
  }
  return data.user;
}

export async function updateAdminUser(input: {
  userId: string;
  name?: string;
  email?: string;
  role?: UserRole;
  assignedBusiness?: BusinessScope;
  designation?: string;
  isActive?: boolean;
  newPassword?: string;
}): Promise<StaffAdminUser> {
  const res = await fetch('/api/admin/users', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(input),
  });
  const data = await parseJsonSafe<{ user?: StaffAdminUser; error?: string }>(res);
  if (!res.ok || !data.user) {
    throw new Error(data.error || 'Unable to update staff account');
  }
  return data.user;
}

export async function deleteAdminUser(userId: string): Promise<void> {
  const res = await fetch('/api/admin/users', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ userId }),
  });
  const data = await parseJsonSafe<{ ok?: boolean; error?: string }>(res);
  if (!res.ok) {
    throw new Error(data.error || 'Unable to remove staff account');
  }
}

export async function submitPublicRfq(input: {
  companyName: string;
  contactPerson?: string;
  email: string;
  phone?: string;
  selectedServices: string[];
  notes?: string;
  companyWebsite?: string;
}): Promise<{ rfqId: string; leadId: string; vertical: string }> {
  const res = await fetch('/api/public/rfq', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(input),
  });
  const data = await parseJsonSafe<{
    rfqId?: string;
    leadId?: string;
    vertical?: string;
    error?: string;
  }>(res);
  if (!res.ok) {
    throw new Error(data.error || 'Unable to submit your request right now.');
  }
  return {
    rfqId: data.rfqId || '',
    leadId: data.leadId || '',
    vertical: data.vertical || 'Civil Construction',
  };
}

export async function fetchWorkspaceState(): Promise<WorkspaceLoadResponse> {
  const res = await fetch('/api/workspace/state', {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
  });
  const data = await parseJsonSafe<WorkspaceLoadResponse>(res);
  if (!res.ok) {
    throw new Error(data.error || 'Unable to load workspace data');
  }
  return data;
}

export async function saveWorkspaceState(
  state: Record<string, unknown>,
  options?: { keepalive?: boolean }
): Promise<{ version: number; updatedBy: string }> {
  const res = await fetch('/api/workspace/state', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    keepalive: options?.keepalive,
    body: JSON.stringify({ state }),
  });
  const data = await parseJsonSafe<{
    version?: number;
    updatedBy?: string;
    error?: string;
  }>(res);
  if (!res.ok) {
    throw new Error(data.error || 'Unable to save workspace changes');
  }
  return {
    version: data.version || 1,
    updatedBy: data.updatedBy || '',
  };
}

export interface AiModelOptionDto {
  id: string;
  name: string;
  contextLength: number;
  supportsVision: boolean;
  supportsJson: boolean;
  recommendedFor?: string;
}

export type AiRoutingModeDto = 'auto_by_file' | 'manual';

export interface AiSettingsStatusDto {
  configured: boolean;
  maskedKey: string;
  source: 'settings' | 'env' | 'none';
  routingMode: AiRoutingModeDto;
  selectedModel: string;
  freeModelsOnly: boolean;
  autoExtractEnabled: boolean;
  updatedBy: string | null;
  updatedAt: string | null;
}

export interface OpenRouterKeyTestResultDto {
  ok: boolean;
  valid: boolean;
  label?: string;
  isFreeTier?: boolean;
  limit?: number | null;
  limitRemaining?: number | null;
  usage?: number;
  rateLimit?: { requests?: number; interval?: string } | null;
  error?: string;
}

export type AiDocumentKindDto = 'rfq' | 'po' | 'inquiry' | 'quotation';

export interface AiDocumentExtractedPayloadDto {
  customerName: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  gstin: string;
  stateCode?: string;
  rfqNumber: string;
  rfqDate?: string;
  poNumber?: string;
  poDate?: string;
  deliveryDeadline?: string;
  deliveryWeeks?: number;
  validityDays?: number;
  deliveryBasis?: string;
  discountPercent?: number;
  estimatedValue?: number;
  priority?: 'Critical' | 'High' | 'Medium' | 'Standard';
  leadSource?: string;
  projectTitle: string;
  vertical: 'Civil Construction' | 'Machine Repair & Selling' | 'Fabrication' | 'Machine Shop';
  technicalScope: string;
  targetDeliveryDate: string;
  paymentTerms: string;
  termsAndConditions?: string;
  notes: string;
  rfqUnderstanding?: string;
  documentUnderstanding?: string;
  clarificationQuestions?: string[];
  lineItems: Array<{
    description: string;
    specifications?: string;
    hsnSac?: string;
    uom: string;
    qty: number;
    unitCost?: number;
    unitPrice: number;
    discountPercent?: number;
    taxRate: number;
  }>;
}

export type AiRfqExtractedPayloadDto = AiDocumentExtractedPayloadDto;

export interface AiDocumentExtractResponseDto {
  ok: boolean;
  documentType?: AiDocumentKindDto;
  modelUsed?: string;
  modelAttempted?: string;
  routingCategory?: string;
  routingRationale?: string;
  reason?: string;
  error?: string;
  extracted?: AiDocumentExtractedPayloadDto;
}

export type AiRfqExtractResponseDto = AiDocumentExtractResponseDto;

export interface AiQuotationContextHintDto {
  quotationNumber?: string;
  customerName?: string;
  paymentTerms?: string;
  deliveryWeeks?: number;
  totalAmount?: number;
  items?: Array<{
    description?: string;
    qty?: number;
    uom?: string;
    unitPrice?: number;
  }>;
}

export async function fetchAiSettings(includeModels = false): Promise<{
  settings: AiSettingsStatusDto;
  models: AiModelOptionDto[];
}> {
  const res = await fetch(
    `/api/ai/settings${includeModels ? '?includeModels=1' : ''}`,
    {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    }
  );
  const data = await parseJsonSafe<{
    settings?: AiSettingsStatusDto;
    models?: AiModelOptionDto[];
    error?: string;
  }>(res);
  if (!res.ok || !data.settings) {
    throw new Error(data.error || 'Unable to load OpenRouter AI settings');
  }
  return {
    settings: data.settings,
    models: data.models || [],
  };
}

export async function updateAiSettings(input: {
  openrouterApiKey?: string;
  clearApiKey?: boolean;
  routingMode?: AiRoutingModeDto;
  selectedModel?: string;
  freeModelsOnly?: boolean;
  autoExtractEnabled?: boolean;
}): Promise<AiSettingsStatusDto> {
  const res = await fetch('/api/ai/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(input),
  });
  const data = await parseJsonSafe<{
    ok?: boolean;
    settings?: AiSettingsStatusDto;
    error?: string;
  }>(res);
  if (!res.ok || !data.settings) {
    throw new Error(data.error || 'Unable to save OpenRouter AI settings');
  }
  return data.settings;
}

export async function testOpenRouterConnection(
  openrouterApiKey?: string
): Promise<OpenRouterKeyTestResultDto> {
  const res = await fetch('/api/ai/settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({
      action: 'test',
      ...(openrouterApiKey ? { openrouterApiKey } : {}),
    }),
  });
  const data = await parseJsonSafe<OpenRouterKeyTestResultDto>(res);
  if (!res.ok) {
    return {
      ok: false,
      valid: false,
      error: data.error || 'Unable to test OpenRouter connection',
    };
  }
  return data;
}

export async function refreshOpenRouterFreeModels(): Promise<AiModelOptionDto[]> {
  const res = await fetch('/api/ai/settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ action: 'models' }),
  });
  const data = await parseJsonSafe<{
    ok?: boolean;
    models?: AiModelOptionDto[];
    error?: string;
  }>(res);
  if (!res.ok) {
    throw new Error(data.error || 'Unable to fetch OpenRouter free models');
  }
  return data.models || [];
}

export async function extractDocumentWithOpenRouter(input: {
  documentType: AiDocumentKindDto;
  fileName: string;
  formatLabel: string;
  rawText: string;
  images?: string[];
  quotationContext?: AiQuotationContextHintDto;
}): Promise<AiDocumentExtractResponseDto> {
  const safeInput = {
    ...input,
    rawText: (input.rawText || '').slice(0, 55_000),
  };
  const res = await fetch('/api/ai/extract-document', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(safeInput),
  });
  const data = await parseJsonSafe<AiDocumentExtractResponseDto>(res);
  if (!res.ok) {
    const fallbackMsg =
      res.status === 413
        ? 'Document exceeds Vercel’s 4.5 MB API upload limit. Please try a smaller image or fewer scanned pages.'
        : res.status === 504
          ? 'AI extraction timed out while waiting for OpenRouter. Please retry or try another free model.'
          : `AI extraction request failed (HTTP ${res.status})`;
    return {
      ok: false,
      reason: res.status === 413 ? 'payload_too_large' : 'http_error',
      error: data.error || fallbackMsg,
    };
  }
  return data;
}

export async function extractRfqWithOpenRouter(input: {
  fileName: string;
  formatLabel: string;
  rawText: string;
  images?: string[];
}): Promise<AiRfqExtractResponseDto> {
  return extractDocumentWithOpenRouter({
    ...input,
    documentType: 'rfq',
  });
}
