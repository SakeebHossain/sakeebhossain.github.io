import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

export function supabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

export async function createUserClient(): Promise<SupabaseClient> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error("Supabase is not configured");
  }
  const cookieStore = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called from a Server Component; the proxy refreshes the session.
        }
      },
    },
  });
}

export function createServiceClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("Supabase service role is not configured");
  }
  return createClient(url, key, { auth: { persistSession: false } });
}

export async function deductCredit(userId: string, jobId: string): Promise<boolean> {
  const supabase = createServiceClient();
  const { data, error } = await supabase.rpc("deduct_credit", {
    p_user_id: userId,
    p_job_id: jobId,
  });
  if (error) throw error;
  return Boolean(data);
}

export async function refundCredit(userId: string, jobId: string): Promise<boolean> {
  const supabase = createServiceClient();
  const { data, error } = await supabase.rpc("refund_credit", {
    p_user_id: userId,
    p_job_id: jobId,
  });
  if (error) throw error;
  return Boolean(data);
}
