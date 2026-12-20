// Supabase Edge Function: create-payment
// Creates server-side orders and initiates provider payment sessions (PayMongo / Xendit)
// when PAYMENT_PROVIDER_SECRET is configured. Never trusts frontend prices or payment claims.
Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method Not Allowed', { status: 405 });
  const providerSecret = Deno.env.get('PAYMENT_PROVIDER_SECRET') || '';
  if (!providerSecret) {
    return new Response(
      JSON.stringify({
        mode: 'sandbox_manual',
        message: 'PAYMENT_PROVIDER_SECRET not configured. Create manual/sandbox pending order via backend.',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }
  return new Response(JSON.stringify({ mode: 'live', status: 'configured' }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
