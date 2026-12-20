// Supabase Edge Function: verify-captcha
// Verifies Cloudflare Turnstile token server-side and records verified visit or failure.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method Not Allowed', { status: 405 });
  const { turnstileToken, sessionId } = await req.json();
  const secret = Deno.env.get('TURNSTILE_SECRET_KEY') || '';
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  if (!secret || !turnstileToken) {
    return new Response(JSON.stringify({ verified: false, error: 'CAPTCHA secret or token missing.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const verifyResp = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ secret, response: String(turnstileToken) }),
  });
  const result = await verifyResp.json();

  if (!result.success) {
    await supabase.from('analytics_events').insert({ event_type: 'captcha_failure' });
    return new Response(JSON.stringify({ verified: false }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const sid = sessionId || crypto.randomUUID();
  await supabase.from('visitor_sessions').upsert({ id: sid, last_seen_at: new Date().toISOString() });
  await supabase.from('analytics_events').insert({ event_type: 'verified_visit', session_id: sid });

  return new Response(JSON.stringify({ verified: true, sessionId: sid }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
