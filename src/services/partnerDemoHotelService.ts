import { supabase } from '../lib/supabase';
import { Hotel } from '../components/CadastroHoteis';
import { slugify } from '../utils/slugify';
import { generateUniqueCnpj, quartosService } from './supabaseService';
import { evolutionApiService, generateHotelInstanceName } from './evolutionApiService';

export interface CriarHotelDemoParams {
  partnerId: string;
  partnerName: string;
  partnerEmail: string;
  hotelName: string;
  city: string;
  uf: string;
  whatsappPhone: string;
  criarQuartosExemplo?: boolean;
}

const LOCAL_STORAGE_DEMO_PREFIX = 'hotelnozap_partner_demo_';

// Conjuntos padronizados com 5 fotos por categoria (cama, banheiro, TV, frigobar e ambiente)
export const FOTOS_QUARTO_SOLTEIRO: string[] = [
  'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&q=80&w=800', // Quarto solteiro
  'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&q=80&w=800', // TV e bancada
  'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&q=80&w=800', // Banheiro
  'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&q=80&w=800', // Frigobar e apoio
  'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&q=80&w=800'  // Cama e enxoval
];

export const FOTOS_QUARTO_CASAL: string[] = [
  'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&q=80&w=800', // Cama de casal
  'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&q=80&w=800', // Suíte e Smart TV
  'https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?auto=format&fit=crop&q=80&w=800', // Banheiro privativo
  'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&q=80&w=800', // Frigobar e lounge
  'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&q=80&w=800'  // Detalhe cama casal
];

export const FOTOS_QUARTO_TRIPLO: string[] = [
  'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&q=80&w=800', // Quarto triplo família
  'https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&q=80&w=800', // Camas individuais
  'https://images.unsplash.com/photo-1620626011761-996317b8d101?auto=format&fit=crop&q=80&w=800', // Banheiro amplo
  'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&q=80&w=800', // TV e frigobar
  'https://images.unsplash.com/photo-1540518614846-7eded433c457?auto=format&fit=crop&q=80&w=800'  // Ambiente família
];

