import type { UserProfile } from '../types';

export interface SessionStatusResponse {
  authenticated: boolean;
  needsSetup: boolean;
  user: (UserProfile & { isActive?: boolean }) | null;
}

/** Safely parses a JSON HTTP response, returning an empty object if malformed. */
export async function parseJsonSafe<T>(res: Response): Promise<T & { error?: string }> {
  try {
    return (await res.json()) as T & { error?: string };
  } catch {
    return {} as T & { error?: string };
  }
}

/** Verifies the active staff session cookie without pulling Better Auth client code into public routes. */
export async function fetchSessionStatus(options?: {
  includeSetup?: boolean;
}): Promise<SessionStatusResponse> {
  const query = options?.includeSetup ? '?includeSetup=1' : '';
  const res = await fetch(`/api/session/me${query}`, {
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

/** Submits a public landing-page RFQ lead directly to the backend queue. */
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
