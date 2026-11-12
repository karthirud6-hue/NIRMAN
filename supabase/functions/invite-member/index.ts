// Edge Function: invite-member
//
// Flow (every step runs with the least privilege possible):
//   1. Validate input (Zod).
//   2. As the CALLER: authorize_member_invite(business_id). This checks
//      members.manage and the rate limit inside Postgres.
//   3. With the service role: find the user by email, or create them via an invitation email.
//   4. As the CALLER: add_business_member(...). This re-checks permissions,
//      validates the role and writes the audit log under the caller's identity.
//   5. If step 4 fails for a user created in step 3, delete that new auth user.
//
// The service-role key never leaves this function and is never logged.
import { createClient } from 'npm:@supabase/supabase-js@2.119.0';
import { z } from 'npm:zod@4.1.12';

const ALLOWED_ORIGINS = (Deno.env.get('ALLOWED_ORIGINS') ?? 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim());

const bodySchema = z.object({
  business_id: z.uuid(),
  role_id: z.uuid(),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  full_name: z.string().trim().min(2).max(120),
  redirect_to: z.url(),
});

function cors(origin: string | null) {
  const allowed = origin && ALLOWED_ORIGINS.includes(origin) ? origin : (ALLOWED_ORIGINS[0] ?? '');
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

function json(status: number, body: unknown, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(origin), 'Content-Type': 'application/json' },
  });
}

/** Maps database errors to safe, user-facing messages. */
function safeMessage(message: string): string {
  if (/rate limit/i.test(message)) return 'Too many invitations. Please try again later.';
  if (/permission denied|42501/i.test(message)) return 'You do not have permission to invite members.';
  if (/cannot add yourself/i.test(message)) return 'You cannot invite yourself.';
  if (/role does not belong/i.test(message)) return 'That role belongs to a different business.';
  if (/duplicate key/i.test(message)) return 'This person is already a member of the business.';
  return 'The invitation could not be completed.';
}

Deno.serve(async (req) => {
  const origin = req.headers.get('Origin');
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors(origin) });
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' }, origin);

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) return json(401, { error: 'Not signed in.' }, origin);

  let input: z.infer<typeof bodySchema>;
  try {
    input = bodySchema.parse(await req.json());
  } catch {
    return json(400, { error: 'Invalid invitation details.' }, origin);
  }
  const redirectOrigin = new URL(input.redirect_to).origin;
  if (!ALLOWED_ORIGINS.includes(redirectOrigin)) {
    return json(400, { error: 'Invalid redirect address.' }, origin);
  }

  const url = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  const asCaller = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: caller, error: callerError } = await asCaller.auth.getUser();
  if (callerError || !caller.user) return json(401, { error: 'Not signed in.' }, origin);

  const authz = await asCaller.rpc('authorize_member_invite', { p_business_id: input.business_id });
  if (authz.error) {
    const status = /rate limit/i.test(authz.error.message) ? 429 : 403;
    return json(status, { error: safeMessage(authz.error.message) }, origin);
  }

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  const existing = await admin.from('profiles').select('id').eq('email', input.email).maybeSingle();
  if (existing.error) return json(500, { error: 'The invitation could not be completed.' }, origin);

  let userId = existing.data?.id ?? null;
  let createdNewUser = false;
  if (!userId) {
    const invited = await admin.auth.admin.inviteUserByEmail(input.email, {
      redirectTo: input.redirect_to,
      data: { full_name: input.full_name },
    });
    if (invited.error || !invited.data.user) {
      console.error('invite-member: inviteUserByEmail failed', invited.error?.status);
      return json(502, { error: 'The invitation email could not be sent. Please try again.' }, origin);
    }
    userId = invited.data.user.id;
    createdNewUser = true;
  }

  const added = await asCaller.rpc('add_business_member', {
    p_business_id: input.business_id,
    p_user_id: userId,
    p_role_id: input.role_id,
  });
  if (added.error) {
    if (createdNewUser) await admin.auth.admin.deleteUser(userId);
    return json(/duplicate key/i.test(added.error.message) ? 409 : 403, { error: safeMessage(added.error.message) }, origin);
  }

  return json(200, { member_id: added.data, invited_new_user: createdNewUser }, origin);
});
