/**
 * Server-side verified owner/developer allowlist for vital.dev.
 *
 * Security rule: NEVER grant admin privileges based on display name / account name,
 * because any user can type any display name. Only cryptographically verified email
 * addresses (e.g. Firebase Admin verified Google Sign-In where email_verified === true)
 * matching this allowlist receive owner/developer access.
 */

export const DEFAULT_OWNER_ADMIN_EMAILS = [
  'yuangamesepic@gmail.com',
  'cyberrobotyuanx@gmail.com',
  'retroplasmman@gmail.com',
] as const;

export function parseOwnerAdminEmails(
  envList?: string | null,
  singleAdminEmail?: string | null,
): Set<string> {
  const allowlist = new Set<string>(
    DEFAULT_OWNER_ADMIN_EMAILS.map((email) => email.trim().toLowerCase()),
  );
  if (singleAdminEmail && singleAdminEmail.trim().includes('@')) {
    allowlist.add(singleAdminEmail.trim().toLowerCase());
  }
  if (envList && envList.trim()) {
    for (const part of envList.split(',')) {
      const clean = part.trim().toLowerCase();
      if (clean && clean.includes('@')) {
        allowlist.add(clean);
      }
    }
  }
  return allowlist;
}

export function isVerifiedOwnerEmail(
  email: string | null | undefined,
  emailVerified: boolean,
  allowlist: Set<string>,
): boolean {
  if (!emailVerified || !email) return false;
  return allowlist.has(email.trim().toLowerCase());
}

export function isAllowlistedOwnerEmail(
  email: string | null | undefined,
  allowlist: Set<string>,
): boolean {
  if (!email) return false;
  return allowlist.has(email.trim().toLowerCase());
}
