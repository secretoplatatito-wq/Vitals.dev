// Supabase Edge Function: payment-webhook
// Verifies HMAC-SHA256 webhook signature, enforces idempotency, awards 0.5 pts/PHP, and triggers delivery.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

async function verifyHmac(secret: string, body: string, signature: string): Promise<boolean> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body));
  const expected = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return signature.length === expected.length && signature === expected;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method Not Allowed', { status: 405 });
  const secret = Deno.env.get('PAYMENT_WEBHOOK_SECRET') || '';
  if (!secret) return new Response('Webhook secret not configured', { status: 503 });

  const rawBody = await req.text();
  const sig = req.headers.get('x-vital-signature') || '';
  if (!(await verifyHmac(secret, rawBody, sig))) {
    return new Response('Invalid signature', { status: 401 });
  }

  const payload = JSON.parse(rawBody);
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  const { data: order } = await supabase.from('orders').select('*').eq('id', payload.orderId).single();
  if (!order) return new Response('Order not found', { status: 404 });
  if (order.state === 'PAID' || order.state === 'DELIVERED') {
    return new Response(JSON.stringify({ ok: true, idempotent: true }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (Number(payload.amountPhp) !== Number(order.amount_php)) {
    return new Response('Amount mismatch', { status: 400 });
  }

  const earnedHalf =
    order.payment_method === 'gcash' || order.payment_method === 'shopeepay'
      ? Math.floor(Number(order.amount_php))
      : 0;

  await supabase
    .from('orders')
    .update({ state: 'PAID', paid_at: new Date().toISOString(), points_awarded_half: earnedHalf })
    .eq('id', order.id);

  return new Response(JSON.stringify({ ok: true, orderId: order.id, earnedHalf }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
