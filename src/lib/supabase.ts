import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cachedClient: SupabaseClient | null = null;
let cachedConfigKey: string | null = null;

/** Returns a cached singleton Supabase client for server-side storage operations. */
export const getSupabaseClient = (): SupabaseClient => {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY;

  if (!supabaseUrl) {
    console.error("Missing NEXT_PUBLIC_SUPABASE_URL environment variable");
    throw new Error("Missing Supabase URL configuration");
  }

  if (!supabaseKey) {
    console.error(
      "Missing SUPABASE_SERVICE_ROLE_KEY or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY",
    );
    throw new Error("Missing Supabase API key configuration");
  }

  const configKey = `${supabaseUrl}::${supabaseKey.slice(0, 12)}`;
  if (cachedClient && cachedConfigKey === configKey) {
    return cachedClient;
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.warn(
      "[Supabase] SUPABASE_SERVICE_ROLE_KEY is unset; falling back to publishable key.",
    );
  }

  cachedClient = createClient(supabaseUrl, supabaseKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
  cachedConfigKey = configKey;
  return cachedClient;
};

/** Helper to get public URL for uploaded files. */
export const getSupabasePublicUrl = (bucket: string, path: string): string => {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) {
    console.error("Missing NEXT_PUBLIC_SUPABASE_URL for public URL generation");
    return "";
  }

  return `${supabaseUrl}/storage/v1/object/public/${bucket}/${path}`;
};
