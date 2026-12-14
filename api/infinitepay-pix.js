/**
 * api/infinitepay-pix.js
 * Endpoint desativado: o checkout InfinitePay foi removido em favor do Mercado Pago.
 */

import { applyCors } from './_cors.js';

export default async function handler(req, res) {
  if (applyCors(req, res, 'GET,POST,OPTIONS')) return;

  return res.status(410).json({
    success: false,
    error: 'Checkout InfinitePay desativado. Utilize exclusivamente o Mercado Pago.'
  });
}
