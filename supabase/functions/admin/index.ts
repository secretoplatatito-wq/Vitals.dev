// Supabase Edge Function: admin
// Protected administrator endpoint verifying public.user_roles.role = 'admin' server-side.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async (req) => {
  const authHeader = req.headers.get('Authorization') || '';
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );
  const { data: userData } = await supabase.auth.getUser(authHeader.replace('Bearer ', ''));
  if (!userData.user) return new Response('Unauthorized', { status: 401 });

  const { data: roleRow } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', userData.user.id)
    .single();
  if (!roleRow || roleRow.role !== 'admin') {
    return new Response('Forbidden: admin role required', { status: 403 });
  }

  return new Response(JSON.stringify({ ok: true, adminId: userData.user.id }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
