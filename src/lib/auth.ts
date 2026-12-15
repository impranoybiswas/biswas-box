import { betterAuth } from 'better-auth';
import { nextCookies } from 'better-auth/next-js';
import { headers } from 'next/headers';
import { googleSheetsAdapter } from './googleSheetsAdapter';
import { isGoogleSheetsConfigured } from './googleSheets';

const fallbackSecret = 'biswas-box-dev-placeholder-secret-replace-in-env';

export const auth = betterAuth({
  database: googleSheetsAdapter(),
  secret: process.env.BETTER_AUTH_SECRET || fallbackSecret,
  baseURL: process.env.BETTER_AUTH_URL || 'http://localhost:3000',
  emailAndPassword: {
    enabled: false,
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    },
  },
  plugins: [nextCookies()],
});

export function isAuthConfigured(): boolean {
  return Boolean(
    isGoogleSheetsConfigured() &&
      process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim() &&
      process.env.BETTER_AUTH_SECRET?.trim()
  );
}

/**
 * Safely retrieves the active Better Auth session on the server.
 * Returns null if unauthenticated or if Google Sheets / OAuth env vars are not yet configured.
 */
export async function getServerSession() {
  if (!isAuthConfigured()) {
    return null;
  }
  try {
    return await auth.api.getSession({
      headers: await headers(),
    });
  } catch {
    return null;
  }
}
