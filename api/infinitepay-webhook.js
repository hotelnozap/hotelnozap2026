/**
 * api/infinitepay-webhook.js
 * Webhook oficial para receber notificações de pagamentos aprovados da InfinitePay.
 * Resposta padrão exigida pela InfinitePay: { "success": true, "message": null } com HTTP 200.
 */

import { getSupabaseAdmin } from './_supabase.js';
import { applyCors } from './_cors.js';

export default async function handler(req, res) {
  // CORS flexível para aceitar chamadas dos servidores da InfinitePay
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Api-Key');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Método não permitido' });
  }

  // Validação de segurança: se houver segredo configurado, valida a requisição
  const webhookSecret = process.env.INFINITEPAY_WEBHOOK_SECRET;
  if (webhookSecret) {
    const provided = req.headers['x-api-key'] || req.headers['x-webhook-secret'] || req.query?.secret || req.query?.token;
    if (provided !== webhookSecret) {
      console.warn('[InfinitePay-Webhook] Rejeitado: segredo do webhook inválido ou ausente.');
      return res.status(401).json({ success: false, message: 'Não autorizado' });
    }
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = {}; }
  }

  console.log('[InfinitePay-Webhook] Notificação recebida:', JSON.stringify(body));

  const {
    order_nsu,
    transaction_nsu,
    amount,
    paid_amount,
    capture_method,
    receipt_url,
    invoice_slug
  } = body || {};

  if (!order_nsu) {
    return res.status(200).json({ success: true, message: 'Sem order_nsu' });
  }

  const supabaseAdmin = getSupabaseAdmin();

  try {
    // 1. Se order_nsu foi informado, tenta localizar reserva ou plano
    if (order_nsu) {
      const cleanNsu = String(order_nsu).replace(/^RES-?/i, '').trim();
      const safeNsu = cleanNsu.replace(/[^a-zA-Z0-9_-]/g, '');

      if (!safeNsu) {
        return res.status(200).json({ success: true, message: 'order_nsu inválido' });
      }

      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(safeNsu);
      const filterExpr = isUuid || /^\d+$/.test(safeNsu)
        ? `id.eq.${safeNsu},codigo_reserva.ilike.%${safeNsu}%`
        : `codigo_reserva.ilike.%${safeNsu}%`;

      // Busca na tabela reservas por id ou codigo_reserva
      const { data: reserva, error: resErr } = await supabaseAdmin
        .from('reservas')
        .select('*')
        .or(filterExpr)
        .limit(1)
        .maybeSingle();

      if (reserva && !resErr) {
        const nsuRef = String(transaction_nsu || invoice_slug || '').trim();
        const obsAtual = String(reserva.observacoes || '');
        const alreadyHasNsu = nsuRef ? obsAtual.includes(`NSU=${nsuRef}`) : false;
        const alreadyPaidByWebhook =
          String(reserva.status_pagamento || '').toLowerCase() === 'pago' &&
          obsAtual.includes('[PIX InfinitePay Aprovado]');

        if (alreadyHasNsu || alreadyPaidByWebhook) {
          console.log(`[InfinitePay-Webhook] Reserva ${reserva.id} já processada anteriormente (NSU=${nsuRef || 'N/A'}). Ignorando reenvio.`);
          return res.status(200).json({ success: true, message: null });
        }

        console.log(`[InfinitePay-Webhook] Baixa na reserva ${reserva.id} (${reserva.codigo_reserva || safeNsu})`);

        // Atualiza status da reserva para confirmada e pagamento quitado
        await supabaseAdmin
          .from('reservas')
          .update({
            status: 'confirmada',
            status_pagamento: 'pago',
            valor_pago: (Number(paid_amount || amount) / 100) || reserva.valor_total,
            observacoes: (reserva.observacoes ? reserva.observacoes + '\n' : '') +
              `[PIX InfinitePay Aprovado]: NSU=${transaction_nsu || invoice_slug || ''} em ${new Date().toLocaleString('pt-BR')}`
          })
          .eq('id', reserva.id);

        // Se tiver hotel_id e quarto_id, sincroniza status do quarto para reservado
        if (reserva.quarto_id) {
          await supabaseAdmin
            .from('quartos')
            .update({ status: 'reservado' })
            .eq('id', reserva.quarto_id);
        }

        // Registra entrada no caixa se ainda não constar
        if (reserva.hotel_id) {
          const valorReais = (Number(paid_amount || amount) / 100) || Number(reserva.valor_total) || 0;
          await supabaseAdmin
            .from('caixa_movimentacoes')
            .insert({
              hotel_id: reserva.hotel_id,
              tipo: 'entrada',
              categoria: 'Reserva Direta',
              descricao: `Recebimento PIX InfinitePay - Reserva #${reserva.codigo_reserva || reserva.id}`,
              valor: valorReais,
              forma_pagamento: capture_method === 'pix' ? 'pix' : 'cartao_credito',
              status: 'concluido',
              data_movimentacao: new Date().toISOString()
            });
        }
      }
    }
  } catch (err) {
    console.error('[InfinitePay-Webhook] Erro ao processar baixa:', err);
  }

  // Resposta oficial exigida pela InfinitePay
  return res.status(200).json({
    success: true,
    message: null
  });
}
