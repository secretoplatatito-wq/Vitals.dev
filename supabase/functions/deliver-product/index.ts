// Supabase Edge Function: deliver-product
// Authorizes private digital delivery strictly after confirming order state === PAID and customer ownership.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method Not Allowed', { status: 405 });
  const { orderId } = await req.json();
  const authHeader = req.headers.get('Authorization') || '';
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );
  const { data: userData } = await supabase.auth.getUser(authHeader.replace('Bearer ', ''));
  if (!userData.user) return new Response('Unauthorized', { status: 401 });

  const { data: order } = await supabase.from('orders').select('*').eq('id', orderId).single();
  if (!order || order.customer_id !== userData.user.id) {
    return new Response('Forbidden', { status: 403 });
  }
  if (!['PAID', 'DELIVERING', 'DELIVERED'].includes(order.state)) {
    return new Response('Payment not confirmed', { status: 400 });
  }

  const { data: delivery } = await supabase
    .from('private_product_delivery')
    .select('delivery_type, delivery_url, notes')
    .eq('product_id', order.product_id)
    .single();

  if (!delivery) return new Response('Delivery not configured', { status: 404 });
  return new Response(JSON.stringify({ delivery }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
