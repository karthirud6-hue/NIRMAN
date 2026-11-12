import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { parseEnv } from './env';

const parsed = parseEnv(import.meta.env);

export const configError = parsed.ok ? null : parsed.missing;

export type Db = SupabaseClient<Database>;

const client: Db | null = parsed.ok
  ? createClient<Database>(parsed.env.VITE_SUPABASE_URL, parsed.env.VITE_SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;

/** The configured client. Only call after App has verified `configError` is null. */
export function db(): Db {
  if (!client) throw new Error('Supabase is not configured');
  return client;
}

export const functionsUrl = parsed.ok ? `${parsed.env.VITE_SUPABASE_URL.replace(/\/$/, '')}/functions/v1` : '';