export const QUARTOS_PADRAO_10_EXEMPLO = [
  // ==============================
  // 3 QUARTOS DE SOLTEIRO
  // ==============================
  {
    numero: '101',
    tipo: 'Solteiro',
    categoria: 'Standard',
    andar: '1º Andar',
    capacidade: 1,
    beds: 1,
    valor_diaria: 120.00,
    status: 'livre',
    observacoes: 'Quarto aconchegante com 1 cama de solteiro box, ar condicionado split, Wi-Fi 500MB, mesa de apoio e frigobar.',
    foto_capa: FOTOS_QUARTO_SOLTEIRO[0],
    fotos: [...FOTOS_QUARTO_SOLTEIRO],
    items: {
      categoria: 'Standard',
      tipoQuarto: 'Solteiro',
      comodidades: ['Ar Condicionado', 'Wi-Fi Grátis', 'Frigobar', 'Smart TV']
    },
    active: true
  },
  {
    numero: '102',
    tipo: 'Solteiro',
    categoria: 'Executivo',
    andar: '1º Andar',
    capacidade: 1,
    beds: 1,
    valor_diaria: 145.00,
    status: 'livre',
    observacoes: 'Ideal para viagens corporativas. Cama de solteiro especial, bancada de trabalho ergonômica, ar silencioso e ducha pressurizada.',
    foto_capa: FOTOS_QUARTO_SOLTEIRO[0],
    fotos: [...FOTOS_QUARTO_SOLTEIRO],
    items: {
      categoria: 'Executivo',
      tipoQuarto: 'Solteiro',
      comodidades: ['Ar Condicionado', 'Wi-Fi 500MB', 'Bancada de Trabalho', 'Smart TV', 'Frigobar']
    },
    active: true
  },
  {
    numero: '103',
    tipo: 'Solteiro',
    categoria: 'Standard',
    andar: '1º Andar',
    capacidade: 1,
    beds: 1,
    valor_diaria: 120.00,
    status: 'livre',
    observacoes: 'Quarto prático e confortável para viajantes solo. Roupa de cama premium, cortinas blackout e ambiente silencioso.',
    foto_capa: FOTOS_QUARTO_SOLTEIRO[0],
    fotos: [...FOTOS_QUARTO_SOLTEIRO],
    items: {
      categoria: 'Standard',
      tipoQuarto: 'Solteiro',
      comodidades: ['Ar Condicionado', 'Wi-Fi Grátis', 'Frigobar']
    },
    active: true
  },

  // ==============================
  // 4 QUARTOS DE CASAL
  // ==============================
  {
    numero: '201',
    tipo: 'Casal',
    categoria: 'Standard',
    andar: '2º Andar',
    capacidade: 2,
    beds: 1,
    valor_diaria: 180.00,
    status: 'livre',
    observacoes: 'Apartamento casal standard com cama queen, ar-condicionado split, Wi-Fi rápido e iluminação acolhedora.',
    foto_capa: FOTOS_QUARTO_CASAL[0],
    fotos: [...FOTOS_QUARTO_CASAL],
    items: {
      categoria: 'Standard',
      tipoQuarto: 'Casal',
      comodidades: ['Cama Queen', 'Ar Condicionado', 'Wi-Fi', 'Smart TV 43"', 'Frigobar']
    },
    active: true
  },
  {
    numero: '202',
    tipo: 'Casal',
    categoria: 'Luxo',
    andar: '2º Andar',
    capacidade: 2,
    beds: 1,
    valor_diaria: 240.00,
    status: 'livre',
    observacoes: 'Suíte charmosa com cama queen size, ar condicionado split, varanda privativa com vista e amenities especiais.',
    foto_capa: FOTOS_QUARTO_CASAL[0],
    fotos: [...FOTOS_QUARTO_CASAL],
    items: {
      categoria: 'Luxo',
      tipoQuarto: 'Casal',
      comodidades: ['Cama Queen', 'Varanda Privativa', 'Ar Condicionado', 'Smart TV 50"', 'Frigobar', 'Cafeteira']
    },
    active: true
  },
  {
    numero: '203',
    tipo: 'Casal',
    categoria: 'Master',
    andar: '2º Andar',
    capacidade: 2,
    beds: 1,
    valor_diaria: 280.00,
    status: 'livre',
    observacoes: 'Suíte Casal Master com cama King Size, enxoval 300 fios, banheira de hidromassagem e iluminação cênica.',
    foto_capa: FOTOS_QUARTO_CASAL[0],
    fotos: [...FOTOS_QUARTO_CASAL],
    items: {
      categoria: 'Master',
      tipoQuarto: 'Casal',
      comodidades: ['Cama King Size', 'Banheira Hidro', 'Varanda', 'Smart TV 55"', 'Ar Inverter', 'Frigobar']
    },
    active: true
  },
  {
    numero: '204',
    tipo: 'Casal',
    categoria: 'Standard',
    andar: '2º Andar',
    capacidade: 2,
    beds: 1,
    valor_diaria: 180.00,
    status: 'livre',
    observacoes: 'Quarto casal moderno, decorado em tons neutros, isolamento acústico e colchão com pillow top.',
    foto_capa: FOTOS_QUARTO_CASAL[0],
    fotos: [...FOTOS_QUARTO_CASAL],
    items: {
      categoria: 'Standard',
      tipoQuarto: 'Casal',
      comodidades: ['Cama de Casal', 'Ar Condicionado', 'Wi-Fi', 'Smart TV', 'Frigobar']
    },
    active: true
  },

  // ==============================
  // 3 QUARTOS TRIPLOS
  // ==============================
  {
    numero: '301',
    tipo: 'Triplo',
    categoria: 'Família',
    andar: '3º Andar',
    capacidade: 3,
    beds: 2,
    valor_diaria: 290.00,
    status: 'livre',
    observacoes: 'Suíte Tripla Família composta por 1 cama de casal e 1 cama de solteiro. Amplo espaço, frigobar grande e guarda-roupa.',
    foto_capa: FOTOS_QUARTO_TRIPLO[0],
    fotos: [...FOTOS_QUARTO_TRIPLO],
    items: {
      categoria: 'Família',
      tipoQuarto: 'Triplo',
      comodidades: ['1 Cama Casal + 1 Solteiro', 'Ar Condicionado', 'Smart TV 50"', 'Frigobar', 'Wi-Fi']
    },
    active: true
  },
  {
    numero: '302',
    tipo: 'Triplo',
    categoria: 'Standard',
    andar: '3º Andar',
    capacidade: 3,
    beds: 3,
    valor_diaria: 270.00,
    status: 'livre',
    observacoes: 'Apartamento Triplo com 3 camas individuais de solteiro. Excelente opção para grupos, amigos ou viagens corporativas.',
    foto_capa: FOTOS_QUARTO_TRIPLO[0],
    fotos: [...FOTOS_QUARTO_TRIPLO],
    items: {
      categoria: 'Standard',
      tipoQuarto: 'Triplo',
      comodidades: ['3 Camas de Solteiro', 'Ar Condicionado', 'Wi-Fi 500MB', 'Tomadas Individuais', 'Frigobar']
    },
    active: true
  },
  {
    numero: '303',
    tipo: 'Triplo',
    categoria: 'Superior',
    andar: '3º Andar',
    capacidade: 3,
    beds: 2,
    valor_diaria: 320.00,
    status: 'livre',
    observacoes: 'Suíte Tripla Superior com 1 cama Queen e 1 de solteiro, vista panorâmica da cidade, varanda e acabamento refinado.',
    foto_capa: FOTOS_QUARTO_TRIPLO[0],
    fotos: [...FOTOS_QUARTO_TRIPLO],
    items: {
      categoria: 'Superior',
      tipoQuarto: 'Triplo',
      comodidades: ['1 Cama Queen + 1 Solteiro', 'Varanda Panorâmica', 'Ar Inverter', 'Smart TV', 'Frigobar']
    },
    active: true
  }
];

