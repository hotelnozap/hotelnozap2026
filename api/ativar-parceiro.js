import { getSupabaseAdmin } from './_supabase.js';
import { applyCors } from './_cors.js';

async function verifyIsAdmin(req, supabaseAdmin) {
  try {
    const authHeader = req.headers['authorization'] || req.headers['Authorization'];
    const token = typeof authHeader === 'string' ? authHeader.replace(/^Bearer\s+/i, '').trim() : '';
    if (!token) return false;

    const { data: { user }, error: userErr } = await supabaseAdmin.auth.getUser(token);
    if (userErr || !user) return false;

    const { data: dbUser } = await supabaseAdmin
      .from('usuarios')
      .select('perfil, cargo')
      .or(`auth_user_id.eq.${user.id},email.eq.${user.email}`)
      .maybeSingle();

    const perfil = (dbUser?.perfil || user.user_metadata?.perfil || '').toLowerCase();
    const cargo = (dbUser?.cargo || '').toLowerCase();
    const userEmail = (user.email || '').toLowerCase();

    return userEmail === 'contato@hotelnozap.com.br' ||
      perfil.includes('admin') ||
      perfil.includes('super') ||
      perfil.includes('master') ||
      cargo.includes('admin');
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  if (applyCors(req, res, 'GET,POST,OPTIONS')) return;

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Método não permitido. Use POST.' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = {}; }
  }

  const supabaseAdmin = getSupabaseAdmin();

  // ── AÇÃO DO PARCEIRO: CADASTRAR SEU PRÓPRIO HOTEL (BYPASS RLS COM SERVICE ROLE + LIMITE DE 1 HOTEL) ──
  if (body?.action === 'create_partner_hotel') {
    try {
      const authHeader = req.headers['authorization'] || req.headers['Authorization'];
      const token = typeof authHeader === 'string' ? authHeader.replace(/^Bearer\s+/i, '').trim() : '';

      let user = null;
      if (token) {
        const { data: authData } = await supabaseAdmin.auth.getUser(token);
        user = authData?.user || null;
      }

      const fallbackEmail = String(body?.partnerEmail || '').trim().toLowerCase();
      const fallbackUserId = String(body?.partnerUserId || '').trim();

      if (!user && !fallbackEmail) {
        return res.status(401).json({ success: false, error: 'Sessão não autenticada. Faça login novamente.' });
      }

      const userEmail = (user?.email || fallbackEmail).trim().toLowerCase();
      const userOrClause = user?.id
        ? `auth_user_id.eq.${user.id},email.ilike.${userEmail}`
        : `email.ilike.${userEmail}`;

      const { data: dbUser } = await supabaseAdmin
        .from('usuarios')
        .select('id, auth_user_id, perfil, cargo, hotel_id, email, status')
        .or(userOrClause)
        .maybeSingle();

      const { data: dbParceiro } = await supabaseAdmin
        .from('parceiros')
        .select('id, auth_user_id, nome, email, cupom, status')
        .or(userOrClause)
        .maybeSingle();

      if (!user) {
        const hasValidRecord = Boolean(dbParceiro?.id || dbUser?.id);
        const isIdConsistent =
          !fallbackUserId ||
          dbUser?.id === fallbackUserId ||
          dbUser?.auth_user_id === fallbackUserId ||
          dbParceiro?.id === fallbackUserId ||
          dbParceiro?.auth_user_id === fallbackUserId;
        const statusUser = String(dbUser?.status || '').toLowerCase();
        const statusParc = String(dbParceiro?.status || '').toLowerCase();
        const isBlocked = statusUser === 'inativo' || statusUser === 'bloqueado' || statusParc === 'inativo' || statusParc === 'bloqueado';

        if (!hasValidRecord || !isIdConsistent || isBlocked) {
          return res.status(401).json({ success: false, error: 'Sessão inválida ou parceiro inativo. Faça login novamente.' });
        }
      }

      const perfil = (dbUser?.perfil || user?.user_metadata?.perfil || '').toLowerCase();
      const cargo = (dbUser?.cargo || '').toLowerCase();
      const isAdmin =
        userEmail === 'contato@hotelnozap.com.br' ||
        perfil.includes('admin') ||
        perfil.includes('super') ||
        perfil.includes('master') ||
        cargo.includes('admin');
      const isPartner =
        Boolean(dbParceiro?.id) ||
        perfil.includes('parceiro') ||
        perfil.includes('franqueado') ||
        cargo.includes('parceiro') ||
        cargo.includes('franqueado');

      if (!isAdmin && !isPartner) {
        return res.status(403).json({
          success: false,
          error: 'Permissão negada: apenas parceiros ou administradores podem cadastrar hotel por esta rota.'
        });
      }

      // Garante no backend o limite de 1 hotel por parceiro
      if (!isAdmin) {
        const filters = [];
        if (userEmail) {
          filters.push(`email_login.ilike.${userEmail}`);
          filters.push(`email_gerente.ilike.${userEmail}`);
        }
        if (dbParceiro?.cupom) {
          filters.push(`parceiro_referencia.eq.${dbParceiro.cupom}`);
        }
        if (filters.length > 0) {
          const { data: existingHotels } = await supabaseAdmin
            .from('hoteis')
            .select('id, nome')
            .or(filters.join(','))
            .limit(1);
          if (existingHotels && existingHotels.length > 0) {
            return res.status(409).json({
              success: false,
              error: `Este parceiro já possui o hotel "${existingHotels[0].nome || 'cadastrado'}" em seu nome. Não é permitido mais de um hotel por parceiro.`
            });
          }
        }
      }

      const rawPayload = body?.hotelPayload && typeof body.hotelPayload === 'object' ? { ...body.hotelPayload } : {};
      if (!rawPayload.nome) {
        return res.status(400).json({ success: false, error: 'Nome do hotel é obrigatório.' });
      }

      // Garante vínculo do parceiro e plano exclusivo de parceiro quando não for admin
      if (!isAdmin) {
        if (!rawPayload.parceiro_referencia && dbParceiro?.cupom) {
          rawPayload.parceiro_referencia = dbParceiro.cupom;
        }
        if (!rawPayload.plano || !String(rawPayload.plano).toLowerCase().includes('parceiro')) {
          rawPayload.plano = 'Parceiro VIP (12 Meses)';
        }
      }

      const workingPayload = { ...rawPayload };
      let insertRes = null;

      for (let attempt = 0; attempt < 15; attempt++) {
        insertRes = await supabaseAdmin.from('hoteis').insert([workingPayload]).select('*').single();
        if (!insertRes.error) break;

        const errCode = insertRes.error.code || '';
        const errMsg = insertRes.error.message || '';

        // Coluna ausente no schema cache do PostgREST (PGRST204) ou PostgreSQL (42703)
        if (
          errCode === 'PGRST204' ||
          errCode === '42703' ||
          /Could not find the '([^']+)' column/i.test(errMsg) ||
          /column "?([^"\s.]+)"? .* does not exist/i.test(errMsg)
        ) {
          const match =
            errMsg.match(/Could not find the '([^']+)' column/i) ||
            errMsg.match(/column "?([^"\s.]+)"? .* does not exist/i);
          const missingCol = match?.[1];
          if (missingCol && Object.prototype.hasOwnProperty.call(workingPayload, missingCol)) {
            delete workingPayload[missingCol];
            continue;
          }
          // Fallback caso não consiga extrair o nome da coluna
          delete workingPayload.is_top_10;
          delete workingPayload.agente_ia;
          delete workingPayload.parceiro_referencia;
          delete workingPayload.numero;
          delete workingPayload.link;
          delete workingPayload.instagram;
          delete workingPayload.facebook;
          delete workingPayload.tiktok;
          delete workingPayload.whatsapp;
          continue;
        }

        // Fallback para CNPJ duplicado (23505) mantendo workingPayload já limpo
        if (errCode === '23505' || /hoteis_cnpj_key|duplicate key.*cnpj/i.test(errMsg)) {
          workingPayload.cnpj = `${String(Math.floor(10 + Math.random() * 89))}.${String(Math.floor(100 + Math.random() * 899))}.${String(Math.floor(100 + Math.random() * 899))}/0001-${String(Math.floor(10 + Math.random() * 89))}`;
          continue;
        }

        break;
      }

      if (insertRes.error || !insertRes.data?.id) {
        return res.status(400).json({
          success: false,
          error: `Falha ao criar hotel: ${insertRes.error?.message || 'Erro ao inserir no banco.'}`
        });
      }

      const createdHotel = insertRes.data;

      // Cadastra quartos padrão via service role caso enviados (removendo apenas colunas ausentes, preservando fotos)
      let roomsCreated = 0;
      if (Array.isArray(body?.defaultRooms) && body.defaultRooms.length > 0) {
        let workingRooms = body.defaultRooms.map((q) => ({ ...q, hotel_id: createdHotel.id }));
        for (let attempt = 0; attempt < 8; attempt++) {
          const { error: roomErr } = await supabaseAdmin.from('quartos').insert(workingRooms);
          if (!roomErr) {
            roomsCreated = workingRooms.length;
            break;
          }
          const rCode = roomErr.code || '';
          const rMsg = roomErr.message || '';
          if (
            rCode === 'PGRST204' ||
            rCode === '42703' ||
            /Could not find the '([^']+)' column/i.test(rMsg) ||
            /column "?([^"\s.]+)"? .* does not exist/i.test(rMsg)
          ) {
            const match =
              rMsg.match(/Could not find the '([^']+)' column/i) ||
              rMsg.match(/column "?([^"\s.]+)"? .* does not exist/i);
            const missingCol = match?.[1];
            if (missingCol) {
              workingRooms = workingRooms.map((r) => {
                const copy = { ...r };
                delete copy[missingCol];
                return copy;
              });
              continue;
            }
          }
          const simplified = workingRooms.map((r) => ({
            hotel_id: r.hotel_id,
            numero: r.numero,
            tipo: r.tipo,
            andar: r.andar,
            status: r.status,
            capacidade: r.capacidade,
            valor_diaria: r.valor_diaria,
            observacoes: r.observacoes,
            fotos: r.fotos
          }));
          const { error: simpErr } = await supabaseAdmin.from('quartos').insert(simplified);
          if (!simpErr) {
            roomsCreated = simplified.length;
          } else {
            console.warn('[ATIVAR-PARCEIRO:create_partner_hotel] Falha ao inserir quartos:', simpErr.message);
          }
          break;
        }
      }

      // Vincula hotel_id ao registro do parceiro em usuarios, se ainda estiver vazio
      if (dbUser?.id && !dbUser.hotel_id) {
        await supabaseAdmin
          .from('usuarios')
          .update({ hotel_id: createdHotel.id })
          .eq('id', dbUser.id);
      }

      // Se o parceiro informou um e-mail de login específico para o hotel, cria/vincula via service role (sem erro de RLS)
      if (body?.hotelUser && body.hotelUser.email) {
        const hEmail = String(body.hotelUser.email).trim().toLowerCase();
        const hPassword = String(body.hotelUser.password || '123456');
        const hName = String(body.hotelUser.name || createdHotel.nome || 'Gestor do Hotel').trim();
        try {
          const { data: existingHotelUser } = await supabaseAdmin
            .from('usuarios')
            .select('id, auth_user_id')
            .ilike('email', hEmail)
            .maybeSingle();

          if (!existingHotelUser?.id) {
            let newAuthId = null;
            const { data: authCreated } = await supabaseAdmin.auth.admin.createUser({
              email: hEmail,
              password: hPassword,
              email_confirm: true,
              user_metadata: {
                name: hName,
                nome: hName,
                perfil: 'Hotel',
                cargo: body.hotelUser.cargo || 'Gerente Geral',
                hotel_id: createdHotel.id
              }
            });
            newAuthId = authCreated?.user?.id || null;

            await supabaseAdmin.from('usuarios').insert([{
              nome: hName,
              email: hEmail,
              cargo: body.hotelUser.cargo || 'Gerente Geral',
              perfil: 'Hotel',
              telefone: body.hotelUser.phone || null,
              status: body.hotelUser.status || 'ativo',
              password: hPassword,
              auth_user_id: newAuthId,
              hotel_id: createdHotel.id,
              cep: body.hotelUser.cep || null,
              logradouro: body.hotelUser.street || null,
              numero: body.hotelUser.streetNumber || null,
              bairro: body.hotelUser.neighborhood || null,
              cidade: body.hotelUser.city || null,
              uf: body.hotelUser.uf || null
            }]);
          }
        } catch (hotelUserErr) {
          console.warn('[ATIVAR-PARCEIRO:create_partner_hotel] Aviso ao criar usuário do hotel:', hotelUserErr);
        }
      }

      return res.status(200).json({
        success: true,
        id: createdHotel.id,
        hotel: createdHotel,
        roomsCreated
      });
    } catch (err) {
      console.error('[ATIVAR-PARCEIRO:create_partner_hotel] Exceção:', err);
      return res.status(500).json({
        success: false,
        error: err.message || 'Erro interno ao cadastrar hotel do parceiro.'
      });
    }
  }

  // ── AÇÃO ADMINISTRATIVA: ATUALIZAR / CRIAR ACESSO AUTH + USUÁRIOS DO PARCEIRO ──
  if (body?.action === 'update_auth') {
    const isAdmin = await verifyIsAdmin(req, supabaseAdmin);
    if (!isAdmin) {
      return res.status(403).json({
        success: false,
        error: 'Permissão restrita a administradores autenticados.'
      });
    }

    try {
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
      } = body;

      const cleanNewEmail = new_email ? String(new_email).trim().toLowerCase() : '';
      const cleanCurrentEmail = current_email ? String(current_email).trim().toLowerCase() : '';
      const cleanPassword = new_password ? String(new_password) : '';

      if (cleanPassword && cleanPassword.length < 6) {
        return res.status(400).json({ success: false, error: 'A nova senha deve ter no mínimo 6 caracteres.' });
      }

      let resolvedAuthId = auth_user_id || null;

      if (!resolvedAuthId && usuario_id) {
        const { data: uRow } = await supabaseAdmin
          .from('usuarios')
          .select('auth_user_id')
          .eq('id', usuario_id)
          .maybeSingle();
        if (uRow?.auth_user_id) resolvedAuthId = uRow.auth_user_id;
      }

      if (!resolvedAuthId && (cleanCurrentEmail || cleanNewEmail)) {
        const { data: listData } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
        const users = listData?.users || [];
        const found = users.find(
          (u) =>
            (cleanCurrentEmail && u.email?.toLowerCase() === cleanCurrentEmail) ||
            (cleanNewEmail && u.email?.toLowerCase() === cleanNewEmail)
        );
        if (found) resolvedAuthId = found.id;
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
      } else if (cleanNewEmail) {
        return res.status(400).json({
          success: false,
          error: 'Este parceiro ainda não possui conta de acesso. Informe uma senha (mín. 6 caracteres) para criar o login.'
        });
      }

      // Garante registro atualizado (ou criado) na tabela usuarios
      let resolvedUsuarioId = usuario_id || null;
      if (!resolvedUsuarioId && (resolvedAuthId || cleanCurrentEmail || cleanNewEmail)) {
        const filters = [];
        if (resolvedAuthId) filters.push(`auth_user_id.eq.${resolvedAuthId}`);
        if (cleanCurrentEmail) filters.push(`email.eq.${cleanCurrentEmail}`);
        if (cleanNewEmail && cleanNewEmail !== cleanCurrentEmail) filters.push(`email.eq.${cleanNewEmail}`);

        const { data: uFound } = await supabaseAdmin
          .from('usuarios')
          .select('id')
          .or(filters.join(','))
          .limit(1)
          .maybeSingle();
        resolvedUsuarioId = uFound?.id || null;
      }

      const initials = (name || 'PA').trim().split(' ').map((p) => p[0]).join('').substring(0, 2).toUpperCase();
      const userPayload = {
        nome: name || 'Parceiro',
        email: cleanNewEmail || cleanCurrentEmail,
        telefone: phone ? String(phone).replace(/\D/g, '') : '',
        cargo: 'Parceiro Comercial',
        perfil: 'Parceiro',
        status: status || 'ativo',
        iniciais: initials || 'PA'
      };
      if (resolvedAuthId) userPayload.auth_user_id = resolvedAuthId;

      if (resolvedUsuarioId) {
        await supabaseAdmin.from('usuarios').update(userPayload).eq('id', resolvedUsuarioId);
      } else if (userPayload.email) {
        const { data: insertedUser } = await supabaseAdmin
          .from('usuarios')
          .insert([userPayload])
          .select('id')
          .maybeSingle();
        resolvedUsuarioId = insertedUser?.id || null;
      }

      if (parceiro_id && (resolvedAuthId || resolvedUsuarioId)) {
        const linkUpdate = {};
        if (resolvedAuthId) linkUpdate.auth_user_id = resolvedAuthId;
        if (resolvedUsuarioId) linkUpdate.usuario_id = resolvedUsuarioId;
        await supabaseAdmin.from('parceiros').update(linkUpdate).eq('id', parceiro_id);
      }

      return res.status(200).json({
        success: true,
        auth_user_id: resolvedAuthId,
        usuario_id: resolvedUsuarioId
      });
    } catch (err) {
      console.error('[ativar-parceiro update_auth] Erro inesperado:', err);
      return res.status(500).json({
        success: false,
        error: err?.message || 'Erro interno ao atualizar acesso do parceiro.'
      });
    }
  }

  const {
    nome,
    email,
    whatsapp,
    cpf,
    cep,
    logradouro,
    numero,
    complemento,
    bairro,
    cidade,
    uf,
    senha,
    cupom,
    paymentId
  } = body || {};

  if (!nome || !email || !cpf) {
    return res.status(400).json({
      success: false,
      error: 'Campos obrigatórios ausentes: nome, email, cpf.'
    });
  }

  // ── BLINDAGEM DE SEGURANÇA: EXIGIR PAGAMENTO MERCADO PAGO APROVADO OU AUTORIZAÇÃO ADMIN ──
  let pagamentoValido = false;

  if (paymentId && /^\d+$/.test(String(paymentId).trim())) {
    try {
      const { data: dbParams } = await supabaseAdmin
        .from('parametros_sistema')
        .select('gateway_token')
        .limit(1)
        .maybeSingle();

      const masterToken = (dbParams?.gateway_token || process.env.MERCADOPAGO_ACCESS_TOKEN || '').trim();
      if (masterToken && masterToken.length > 15) {
        const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
          headers: { 'Authorization': `Bearer ${masterToken}` }
        });
        if (mpRes.ok) {
          const mpData = await mpRes.json();
          if (mpData.status === 'approved' && Number(mpData.transaction_amount) >= 190) {
            // Verificação anti-replay: impede reutilizar o mesmo comprovante para múltiplas contas
            const { data: alreadyUsedPartner } = await supabaseAdmin
              .from('parceiros')
              .select('id, email, nome')
              .ilike('categoria', `%MP_${paymentId}%`)
              .maybeSingle();

            if (alreadyUsedPartner && alreadyUsedPartner.email?.toLowerCase() !== String(email).trim().toLowerCase()) {
              return res.status(400).json({
                success: false,
                error: `Este comprovante de pagamento já foi utilizado pelo parceiro ${alreadyUsedPartner.nome}. Não é permitido reutilizar pagamentos.`
              });
            }

            pagamentoValido = true;
          } else {
            return res.status(400).json({
              success: false,
              error: `Pagamento ${paymentId} não foi aprovado pelo Mercado Pago (status: ${mpData.status || 'desconhecido'}).`
            });
          }
        }
      }
    } catch (mpErr) {
      console.warn('[ATIVAR-PARCEIRO] Erro ao consultar pagamento MP:', mpErr);
    }
  }

  if (!pagamentoValido) {
    const isAdmin = await verifyIsAdmin(req, supabaseAdmin);
    if (!isAdmin) {
      return res.status(403).json({
        success: false,
        error: 'Acesso negado: a ativação de franquia requer comprovação de pagamento PIX aprovado ou autorização administrativa.'
      });
    }
  }

  const cleanEmail = String(email).trim().toLowerCase();
  const cleanPhone = String(whatsapp || '').replace(/\D/g, '');
  const cleanCpf = String(cpf).replace(/\D/g, '');
  const cleanCep = String(cep || '').replace(/\D/g, '');
  const cleanNome = String(nome).trim();
  const cleanLogradouro = String(logradouro || '').trim();
  const cleanNumero = String(numero || '').trim();
  const cleanBairro = String(bairro || '').trim();
  const cleanCidade = String(cidade || '').trim();
  const cleanUf = String(uf || '').trim().toUpperCase();
  const code = String(cupom || `PARC${Math.floor(100 + Math.random() * 900)}`).trim().toUpperCase();

  const cleanDoc = cleanCpf;
  const maskedDoc = cleanDoc.length === 11
    ? `${cleanDoc.slice(0, 3)}.${cleanDoc.slice(3, 6)}.${cleanDoc.slice(6, 9)}-${cleanDoc.slice(9)}`
    : `${cleanDoc.slice(0, 2)}.${cleanDoc.slice(2, 5)}.${cleanDoc.slice(5, 8)}/${cleanDoc.slice(8, 12)}-${cleanDoc.slice(12)}`;

  // Validação estrita de unicidade: Não permitir dois cadastros com o mesmo CPF ou CNPJ
  const { data: existingDocPartner } = await supabaseAdmin
    .from('parceiros')
    .select('id, nome, email, documento')
    .or(`documento.eq.${cleanDoc},documento.eq.${maskedDoc}`)
    .limit(1);

  if (existingDocPartner && existingDocPartner.length > 0) {
    if (existingDocPartner[0].email?.toLowerCase() !== cleanEmail) {
      return res.status(400).json({
        success: false,
        error: `Este CPF/CNPJ já está cadastrado para outro parceiro (${existingDocPartner[0].nome}). Não é permitido criar dois cadastros com o mesmo documento.`
      });
    }
  }

  const { data: existingDocUser } = await supabaseAdmin
    .from('usuarios')
    .select('id, nome, email, cpf, perfil')
    .or(`cpf.eq.${cleanDoc},cpf.eq.${maskedDoc}`)
    .limit(1);

  if (existingDocUser && existingDocUser.length > 0) {
    const u = existingDocUser[0];
    const perfilNorm = (u.perfil || '').toLowerCase();
    // Só bloqueia se o documento já pertencer a outro Parceiro ativo com e-mail diferente
    if (perfilNorm.includes('parceiro') && u.email?.toLowerCase() !== cleanEmail) {
      return res.status(400).json({
        success: false,
        error: `Este CPF/CNPJ já está cadastrado para outro parceiro (${u.nome}). Não é permitido duplicar o documento no sistema.`
      });
    }
  }

  try {
    let authUserId = null;

    // 1. Criar ou Obter Usuário no Supabase Auth
    try {
      const { data: listUsers } = await supabaseAdmin.auth.admin.listUsers();
      const existingAuth = listUsers?.users?.find(u => u.email?.toLowerCase() === cleanEmail);

      if (existingAuth) {
        authUserId = existingAuth.id;
        // Atualiza metadados do auth se necessário
        await supabaseAdmin.auth.admin.updateUserById(authUserId, {
          user_metadata: {
            name: cleanNome,
            nome: cleanNome,
            perfil: 'Parceiro',
            whatsapp: cleanPhone,
            cpf: cleanCpf
          }
        });
      } else if (senha) {
        const { data: newAuth, error: createAuthErr } = await supabaseAdmin.auth.admin.createUser({
          email: cleanEmail,
          password: senha,
          email_confirm: true,
          user_metadata: {
            name: cleanNome,
            nome: cleanNome,
            perfil: 'Parceiro',
            whatsapp: cleanPhone,
            cpf: cleanCpf
          }
        });

        if (!createAuthErr && newAuth?.user) {
          authUserId = newAuth.user.id;
        } else {
          console.warn('[ATIVAR-PARCEIRO] Erro ao criar user no Auth Admin:', createAuthErr?.message);
        }
      }
    } catch (authErr) {
      console.warn('[ATIVAR-PARCEIRO] Exceção Auth:', authErr);
    }

    // 2. Criar ou Atualizar Registro na Tabela `usuarios` (Perfil: 'Parceiro')
    let usuarioId = null;
    const { data: existingUser } = await supabaseAdmin
      .from('usuarios')
      .select('id, auth_user_id')
      .or(`email.eq.${cleanEmail},cpf.eq.${cleanDoc},cpf.eq.${maskedDoc}`)
      .limit(1)
      .maybeSingle();

    const userPayload = {
      nome: cleanNome,
      email: cleanEmail,
      telefone: cleanPhone || '11999999999',
      cpf: cleanCpf,
      perfil: 'Parceiro',
      cargo: 'Parceiro Franqueado',
      status: 'ativo',
      auth_user_id: authUserId || existingUser?.auth_user_id || null,
      cep: cleanCep,
      logradouro: cleanLogradouro,
      numero: cleanNumero,
      bairro: cleanBairro,
      cidade: cleanCidade,
      uf: cleanUf
    };

    if (senha && String(senha).trim()) {
      userPayload.password = String(senha).trim();
    }

    if (!existingUser?.id) {
      const { data: newUser, error: insertUserErr } = await supabaseAdmin
        .from('usuarios')
        .insert(userPayload)
        .select('id')
        .single();

      if (insertUserErr) {
        console.error('[ATIVAR-PARCEIRO] Erro ao inserir na tabela usuarios:', insertUserErr);
        throw new Error('Falha ao inserir na tabela usuarios: ' + insertUserErr.message);
      }
      usuarioId = newUser.id;
    } else {
      usuarioId = existingUser.id;
      await supabaseAdmin
        .from('usuarios')
        .update(userPayload)
        .eq('id', usuarioId);
    }

    // 3. Criar ou Atualizar Registro na Tabela `parceiros`
    let parceiroId = null;
    const { data: existingParc } = await supabaseAdmin
      .from('parceiros')
      .select('id')
      .eq('email', cleanEmail)
      .maybeSingle();

    const partnerPayload = {
      nome: cleanNome,
      nome_contato: cleanNome,
      email: cleanEmail,
      whatsapp: cleanPhone || '11999999999',
      documento: cleanCpf,
      categoria: paymentId ? `Franquia Regional [MP_${paymentId}]` : 'Franquia Regional',
      cidade_uf: `${cleanCidade || 'São Paulo'} / ${cleanUf || 'SP'}`,
      cidade: cleanCidade,
      uf: cleanUf,
      cep: cleanCep,
      logradouro: cleanLogradouro,
      numero: cleanNumero,
      bairro: cleanBairro,
      cupom: code,
      taxa_comissao: 50,
      status: 'ativo',
      pix_tipo: cleanDoc.length === 14 ? 'CNPJ' : 'CPF',
      pix_chave: cleanDoc,
      titular_pix: cleanNome,
      usuario_id: usuarioId,
      auth_user_id: authUserId
    };

    if (!existingParc?.id) {
      const { data: newParc, error: insertParcErr } = await supabaseAdmin
        .from('parceiros')
        .insert(partnerPayload)
        .select('id')
        .single();

      if (insertParcErr) {
        console.error('[ATIVAR-PARCEIRO] Erro ao inserir na tabela parceiros:', insertParcErr);
        throw new Error('Falha ao inserir na tabela parceiros: ' + insertParcErr.message);
      }
      parceiroId = newParc.id;
    } else {
      parceiroId = existingParc.id;
      await supabaseAdmin
        .from('parceiros')
        .update(partnerPayload)
        .eq('id', parceiroId);
    }

    console.log(`[ATIVAR-PARCEIRO] SUCESSO! usuarioId=${usuarioId} parceiroId=${parceiroId} authUserId=${authUserId}`);

    return res.status(200).json({
      success: true,
      message: 'Parceiro ativado com sucesso em cascata.',
      usuarioId,
      parceiroId,
      authUserId,
      cupom: code
    });
  } catch (error) {
    console.error('[ATIVAR-PARCEIRO] Exceção:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Erro interno ao ativar parceiro.'
    });
  }
}
