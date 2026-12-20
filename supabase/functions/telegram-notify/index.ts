// Supabase Edge Function: telegram-notify
// Dispatches admin alerts and restricted /stats replies strictly to TELEGRAM_ADMIN_CHAT_ID.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method Not Allowed', { status: 405 });
  const botToken = Deno.env.get('TELEGRAM_BOT_TOKEN') || '';
  const adminChatId = Deno.env.get('TELEGRAM_ADMIN_CHAT_ID') || '';
  if (!botToken || !adminChatId) {
    return new Response(JSON.stringify({ ok: false, status: 'awaiting_credentials' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const body = await req.json();
  if (body.message?.text === '/stats') {
    const incomingChat = String(body.message?.chat?.id || '');
    if (incomingChat !== adminChatId) return new Response('Unauthorized', { status: 403 });

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );
    const { count: visits } = await supabase
      .from('analytics_events')
      .select('*', { count: 'exact', head: true })
      .eq('event_type', 'verified_visit');
    const { count: purchases } = await supabase
      .from('analytics_events')
      .select('*', { count: 'exact', head: true })
      .eq('event_type', 'confirmed_purchase');

    await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: adminChatId,
        text: `VITAL.DEV STATS\nVerified Visits: ${visits ?? 0}\nConfirmed Purchases: ${purchases ?? 0}`,
      }),
    });
  }

  return new Response(JSON.stringify({ ok: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