/**
 * Função utilitária para cadastrar os 10 quartos padrão (3 solteiro, 4 casal, 3 triplo) para um hotel
 */
export async function cadastrar10QuartosPadrao(hotelId: string): Promise<boolean> {
  if (!hotelId) return false;
  try {
    const rowsToInsert = QUARTOS_PADRAO_10_EXEMPLO.map(q => ({
      hotel_id: hotelId,
      numero: q.numero,
      tipo: q.tipo,
      andar: q.andar,
      status: q.status,
      capacidade: q.capacidade,
      valor_diaria: q.valor_diaria,
      observacoes: q.observacoes,
      fotos: q.fotos,
      foto_capa: q.foto_capa,
      items: q.items,
      beds: q.beds,
      active: q.active
    }));

    let workingRooms: Record<string, any>[] = rowsToInsert.map(r => ({ ...r }));
    for (let attempt = 0; attempt < 8; attempt++) {
      const { error: errQuartos } = await supabase.from('quartos').insert(workingRooms);
      if (!errQuartos) break;
      const errCode = (errQuartos as any).code || '';
      const errMsg = errQuartos.message || '';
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
        if (missingCol) {
          workingRooms = workingRooms.map(r => {
            const copy = { ...r };
            delete copy[missingCol];
            return copy;
          });
          continue;
        }
      }
      console.warn('[cadastrar10QuartosPadrao] Tentando fallback preservando fotos:', errMsg);
      const simplified = workingRooms.map(r => ({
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
      await supabase.from('quartos').insert(simplified);
      break;
    }

    // Cache local de quartos
    try {
      const syncedLocal = QUARTOS_PADRAO_10_EXEMPLO.map((q, idx) => ({
        id: `seed_${hotelId}_${q.numero}_${idx}`,
        hotel_id: hotelId,
        number: q.numero,
        name: `Quarto ${q.numero} (${q.tipo})`,
        category: q.categoria,
        categoria: q.categoria,
        status: 'livre',
        floor: q.andar,
        capacity: q.capacidade,
        dailyPrice: q.valor_diaria,
        active: true,
        photos: q.fotos,
        fotoCapa: q.foto_capa,
        imageUrl: q.foto_capa,
        notes: q.observacoes,
        observacoes: q.observacoes,
        items: q.items,
        comodidades: q.items.comodidades,
        beds: q.beds,
        type: q.tipo,
        tipoQuarto: q.tipo
      }));
      quartosService.saveLocalQuartos(syncedLocal, hotelId);
    } catch {}

    return true;
  } catch (err) {
    console.warn('[cadastrar10QuartosPadrao] Erro:', err);
    return false;
  }
}

export const partnerDemoHotelService = {
  /**
   * Limpa caches locais de hotel demo (por parceiro, e-mail ou ID do hotel deletado)
   */
  limparCacheHotelDemo(partnerId?: string, partnerEmail?: string, deletedHotelId?: string): void {
    try {
      const cleanEmail = (partnerEmail || '').toLowerCase().trim();
      if (partnerId) {
        localStorage.removeItem(`${LOCAL_STORAGE_DEMO_PREFIX}${partnerId}`);
      }
      if (cleanEmail) {
        localStorage.removeItem(`${LOCAL_STORAGE_DEMO_PREFIX}${cleanEmail}`);
      }
      const cachedActive = localStorage.getItem('hotelnozap_partner_demo_active');
      if (cachedActive) {
        if (!deletedHotelId && !partnerId) {
          localStorage.removeItem('hotelnozap_partner_demo_active');
        } else {
          try {
            const parsed = JSON.parse(cachedActive);
            if (
              !parsed?.id ||
              (deletedHotelId && parsed.id === deletedHotelId) ||
              (partnerId && (!parsed.partner_id || parsed.partner_id === partnerId))
            ) {
              localStorage.removeItem('hotelnozap_partner_demo_active');
            }
          } catch {
            localStorage.removeItem('hotelnozap_partner_demo_active');
          }
        }
      }
      if (deletedHotelId) {
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const key = localStorage.key(i);
          if (key && key.startsWith(LOCAL_STORAGE_DEMO_PREFIX)) {
            try {
              const val = JSON.parse(localStorage.getItem(key) || '{}');
              if (val?.id === deletedHotelId) {
                localStorage.removeItem(key);
              }
            } catch {}
          }
        }
      }
    } catch {}
  },

  /**
   * Busca o hotel (demo ou próprio) vinculado ao parceiro no Supabase (por ID, e-mail ou nome do gestor)
   */
  async buscarHotelDemo(partnerId?: string, partnerEmail?: string, partnerName?: string): Promise<Hotel | null> {
    const cleanEmail = (partnerEmail || '').toLowerCase().trim();
    const cleanName = (partnerName || '').trim();

    if (!partnerId && !cleanEmail && !cleanName) return null;

    let supabaseResponded = false;

    try {
      // 1. Buscar no Supabase (fonte da verdade) por tag em observações, email_login, email_gerente, parceiro_referencia ou nome_gerente
      const orFilters: string[] = [];
      if (partnerId) {
        orFilters.push(`observacoes.ilike.%[DEMO_PARCEIRO_${partnerId}]%`);
        orFilters.push(`parceiro_referencia.eq.${partnerId}`);
      }
      if (cleanEmail) {
        orFilters.push(`email_login.ilike.${cleanEmail}`);
        orFilters.push(`email_gerente.ilike.${cleanEmail}`);
      }
      if (cleanName && cleanName.length >= 4) {
        orFilters.push(`nome_gerente.ilike.%${cleanName}%`);
      }

      let { data, error } = await supabase
        .from('hoteis')
        .select('*')
        .or(orFilters.join(','))
        .order('criado_em', { ascending: false })
        .limit(15);

      // Fallback caso coluna parceiro_referencia ou email_gerente não exista no schema
      if (error && (error.code === '42703' || error.message?.includes('parceiro_referencia') || error.message?.includes('email_gerente'))) {
        const fallbackFilters: string[] = [];
        if (partnerId) fallbackFilters.push(`observacoes.ilike.%[DEMO_PARCEIRO_${partnerId}]%`);
        if (cleanEmail) fallbackFilters.push(`email_login.ilike.${cleanEmail}`);
        if (cleanName && cleanName.length >= 4) fallbackFilters.push(`nome_gerente.ilike.%${cleanName}%`);

        if (fallbackFilters.length > 0) {
          const retry = await supabase
            .from('hoteis')
            .select('*')
            .or(fallbackFilters.join(','))
            .order('criado_em', { ascending: false })
            .limit(15);
          data = retry.data;
          error = retry.error;
        }
      }

      if (!error) {
        supabaseResponded = true;
      }

      if (!error && Array.isArray(data) && data.length > 0) {
        const demoFound = data.find((h: any) =>
          (partnerId && h.observacoes && h.observacoes.includes(`[DEMO_PARCEIRO_${partnerId}]`)) ||
          (partnerId && h.parceiro_referencia && String(h.parceiro_referencia) === String(partnerId)) ||
          (cleanEmail && h.email_login && h.email_login.toLowerCase().trim() === cleanEmail) ||
          (cleanEmail && h.email_gerente && h.email_gerente.toLowerCase().trim() === cleanEmail) ||
          (cleanName.length >= 4 && h.nome_gerente && h.nome_gerente.toLowerCase().trim() === cleanName.toLowerCase()) ||
          (h.observacoes && h.observacoes.includes('[DEMO]'))
        );

        if (demoFound) {
          const hotelName = demoFound.nome || demoFound.name || 'Hotel Demo';
          const formatted: Hotel = {
            id: demoFound.id,
            name: hotelName,
            category: demoFound.categoria || demoFound.category || 'Pousada',
            city: demoFound.cidade || demoFound.city || 'Sua Cidade',
            uf: demoFound.uf || 'MT',
            cityUf: (demoFound.cidade && demoFound.uf) ? `${demoFound.cidade} / ${demoFound.uf}` : (demoFound.cidade || demoFound.uf || 'MT'),
            neighborhood: demoFound.bairro || demoFound.neighborhood || 'Centro',
            imageUrl: demoFound.url_imagem || demoFound.image_url || 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&q=80&w=1000',
            rating: 5.0,
            reviewsCount: 28,
            pricePerNight: 180,
            whatsappPhone: demoFound.whatsapp || demoFound.telefone_gerente || '',
            whatsapp: demoFound.whatsapp || '',
            capacity: Number(demoFound.capacidade) || 10,
            status: demoFound.status || 'ativo',
            plan: demoFound.plano || 'Parceiro VIP (12 Meses)',
            slug: (() => {
              const raw = (demoFound.link || '').trim();
              if (!raw) return slugify(hotelName);
              const cleaned = raw
                .replace(/^https?:\/\//i, '')
                .replace(/^[^/]+\/(hotel|hoteis)\/?/i, '')
                .replace(/^\/?(hotel|hoteis)\/?/i, '')
                .replace(/^\/+|\/+$/g, '');
              return cleaned && !cleaned.includes('/') && !cleaned.includes(':') ? cleaned : slugify(hotelName);
            })(),
            cnpj: demoFound.cnpj || '00.000.000/0001-99',
            whatsappInstances: Number(demoFound.instancias_whatsapp) || 1,
            managerName: demoFound.nome_gerente || 'Gestor Franqueado',
            notes: demoFound.observacoes || '',
            is_demo: true,
            partner_id: partnerId
          };

          if (partnerId) {
            localStorage.setItem(`${LOCAL_STORAGE_DEMO_PREFIX}${partnerId}`, JSON.stringify(formatted));
          }
          if (cleanEmail) {
            localStorage.setItem(`${LOCAL_STORAGE_DEMO_PREFIX}${cleanEmail}`, JSON.stringify(formatted));
          }
          return formatted;
        }
      }
    } catch (err) {
      console.warn('[partnerDemoHotelService] Erro ao buscar hotel demo no Supabase:', err);
    }

    // Se o Supabase respondeu sem erro e não encontrou nenhum hotel, limpar qualquer cache local obsoleto (ex: hotel excluído pelo admin)
    if (supabaseResponded) {
      this.limparCacheHotelDemo(partnerId, cleanEmail);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('partner_demo_hotel_updated', { detail: null }));
      }
      return null;
    }

    // Fallback offline: só usa cache local se o Supabase estiver inacessível
    try {
      if (partnerId) {
        const cached = localStorage.getItem(`${LOCAL_STORAGE_DEMO_PREFIX}${partnerId}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed && parsed.id) return parsed;
        }
      }
      if (cleanEmail) {
        const cachedEmail = localStorage.getItem(`${LOCAL_STORAGE_DEMO_PREFIX}${cleanEmail}`);
        if (cachedEmail) {
          const parsed = JSON.parse(cachedEmail);
          if (parsed && parsed.id) return parsed;
        }
      }
    } catch {}

    return null;
  },

  /**
   * Cria o hotel de demonstração e 10 quartos de exemplo (3 solteiro, 4 casal, 3 triplo) no Supabase
   */
  async criarHotelDemo(params: CriarHotelDemoParams): Promise<Hotel> {
    const rawSlug = slugify(params.hotelName);
    const uniqueSlug = `${rawSlug}-${Math.random().toString(36).substring(2, 6)}`;
    const cleanPhone = (params.whatsappPhone || '').replace(/\D/g, '');
    const cnpjGerado = generateUniqueCnpj();
    const instanceName = generateHotelInstanceName(params.hotelName.trim());

    // Criar instância na Evolution API conforme a regra oficial
    try {
      await evolutionApiService.createInstance(instanceName, { qrcode: true });
    } catch (e) {
      console.warn('[partnerDemoHotelService] Falha ao criar instância na Evolution API:', e);
    }

    // Mapeamento exato de colunas em português para a tabela 'hoteis' do Supabase
    const hotelPayload: Record<string, any> = {
      nome: params.hotelName.trim(),
      razao_social: `${params.hotelName.trim()} LTDA (Demonstração)`,
      categoria: 'Pousada',
      cnpj: cnpjGerado,
      cidade: params.city.trim(),
      uf: params.uf.trim().toUpperCase(),
      bairro: 'Centro / Turístico',
      url_imagem: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&q=80&w=1000',
      whatsapp: cleanPhone,
      telefone_gerente: cleanPhone,
      nome_gerente: params.partnerName || 'Gestor Franqueado',
      email_login: params.partnerEmail.toLowerCase().trim(),
      capacidade: 10,
      status: 'ativo',
      plano: 'Parceiro VIP (12 Meses)',
      instancias_whatsapp: 1,
      nome_instancia: instanceName,
      link: `/hotel/${uniqueSlug}`,
      observacoes: `[DEMO_PARCEIRO_${params.partnerId}] [DEMO] Hotel de Demonstração do Franqueado ${params.partnerName}`,
      parceiro_referencia: params.partnerId
    };

    let hotelCriadoId = '';

    // 1. Gravar hotel diretamente no Supabase
    try {
      let result = await supabase.from('hoteis').insert([hotelPayload]).select('*').single();
      let error = result.error;
      let data = result.data;

      // Fallback: se a coluna parceiro_referencia não existir ainda no banco (código 42703)
      if (error && (error.code === '42703' || error.message?.includes('parceiro_referencia'))) {
        delete hotelPayload.parceiro_referencia;
        const retry = await supabase.from('hoteis').insert([hotelPayload]).select('*').single();
        error = retry.error;
        data = retry.data;
      }

      // Fallback: se houver colisão de CNPJ (código 23505)
      if (error && (error.code === '23505' || error.message?.includes('hoteis_cnpj_key'))) {
        hotelPayload.cnpj = generateUniqueCnpj();
        const retryCnpj = await supabase.from('hoteis').insert([hotelPayload]).select('*').single();
        error = retryCnpj.error;
        data = retryCnpj.data;
      }

      if (!error && data && data.id) {
        hotelCriadoId = data.id;
      } else if (error) {
        console.error('[partnerDemoHotelService] Erro ao cadastrar hotel demo no Supabase:', error);
      }
    } catch (e) {
      console.error('[partnerDemoHotelService] Exceção ao gravar hotel demo no Supabase:', e);
    }

    // Se o Supabase falhar completamente (ex: sem internet), gera ID local temporário
    if (!hotelCriadoId) {
      hotelCriadoId = `demo_${Date.now()}`;
    }

    const hotelFinal: Hotel = {
      id: hotelCriadoId,
      name: params.hotelName.trim(),
      category: 'Pousada',
      city: params.city.trim(),
      uf: params.uf.trim().toUpperCase(),
      cityUf: `${params.city.trim()} / ${params.uf.trim().toUpperCase()}`,
      neighborhood: 'Centro / Turístico',
      imageUrl: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&q=80&w=1000',
      rating: 5.0,
      reviewsCount: 28,
      pricePerNight: 180,
      whatsappPhone: cleanPhone,
      whatsapp: cleanPhone,
      capacity: 10,
      whatsappInstances: 1,
      cnpj: cnpjGerado,
      managerName: params.partnerName || 'Gestor Franqueado',
      status: 'ativo',
      plan: 'Parceiro VIP (12 Meses)',
      slug: uniqueSlug,
      notes: hotelPayload.observacoes,
      is_demo: true,
      partner_id: params.partnerId
    };

    // 2. Salvar no cache local para disponibilidade imediata na UI
    try {
      if (params.partnerId) {
        localStorage.setItem(`${LOCAL_STORAGE_DEMO_PREFIX}${params.partnerId}`, JSON.stringify(hotelFinal));
      }
      if (params.partnerEmail) {
        localStorage.setItem(`${LOCAL_STORAGE_DEMO_PREFIX}${params.partnerEmail.toLowerCase().trim()}`, JSON.stringify(hotelFinal));
      }
      localStorage.setItem('hotelnozap_partner_demo_active', JSON.stringify(hotelFinal));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('partner_demo_hotel_updated', { detail: hotelFinal }));
      }
    } catch {}

    // 3. Cadastrar 10 Quartos de Exemplo (3 Solteiro, 4 Casal, 3 Triplo) no Supabase
    if (params.criarQuartosExemplo !== false && hotelCriadoId && !hotelCriadoId.startsWith('demo_')) {
      await cadastrar10QuartosPadrao(hotelCriadoId);
    }

    if (hotelCriadoId && !hotelCriadoId.startsWith('demo_')) {
      import('./webhookN8nService').then(({ webhookN8nService }) => {
        webhookN8nService.dispararNotificacaoCadastroAdmin({
          tipo: 'novo_hotel_parceiro',
          hotel: {
            id: hotelCriadoId,
            nome: params.hotelName.trim(),
            cidade: params.city.trim(),
            uf: params.uf.trim().toUpperCase(),
            plano: 'Demo Parceiro',
            responsavel: params.partnerName || 'Gestor Franqueado',
            whatsapp: cleanPhone,
            link: uniqueSlug
          },
          parceiro: {
            id: params.partnerId,
            nome: params.partnerName,
            email: params.partnerEmail,
            codigo: params.partnerId
          }
        }).catch(() => {});
      }).catch(() => {});
    }

    return hotelFinal;
  }
};
