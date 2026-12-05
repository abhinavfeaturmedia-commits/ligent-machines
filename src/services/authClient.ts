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
