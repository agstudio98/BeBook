const crypto = require('crypto');

const baseUrl = () => (process.env.FRONTEND_URL || 'https://bebook-frontend.onrender.com').replace(/\/$/, '');
const backendUrl = () => (process.env.BACKEND_PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || 'https://bebook-backend.onrender.com').replace(/\/$/, '');

const mercadoPagoRequest = async (path, options = {}) => {
  if (!process.env.MP_ACCESS_TOKEN) throw new Error('Mercado Pago todavía no está configurado en el servidor.');
  const response = await fetch(`https://api.mercadopago.com${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}`, 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error('Mercado Pago no pudo iniciar el checkout.');
    error.status = 502;
    error.details = data.message || data.error || 'Provider error';
    throw error;
  }
  return data;
};

const createPreference = async (order, user) => {
  const siteUrl = baseUrl();
  const apiUrl = backendUrl();
  if (!siteUrl.startsWith('https://') || !apiUrl.startsWith('https://')) throw new Error('Configurá FRONTEND_URL y BACKEND_PUBLIC_URL con las URLs HTTPS de Render.');
  const preference = await mercadoPagoRequest('/checkout/preferences', {
    method: 'POST',
    headers: { 'X-Idempotency-Key': order._id.toString() },
    body: JSON.stringify({
      items: order.orderItems.map(item => ({ id: item.product.toString(), title: item.name.slice(0, 120), quantity: item.qty, unit_price: item.price, currency_id: 'ARS' })),
      external_reference: order._id.toString(),
      payer: { email: user.email },
      shipments: {
        receiver_address: {
          street_name: order.shippingAddress.address,
          city_name: order.shippingAddress.city,
          zip_code: order.shippingAddress.postalCode,
          state_name: order.shippingAddress.state,
          country_name: order.shippingAddress.country,
        },
      },
      back_urls: {
        success: `${siteUrl}/payment/return?orderId=${order._id}&result=success`,
        pending: `${siteUrl}/payment/return?orderId=${order._id}&result=pending`,
        failure: `${siteUrl}/payment/return?orderId=${order._id}&result=failure`,
      },
      auto_return: 'approved',
      expires: true,
      expiration_date_from: new Date().toISOString(),
      expiration_date_to: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      notification_url: `${apiUrl}/api/orders/mercadopago/webhook`,
      metadata: { order_id: order._id.toString() },
    }),
  });
  const url = process.env.MP_ACCESS_TOKEN.startsWith('TEST-') ? preference.sandbox_init_point : preference.init_point;
  return { id: preference.id, url };
};

const verifyWebhookSignature = (signature, requestId, dataId, secret) => {
  if (!signature || !requestId || !dataId || !secret) return false;
  const values = Object.fromEntries(signature.split(',').map(part => part.trim().split('=')));
  if (!values.ts || !values.v1) return false;
  const manifest = `id:${String(dataId).toLowerCase()};request-id:${requestId};ts:${values.ts};`;
  const expected = crypto.createHmac('sha256', secret).update(manifest).digest('hex');
  const received = values.v1;
  if (expected.length !== received.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(received));
};

const getPayment = paymentId => mercadoPagoRequest(`/v1/payments/${encodeURIComponent(paymentId)}`);

module.exports = { createPreference, getPayment, verifyWebhookSignature };
