import { getSupabaseAdmin } from './_supabase.js';
import { applyCors } from './_cors.js';

export default async function handler(req, res) {
  if (applyCors(req, res, 'POST,OPTIONS')) return;

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Método não permitido. Use POST.' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = {};
    }
  }

  const {
    parceiro_id,
    auth_user_id,
    usuario_id,
    current_email,
    new_email,
    new_password,
    name,
    phone,
    status
  } = body || {};

  if (!parceiro_id && !auth_user_id && !current_email) {
    return res.status(400).json({ success: false, error: 'Identificação do parceiro é obrigatória.' });
  }

  const supabaseAdmin = getSupabaseAdmin();

  // Validação de autenticação e permissão administrativa
  const authHeader = req.headers['authorization'] || req.headers['Authorization'];
  const token = typeof authHeader === 'string' ? authHeader.replace(/^Bearer\s+/i, '').trim() : '';

  if (!token) {
    return res.status(401).json({ success: false, error: 'Sessão de administrador ausente. Faça login novamente.' });
  }

  const { data: { user: caller }, error: callerErr } = await supabaseAdmin.auth.getUser(token);
  if (callerErr || !caller) {
    return res.status(401).json({ success: false, error: 'Sessão inválida ou expirada.' });
  }

  const { data: dbCaller } = await supabaseAdmin
    .from('usuarios')
    .select('perfil, cargo')
    .or(`auth_user_id.eq.${caller.id},email.eq.${caller.email}`)
    .limit(1)
    .maybeSingle();

  const roleStr = `${dbCaller?.perfil || ''} ${dbCaller?.cargo || ''} ${caller.user_metadata?.perfil || ''}`.toLowerCase();
  const isAdmin = roleStr.includes('admin') || roleStr.includes('master') || roleStr.includes('super');

  if (!isAdmin) {
    return res.status(403).json({ success: false, error: 'Permissão restrita a administradores.' });
  }

  try {
    const cleanNewEmail = new_email ? String(new_email).trim().toLowerCase() : '';
    const cleanCurrentEmail = current_email ? String(current_email).trim().toLowerCase() : '';
    const cleanPassword = new_password ? String(new_password) : '';

    if (cleanPassword && cleanPassword.length < 6) {
      return res.status(400).json({ success: false, error: 'A nova senha deve ter no mínimo 6 caracteres.' });
    }

    let resolvedAuthId = auth_user_id || null;

    // Se ainda não tem auth_user_id vinculado, busca na tabela usuarios ou no Auth pelo e-mail atual
    if (!resolvedAuthId && usuario_id) {
      const { data: uRow } = await supabaseAdmin
        .from('usuarios')
        .select('auth_user_id')
        .eq('id', usuario_id)
        .maybeSingle();
      if (uRow?.auth_user_id) {
        resolvedAuthId = uRow.auth_user_id;
      }
    }

    if (!resolvedAuthId && (cleanCurrentEmail || cleanNewEmail)) {
      const { data: listData } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      const users = listData?.users || [];
      const found = users.find(
        (u) =>
          (cleanCurrentEmail && u.email?.toLowerCase() === cleanCurrentEmail) ||
          (cleanNewEmail && u.email?.toLowerCase() === cleanNewEmail)
      );
      if (found) {
        resolvedAuthId = found.id;
      }
    }

    if (resolvedAuthId) {
      const updateAuthPayload = {};
      if (cleanNewEmail && cleanNewEmail !== cleanCurrentEmail) {
        updateAuthPayload.email = cleanNewEmail;
        updateAuthPayload.email_confirm = true;
      }
      if (cleanPassword) {
        updateAuthPayload.password = cleanPassword;
      }
      if (name) {
        updateAuthPayload.user_metadata = { nome: name, perfil: 'Parceiro' };
      }

      if (Object.keys(updateAuthPayload).length > 0) {
        const { error: updErr } = await supabaseAdmin.auth.admin.updateUserById(
          resolvedAuthId,
          updateAuthPayload
        );
        if (updErr) {
          return res.status(400).json({
            success: false,
            error: `Erro ao atualizar acesso no Auth: ${updErr.message}`
          });
        }
      }
    } else if (cleanNewEmail && cleanPassword) {
      // Parceiro antigo sem conta no Auth: cria a conta agora e vincula
      const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
        email: cleanNewEmail,
        password: cleanPassword,
        email_confirm: true,
        user_metadata: { nome: name || 'Parceiro', perfil: 'Parceiro' }
      });
      if (createErr) {
        return res.status(400).json({
          success: false,
          error: `Erro ao criar acesso no Auth: ${createErr.message}`
        });
      }
      resolvedAuthId = created?.user?.id || null;
    }

    // Garante vínculo e atualização na tabela usuarios (mesmo se usuario_id não estava vinculado)
    const userUpdate = {};
    if (name) userUpdate.nome = name;
    if (cleanNewEmail) userUpdate.email = cleanNewEmail;
    if (phone) userUpdate.telefone = String(phone).replace(/\D/g, '');
    if (status) userUpdate.status = status;
    if (resolvedAuthId) userUpdate.auth_user_id = resolvedAuthId;

    let resolvedUsuarioId = usuario_id || null;
    if (!resolvedUsuarioId && (resolvedAuthId || cleanCurrentEmail)) {
      const { data: uFound } = await supabaseAdmin
        .from('usuarios')
        .select('id')
        .or(
          resolvedAuthId && cleanCurrentEmail
            ? `auth_user_id.eq.${resolvedAuthId},email.eq.${cleanCurrentEmail}`
            : resolvedAuthId
            ? `auth_user_id.eq.${resolvedAuthId}`
            : `email.eq.${cleanCurrentEmail}`
        )
        .limit(1)
        .maybeSingle();
      resolvedUsuarioId = uFound?.id || null;
    }

    if (resolvedUsuarioId && Object.keys(userUpdate).length > 0) {
      await supabaseAdmin.from('usuarios').update(userUpdate).eq('id', resolvedUsuarioId);
    }

    // Sincroniza vínculos na tabela parceiros se faltavam
    if (parceiro_id && (resolvedAuthId || resolvedUsuarioId)) {
      const parceiroLinkUpdate = {};
      if (resolvedAuthId) parceiroLinkUpdate.auth_user_id = resolvedAuthId;
      if (resolvedUsuarioId) parceiroLinkUpdate.usuario_id = resolvedUsuarioId;
      await supabaseAdmin.from('parceiros').update(parceiroLinkUpdate).eq('id', parceiro_id);
    }

    return res.status(200).json({
      success: true,
      auth_user_id: resolvedAuthId,
      usuario_id: resolvedUsuarioId
    });
  } catch (err) {
    console.error('[admin-update-parceiro-auth] Erro inesperado:', err);
    return res.status(500).json({
      success: false,
      error: err?.message || 'Erro interno ao atualizar dados de acesso do parceiro.'
    });
  }
}
