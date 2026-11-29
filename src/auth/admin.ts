import { ApiError } from '../api/error';
import { request } from '../api/client';
import type { AdminIdentity } from '../api/types';

/**
 * The administrator realm. The session is an HttpOnly cookie the API sets on
 * sign-in; this module never sees the token. Whether a session exists is
 * learned by asking `admin/me` — a script cannot read the cookie, so it does
 * not try.
 *
 * Since 0094 a password opens a PENDING session: it reaches nothing until a
 * code from the administrator's authenticator verifies it — or, with no
 * authenticator enrolled yet, until it is enrolled with the one-time token
 * issued on the server. No secret, code or token is kept by this module.
 */
export type AdminMfaState = 'required' | 'enrolment_required';

export async function adminSignIn(email: string, password: string): Promise<{ admin: AdminIdentity; mfa: AdminMfaState }> {
  const result = await request<{ admin: AdminIdentity; mfa?: AdminMfaState }>('platform/admin/sign-in', {
    method: 'POST',
    body: { email, password },
    admin: true,
  });
  // An older API said nothing: the session is then treated as needing a code, never as complete.
  return { admin: result.admin, mfa: result.mfa ?? 'required' };
}

/** A code from the authenticator, or one recovery code: completes the pending session. */
export async function adminVerify(input: { code: string } | { recoveryCode: string }): Promise<void> {
  await request('platform/admin/mfa/verify', { method: 'POST', body: input, admin: true });
}

/** The server's one-time token → the key to put into the authenticator (shown once, never stored here). */
export function adminEnrolStart(enrolmentToken: string): Promise<{ secret: string; otpauthUri: string }> {
  return request('platform/admin/mfa/enrolment/start', { method: 'POST', body: { enrolmentToken }, admin: true });
}

/** The authenticator's first code: the factor counts from now; the recovery codes come back once. */
export function adminEnrolConfirm(code: string): Promise<{ recoveryCodes: string[] }> {
  return request('platform/admin/mfa/enrolment/confirm', { method: 'POST', body: { code }, admin: true });
}

/** Step-up: the password and a fresh code, recorded on this session for ten minutes (owner, 2026-11-15; was five). */
export function adminStepUp(password: string, code: string): Promise<{ expiresAt: string }> {
  return request('platform/admin/step-up', { method: 'POST', body: { password, code }, admin: true });
}

/** The open step-up window's end on this session, or null (post-Build-4): what the console's countdown reads. */
export function adminStepUpWindow(): Promise<{ expiresAt: string | null }> {
  return request('platform/admin/step-up', { admin: true });
}

export function adminMe(): Promise<AdminIdentity> {
  return request<AdminIdentity>('platform/admin/me', { admin: true });
}

/** Change the signed-in administrator's own password; the server ends their other sessions (owner, 2026-11-29). */
export async function adminChangePassword(currentPassword: string, newPassword: string): Promise<void> {
  await request('platform/admin/password', { method: 'POST', body: { currentPassword, newPassword }, admin: true });
}

export async function adminSignOut(): Promise<void> {
  await request('platform/admin/sign-out', { method: 'POST', admin: true });
}

/** Told when the server refused for want of a step-up window — it ended there first — so the next decision asks again. */
export const stepUpEvents = { required: () => {} };

export function adminRequest<T>(path: string, options: { method?: 'GET' | 'POST' | 'PATCH'; body?: unknown } = {}): Promise<T> {
  return request<T>(path, { ...options, admin: true }).catch((e: unknown) => {
    if (e instanceof ApiError && e.code === 'step_up_required') stepUpEvents.required();
    throw e;
  });
}

/**
 * An invited administrator's setup (0115): the address, the one-time setup code passed on privately, and the
 * password they choose. The answer is a 30-minute enrolment token for this browser only, used at once to set up
 * their own authenticator; it is never stored here. Every refusal is one refusal.
 */
export function adminSetup(email: string, code: string, password: string): Promise<{ enrolmentToken: string; expiresAt: string }> {
  return request('platform/admin/setup', { method: 'POST', body: { email, code, password }, admin: true });
}
