import React, { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import { lazyWithRetry as lazy } from './utils/lazyWithRetry';

// Shared small components & modals (kept synchronous for instant UX)
import { ZapHotelLogo } from './components/ZapHotelLogo';
import NotificationSystem from './components/NotificationSystem';
import { ConfiguracaoInatividadeModal } from './components/ConfiguracaoInatividadeModal';
import { ModalPermissoesApp } from './components/ModalPermissoesApp';
import { NativePushBanner } from './components/NativePushBanner';
import { nativePushService, isAppInstalled, isPushSupported } from './services/nativePushService';
import { ModalReservasDoDia } from './components/ModalReservasDoDia';
import { ModalAlternarAmbientes, type TipoAmbiente } from './components/ModalAlternarAmbientes';
import { ModalAlertaExpiracaoPlano } from './components/ModalAlertaExpiracaoPlano';
import { SafeModuleBoundary } from './components/SafeModuleBoundary';

// Services & utilities
import { supabase } from './lib/supabase';
import { evolutionApiService } from './services/evolutionApiService';
import { creditosService } from './services/creditosService';
import {
  currentHotelService,
  hoteisService,
  parceirosService,
  planosService,
  reservasService,
  usuariosService
} from './services/supabaseService';
import type {
  CategoriaQuartoData,
  CategoriaHotelData,
  RoomItemData,
  RoomTypeData,
  HotelAtivo,
  TipoUsuarioDB
} from './services/supabaseService';
import { trackingService } from './services/trackingService';
import { whatsappAutoResponderService } from './services/whatsappAutoResponderService';
import { autoCheckoutService } from './services/autoCheckoutService';
import { autoNoShowService } from './services/autoNoShowService';
import { locationService } from './services/locationService';
import { slugify } from './utils/slugify';
import { partnerDemoHotelService } from './services/partnerDemoHotelService';

// Types only (erased at runtime, zero bundle cost)
import type { EditingQuartoData } from './components/CadastroQuarto';
import { cuponsService, type CupomDesconto } from './services/cuponsService';
import type { Partner } from './components/ListagemParceiros';
import type { Hotel } from './components/CadastroHoteis';
import type { Usuario } from './components/ListagemUsuarios';
import type { PublicHotel } from './components/CatalogoHoteis';
import type { QuartoCadastrado } from './components/PaginaHotel';
import type { Plano } from './components/ListagemPlanos';

// ── Code Splitting / Lazy Loading ──────────────────────────────────────────
// Public & Landing Pages
const LandingPage = lazy(() => import('./components/LandingPage').then(m => ({ default: m.LandingPage })));
const CatalogoHoteis = lazy(() => import('./components/CatalogoHoteis'));
const PaginaHotel = lazy(() => import('./components/PaginaHotel'));
const DetalhesQuarto = lazy(() => import('./components/DetalhesQuarto').then(m => ({ default: m.DetalhesQuarto })));
const CardapioHotel = lazy(() => import('./components/CardapioHotel'));
const AreaHospede = lazy(() => import('./components/AreaHospede'));
const Login = lazy(() => import('./components/Login'));
const LpNovoHotel = lazy(() => import('./components/LpNovoHotel'));
const LpAssinar = lazy(() => import('./components/LpAssinar'));
const LandingPageParceiros = lazy(() => import('./components/LandingPageParceiros').then(m => ({ default: m.LandingPageParceiros })));
const CheckoutParceiro = lazy(() => import('./components/CheckoutParceiro').then(m => ({ default: m.CheckoutParceiro })));
const PortalParceiro = lazy(() => import('./components/PortalParceiro'));
const PainelCamareira = lazy(() => import('./components/PainelCamareira'));
const PaginaInstitucional = lazy(() => import('./components/PaginaInstitucional').then(m => ({ default: m.PaginaInstitucional })));
const Pagina404 = lazy(() => import('./components/Pagina404').then(m => ({ default: m.Pagina404 })));
const TelaPlanoExpirado = lazy(() => import('./components/TelaPlanoExpirado').then(m => ({ default: m.TelaPlanoExpirado })));

// Admin & Hotel Operational Dashboards
const AdminMasterDashboard = lazy(() => import('./components/AdminMasterDashboard').then(m => ({ default: m.AdminMasterDashboard })));
const Dashboard = lazy(() => import('./components/Dashboard'));
const MapaQuartos = lazy(() => import('./components/MapaQuartos'));
const CadastroQuarto = lazy(() => import('./components/CadastroQuarto'));
const CadastroDestaquesQuarto = lazy(() => import('./components/CadastroDestaquesQuarto'));
const ListagemItens = lazy(() => import('./components/ListagemItens'));
const CadastroItem = lazy(() => import('./components/CadastroItem'));
const ListagemCategorias = lazy(() => import('./components/ListagemCategorias'));
const CadastroCategoriaitensquarto = lazy(() => import('./components/CadastroCategoriaitensquarto'));
const ListagemHospedes = lazy(() => import('./components/ListagemHospedes'));
const CadastroHospede = lazy(() => import('./components/CadastroHospede'));
const ListagemCupons = lazy(() => import('./components/ListagemCupons').then(m => ({ default: m.ListagemCupons })));
const CadastroCupom = lazy(() => import('./components/CadastroCupom').then(m => ({ default: m.CadastroCupom })));
const ListagemProdutos = lazy(() => import('./components/ListagemProdutos'));
const CadastroProduto = lazy(() => import('./components/CadastroProduto').then(m => ({ default: m.CadastroProduto })));
const CategoriasProdutos = lazy(() => import('./components/CategoriasProdutos'));
const EstoqueProdutos = lazy(() => import('./components/EstoqueProdutos'));
const CadastroMovimentacaoEstoque = lazy(() => import('./components/CadastroMovimentacaoEstoque'));
const CadastroCategoriaProduto = lazy(() => import('./components/CadastroCategoriaProduto'));
const ListagemReservas = lazy(() => import('./components/ListagemReservas'));
const CadastroReserva = lazy(() => import('./components/CadastroReserva'));
const ListagemTiposQuartos = lazy(() => import('./components/ListagemTiposQuartos'));
const CadastroTipoQuarto = lazy(() => import('./components/CadastroTipoQuarto'));
const ListagemStatusQuartos = lazy(() => import('./components/ListagemStatusQuartos').then(m => ({ default: m.ListagemStatusQuartos })));
const GestaoGovernanca = lazy(() => import('./components/GestaoGovernanca'));
const GestaoLavanderia = lazy(() => import('./components/GestaoLavanderia'));
const GestaoPedidosCardapio = lazy(() => import('./components/GestaoPedidosCardapio').then(m => ({ default: m.GestaoPedidosCardapio })));
const ControleCaixa = lazy(() => import('./components/ControleCaixa'));
const ListagemContasPagar = lazy(() => import('./components/ListagemContasPagar'));
const CategoriasContasPagar = lazy(() => import('./components/CategoriasContasPagar'));
const CadastroCategoriaContaPagar = lazy(() => import('./components/CadastroCategoriaContaPagar'));
const CadastroContaPagar = lazy(() => import('./components/CadastroContaPagar'));
const ListagemContasReceber = lazy(() => import('./components/ListagemContasReceber'));
const CategoriasContasReceber = lazy(() => import('./components/CategoriasContasReceber'));
const CadastroCategoriaContaReceber = lazy(() => import('./components/CadastroCategoriaContaReceber'));
const CadastroContaReceber = lazy(() => import('./components/CadastroContaReceber'));
const ConexoesWhatsapp = lazy(() => import('./components/ConexoesWhatsapp'));
const AdminConexoesWhatsapp = lazy(() => import('./components/AdminConexoesWhatsapp'));
const AdminDisparadorGoogle = lazy(() => import('./components/AdminDisparadorGoogle').then(m => ({ default: m.AdminDisparadorGoogle })));
const RadarCliquesGoogle = lazy(() => import('./components/RadarCliquesGoogle').then(m => ({ default: m.RadarCliquesGoogle })));
const AdminSuperAgenteVendedor = lazy(() => import('./components/AdminSuperAgenteVendedor').then(m => ({ default: m.AdminSuperAgenteVendedor })));
const ListagemParceiros = lazy(() => import('./components/ListagemParceiros'));
const CadastroParceiro = lazy(() => import('./components/CadastroParceiro'));
const CadastroHoteis = lazy(() => import('./components/CadastroHoteis'));
const FormHotel = lazy(() => import('./components/FormHotel').then(m => ({ default: m.FormHotel })));
const ListagemCategoriasHotel = lazy(() => import('./components/ListagemCategoriasHotel'));
const CadastroCategoriaHotel = lazy(() => import('./components/CadastroCategoriaHotel'));
const ListagemPlanos = lazy(() => import('./components/ListagemPlanos'));
const CadastroPlano = lazy(() => import('./components/CadastroPlano'));
const GestaoCreditosSaaS = lazy(() => import('./components/GestaoCreditosSaaS').then(m => ({ default: m.GestaoCreditosSaaS })));
const ReceitaRepasses = lazy(() => import('./components/ReceitaRepasses'));
const ParametrosSistema = lazy(() => import('./components/ParametrosSistema').then(m => ({ default: m.ParametrosSistema })));
const LogsSistema = lazy(() => import('./components/LogsSistema').then(m => ({ default: m.LogsSistema })));
const NotificacoesPushAdmin = lazy(() => import('./components/NotificacoesPushAdmin').then(m => ({ default: m.NotificacoesPushAdmin })));
const ConfiguracoesMercadoPago = lazy(() => import('./components/ConfiguracoesMercadoPago').then(m => ({ default: m.ConfiguracoesMercadoPago })));
const ConfiguracoesInfinitePay = lazy(() => import('./components/ConfiguracoesInfinitePay').then(m => ({ default: m.ConfiguracoesInfinitePay })));
const ConfiguracoesHotel = lazy(() => import('./components/ConfiguracoesHotel').then(m => ({ default: m.ConfiguracoesHotel })));
const RelatoriosHotel = lazy(() => import('./components/RelatoriosHotel'));
const Tutoriais = lazy(() => import('./components/Tutoriais'));
const ListagemUsuarios = lazy(() => import('./components/ListagemUsuarios'));
const FormUsuario = lazy(() => import('./components/FormUsuario'));
const ListagemTiposUsuarios = lazy(() => import('./components/ListagemTiposUsuarios'));
const FormTipoUsuario = lazy(() => import('./components/FormTipoUsuario'));

// ── Fallback Loading Spinners ───────────────────────────────────────────────
const PageLoadingFallback: React.FC = () => (
  <div className="fixed inset-0 min-h-screen w-screen bg-slate-900 bg-gradient-to-br from-[#003400] to-black flex flex-col items-center justify-center z-[100] select-none text-white p-4">
    <div className="w-14 h-14 rounded-full border-4 border-emerald-400/20 border-t-emerald-400 animate-spin mb-4" />
    <span className="text-white text-xl font-black tracking-widest uppercase">HOTEL NO ZAP</span>
    <span className="text-emerald-400 text-xs font-semibold tracking-wider mt-1">Carregando...</span>
  </div>
);

const RouteLoadingFallback: React.FC = () => (
  <div className="w-full min-h-[400px] flex flex-col items-center justify-center p-8 text-center animate-in fade-in duration-200">
    <div className="w-10 h-10 rounded-full border-[3px] border-emerald-500/20 border-t-emerald-500 animate-spin mb-3" />
    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Carregando painel...</span>
  </div>
);

const checkIsAssinarUrl = (pathname: string, search: string, hash: string): boolean => {
  const parts = (pathname || '').toLowerCase().replace(/\\/g, '/').split('/').filter(Boolean);
  const hashClean = (hash || '').toLowerCase().replace(/^#\/?/, '');
  const hashParts = hashClean.split('?')[0].split('/').filter(Boolean);

  // A rota /parceiros pura é a Landing Page institucional de Franqueados (não o checkout)
  if (parts[0] === 'parceiros' && parts.length === 1) return false;
  if (hashParts[0] === 'parceiros' && hashParts.length === 1) return false;
  
  const isAssinarPath = 
    parts[0] === 'assinar' || 
    (parts[0] === 'parceiros' && parts[1] === 'assinar') ||
    hashParts[0] === 'assinar' ||
    (hashParts[0] === 'parceiros' && hashParts[1] === 'assinar');

  if (isAssinarPath) return true;

  try {
    const sParams = new URLSearchParams(search || '');
    const hasSearchRef = sParams.has('ref') || sParams.has('cupom') || sParams.has('coupon');
    if (hasSearchRef && (parts[0] === 'assinar' || (parts[0] === 'parceiros' && parts[1] === 'assinar'))) return true;

    if (hash && hash.includes('?')) {
      const hParams = new URLSearchParams(hash.split('?')[1]);
      const hasHashRef = hParams.has('ref') || hParams.has('cupom') || hParams.has('coupon');
      if (hasHashRef && (hashParts[0] === 'assinar' || (hashParts[0] === 'parceiros' && hashParts[1] === 'assinar'))) return true;
    }
  } catch { /* ignore */ }

  return false;
};

const isAppDomain = (): boolean => {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return host === 'app.hotelnozap.com.br' || host.startsWith('app.');
};

const isLpDomain = (): boolean => {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return host === 'lp.hotelnozap.com.br' || host.startsWith('lp.');
};

const isParceirosDomain = (): boolean => {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return host === 'parceiros.hotelnozap.com.br' || host.startsWith('parceiros.');
};

const isStandaloneMode = (): boolean => {
  if (typeof window === 'undefined') return false;
  const cap = (window as any).Capacitor;
  const isCapacitorNative = Boolean(
    cap && (typeof cap.isNativePlatform === 'function' ? cap.isNativePlatform() : true)
  );
  return (
    isCapacitorNative ||
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as any).standalone === true ||
    document.referrer.includes('android-app://') ||
    window.location.search.includes('mode=pwa')
  );
};

// Se estiver no aplicativo instalado (APK/PWA standalone) ou no próprio subdomínio app,
// NUNCA fazer redirecionamento de URL externa para não disparar a barra de navegação do Android
const shouldStayInternal = (): boolean => {
  return isAppDomain() || isStandaloneMode();
};

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<string>(() => {
    try {
      if (checkIsAssinarUrl(window.location.pathname, window.location.search, window.location.hash)) {
        if (typeof window !== 'undefined' && window.location.pathname === '/assinar') {
          window.history.replaceState({}, '', `/parceiros/assinar${window.location.search}${window.location.hash}`);
        }
        return 'assinar';
      }
      const parts = window.location.pathname.toLowerCase().split('/').filter(Boolean);

      // Redirecionamento client-side: /lp no domínio principal redireciona para lp.hotelnozap.com.br
      if (typeof window !== 'undefined') {
        const host = window.location.hostname.toLowerCase();
        const isMainDomain = host === 'hotelnozap.com.br' || host === 'www.hotelnozap.com.br';
        if (isMainDomain && parts[0] === 'lp') {
          const rest = parts.slice(1).join('/');
          const targetUrl = `https://lp.hotelnozap.com.br${rest ? '/' + rest : ''}${window.location.search}${window.location.hash}`;
          window.location.replace(targetUrl);
          return 'landingpage';
        }

        // Redirecionamento client-side: /parceiros puro no domínio principal redireciona para parceiros.hotelnozap.com.br
        if (isMainDomain && parts[0] === 'parceiros' && parts[1] !== 'assinar') {
          const rest = parts.slice(1).join('/');
          const targetUrl = `https://parceiros.hotelnozap.com.br${rest ? '/' + rest : ''}${window.location.search}${window.location.hash}`;
          window.location.replace(targetUrl);
          return 'landingpage-parceiros';
        }
      }

      if (parts[0] === 'privacidade') return 'privacidade';
      if (parts[0] === 'termos') return 'termos';
      if (parts[0] === 'empresa' || parts[0] === 'informacoes-empresa') return 'informacoes-empresa';
      if (parts[0] === 'quem-somos' || parts[0] === 'quemsomos') return 'quem-somos';
      if (parts[0] === 'fale-conosco' || parts[0] === 'faleconosco' || parts[0] === 'contato') return 'fale-conosco';
      if (parts[0] === 'camareira') return 'camareira';
      if (parts[0] === 'lpnovohotel' || (parts[0] === 'lp' && parts[1] === 'lpnovohotel')) return 'lp-novo-hotel';
      if (parts[0] === 'lp' || parts[0] === 'landingpage') return 'landingpage';
      if (parts[0] === 'checkout' || (parts[0] === 'parceiros' && parts[1] === 'checkout') || (parts[0] === 'parceiro' && parts[1] === 'checkout')) return 'checkout-parceiro';
      if (parts[0] === 'parceiros' && parts[1] !== 'assinar') return 'landingpage-parceiros';
      if (parts[0] === 'parceiro' || parts[0] === 'franquia') return 'landingpage-parceiros';
      if (parts[0] === 'assinar' || (parts[0] === 'parceiros' && parts[1] === 'assinar')) {
        if (typeof window !== 'undefined' && window.location.pathname === '/assinar') {
          window.history.replaceState({}, '', `/parceiros/assinar${window.location.search}${window.location.hash}`);
        }
        return 'assinar';
      }
      if (parts[0] === 'minhaconta') {
        const savedRole = localStorage.getItem('hotelnozap_user_role') || '';
        const savedEmail = localStorage.getItem('hotelnozap_user_email') || '';
        const roleLower = savedRole.toLowerCase();
        if (roleLower.includes('hospede') || roleLower.includes('hóspede') || !savedRole) {
          return 'minhaconta';
        }
        return (savedRole && savedEmail) ? 'perfil' : 'minhaconta';
      }
      // Rota raiz /:
      if (parts.length === 0) {
        if (isParceirosDomain()) {
          return 'landingpage-parceiros';
        }
        if (isLpDomain()) {
          return 'landingpage';
        }
        if (isAppDomain()) {
          const savedRole = localStorage.getItem('hotelnozap_user_role') || '';
          const savedEmail = localStorage.getItem('hotelnozap_user_email') || '';
          if (savedRole && savedEmail) {
            const roleLower = savedRole.toLowerCase();
            if (roleLower.includes('parceiro') || roleLower.includes('franqueado')) return 'portal-parceiro';
            if (roleLower.includes('camareira') || roleLower.includes('governanca')) return 'camareira';
            const isAdm = roleLower.includes('admin') || roleLower.includes('super');
            return isAdm ? 'admin-dashboard' : 'dashboard';
          }
          return 'catalogo-hoteis';
        }
        return 'catalogo-hoteis';
      }
      if (parts[0] === 'cidades' || parts[0] === 'cidade') {
        return 'catalogo-hoteis';
      }
      if (parts[0] === 'hoteis') {
        if (parts[1] === 'cardapio') return 'cardapio-hotel';
        return parts.length >= 2 ? 'pagina-hotel' : 'catalogo-hoteis';
      }
      if (parts[0] === 'hotel') return parts.length >= 3 ? 'detalhes-quarto' : 'pagina-hotel';
      if (parts[0] === 'cardapio') return 'cardapio-hotel';
      // /login ou /paineladmin → login (ou dashboard se já autenticado, ou /minhaconta se for hóspede, ou /camareira se for camareira)
      if (parts[0] === 'login' || parts[0] === 'paineladmin') {
        if (isAppDomain() && typeof window !== 'undefined' && window.location.pathname !== '/') {
          window.history.replaceState({}, '', '/');
        }
        const savedRole = localStorage.getItem('hotelnozap_user_role') || '';
        const savedEmail = localStorage.getItem('hotelnozap_user_email') || '';
        if (savedRole && savedEmail) {
          const roleLower = savedRole.toLowerCase();
          if (roleLower.includes('parceiro') || roleLower.includes('franqueado')) {
            return 'portal-parceiro';
          }
          if (roleLower.includes('hospede') || roleLower.includes('hóspede')) {
            window.history.replaceState({}, '', '/minhaconta');
            return 'minhaconta';
          }
          if (roleLower.includes('camareira') || roleLower.includes('governanca')) {
            window.history.replaceState({}, '', '/camareira');
            return 'camareira';
          }
          const isAdm = savedRole.toLowerCase().includes('admin') || savedRole.toLowerCase().includes('super');
          return isAdm ? 'admin-dashboard' : 'dashboard';
        }
        return 'login';
      }
      if (parts[0] === '404' || parts[0] === 'pagina-404') {
        return 'pagina-404';
      }
      // Qualquer outra rota não reconhecida vinda da URL
      if (parts.length > 0) {
        return 'pagina-404';
      }
    } catch { /* ignore */ }
    try {
      const savedRole = localStorage.getItem('hotelnozap_user_role') || '';
      const savedEmail = localStorage.getItem('hotelnozap_user_email') || '';
      if (savedRole && savedEmail) {
        const roleLower = savedRole.toLowerCase();
        if (roleLower.includes('parceiro') || roleLower.includes('franqueado')) return 'portal-parceiro';
        if (roleLower.includes('camareira') || roleLower.includes('governanca')) return 'camareira';
        const isAdm = roleLower.includes('admin') || roleLower.includes('super');
        return isAdm ? 'admin-dashboard' : 'dashboard';
      }
    } catch { /* ignore */ }
    return 'login';
  });
  const [restoringSession, setRestoringSession] = useState<boolean>(() => {
    try {
      // Se estiver em rota pública do catálogo de hotéis no site principal, nunca trava no splash screen
      if (typeof window !== 'undefined' && !isAppDomain()) {
        const parts = window.location.pathname.toLowerCase().split('/').filter(Boolean);
        if (parts.length === 0 || parts[0] === 'cidades' || parts[0] === 'cidade' || parts[0] === 'hoteis' || parts[0] === 'hotel') {
          return false;
        }
      }
      // Se houver credencial salva, valida em background
      const savedEmail = typeof window !== 'undefined' ? localStorage.getItem('hotelnozap_user_email') : null;
      return Boolean(savedEmail);
    } catch {
      return false;
    }
  });
  const [selectedHotelForPage, setSelectedHotelForPage] = useState<PublicHotel | null>(null);
  const [selectedQuartoForPage, setSelectedQuartoForPage] = useState<QuartoCadastrado | null>(null);

  // Modal de onboarding de permissões (Notificações e Localização) na primeira abertura
  const [isPermissionsModalOpen, setIsPermissionsModalOpen] = useState<boolean>(false);

  // Modal proativo de Reservas do Dia e Alertas de No-Show na abertura do sistema (Desktop e Mobile)
  const [isModalReservasDiaOpen, setIsModalReservasDiaOpen] = useState<boolean>(false);
  const [totalReservasDiaCount, setTotalReservasDiaCount] = useState<number>(0);

  // Modal de Alerta de Expiração de Plano (10 dias antes do vencimento com CTA)
  const [isModalAlertaExpiracaoOpen, setIsModalAlertaExpiracaoOpen] = useState<boolean>(false);

  useEffect(() => {
    // 1. Se já perguntou antes, nunca abre
    if (locationService.hasAskedPermissions()) return;

    // 2. Não exibir no painel de administração corporativa desktop (hotel / equipe)
    const isDesktopAdminArea = !isStandaloneMode() && (
      activeTab === 'dashboard' || 
      activeTab === 'admin-dashboard' || 
      activeTab === 'reservas' || 
      activeTab === 'mapa' || 
      activeTab === 'caixa' || 
      activeTab === 'login' ||
      activeTab === 'usuarios' ||
      activeTab === 'cadastro-hoteis' ||
      activeTab === 'parceiros' ||
      activeTab === 'planos'
    );

    if (isDesktopAdminArea) {
      locationService.markPermissionsAsAsked();
      return;
    }

    const timer = setTimeout(() => {
      setIsPermissionsModalOpen(true);
    }, 1500);
    return () => clearTimeout(timer);
  }, [activeTab]);

  // Atualiza dinamicamente a meta tag robots sem expor rotas privadas no robots.txt
  useEffect(() => {
    const privateTabs = new Set([
      'dashboard',
      'admin-dashboard',
      'reservas',
      'mapa',
      'caixa',
      'login',
      'usuarios',
      'cadastro-hoteis',
      'parceiros',
      'planos',
      'camareira',
      'minhaconta',
      'perfil',
      'portal-parceiro',
      'cadastro-novo-hotel',
      'checkout-parceiro',
    ]);
    const isAppSubdomain =
      typeof window !== 'undefined' && window.location.hostname === 'app.hotelnozap.com.br';
    const shouldNoIndex = isAppSubdomain || privateTabs.has(activeTab);
    let metaRobots = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    if (!metaRobots) {
      metaRobots = document.createElement('meta');
      metaRobots.name = 'robots';
      document.head.appendChild(metaRobots);
    }
    metaRobots.content = shouldNoIndex ? 'noindex, nofollow' : 'index, follow';
  }, [activeTab]);

  useEffect(() => {
    const handleLocationChange = () => {
      if (checkIsAssinarUrl(window.location.pathname, window.location.search, window.location.hash)) {
        if (typeof window !== 'undefined' && window.location.pathname === '/assinar') {
          window.history.replaceState({}, '', `/parceiros/assinar${window.location.search}${window.location.hash}`);
        }
        setActiveTab('assinar');
        return;
      }
      const parts = window.location.pathname.toLowerCase().split('/').filter(Boolean);
      if (parts[0] === 'privacidade') {
        setActiveTab('privacidade');
      } else if (parts[0] === 'termos') {
        setActiveTab('termos');
      } else if (parts[0] === 'empresa' || parts[0] === 'informacoes-empresa') {
        setActiveTab('informacoes-empresa');
      } else if (parts[0] === 'quem-somos' || parts[0] === 'quemsomos') {
        setActiveTab('quem-somos');
      } else if (parts[0] === 'fale-conosco' || parts[0] === 'faleconosco' || parts[0] === 'contato') {
        setActiveTab('fale-conosco');
      } else if (parts[0] === 'camareira') {
        setActiveTab('camareira');
      } else if (parts[0] === 'lp' && parts[1] === 'lpnovohotel') {
        setActiveTab('lp-novo-hotel');
      } else if (parts[0] === 'lp' || parts[0] === 'landingpage') {
        setActiveTab('landingpage');
      } else if (parts[0] === 'checkout' || (parts[0] === 'parceiros' && parts[1] === 'checkout') || (parts[0] === 'parceiro' && parts[1] === 'checkout')) {
        setActiveTab('checkout-parceiro');
      } else if (parts[0] === 'parceiros' && parts[1] !== 'assinar') {
        setActiveTab('landingpage-parceiros');
      } else if (parts[0] === 'parceiro' || parts[0] === 'franquia') {
        setActiveTab('landingpage-parceiros');
      } else if (parts[0] === 'assinar' || (parts[0] === 'parceiros' && parts[1] === 'assinar')) {
        if (typeof window !== 'undefined' && window.location.pathname === '/assinar') {
          window.history.replaceState({}, '', `/parceiros/assinar${window.location.search}${window.location.hash}`);
        }
        setActiveTab('assinar');
      } else if (parts[0] === 'paineladmin') {
        if (isAppDomain() && typeof window !== 'undefined' && window.location.pathname !== '/') {
          window.history.replaceState({}, '', '/');
        }
        const savedRole = localStorage.getItem('hotelnozap_user_role') || '';
        const roleLower = savedRole.toLowerCase();
        if (roleLower.includes('parceiro') || roleLower.includes('franqueado')) {
          setActiveTab(prev => prev === 'cadastro-novo-hotel' ? prev : 'portal-parceiro');
        } else if (roleLower.includes('hospede') || roleLower.includes('hóspede')) {
          window.history.replaceState({}, '', '/minhaconta');
          setActiveTab('minhaconta');
        } else {
          setActiveTab('login');
        }
      } else if (parts[0] === 'minhaconta') {
        const savedRole = localStorage.getItem('hotelnozap_user_role') || '';
        const savedEmail = localStorage.getItem('hotelnozap_user_email') || '';
        const roleLower = savedRole.toLowerCase();
        if (roleLower.includes('hospede') || roleLower.includes('hóspede') || !savedRole) {
          setActiveTab('minhaconta');
        } else {
          setActiveTab((savedRole && savedEmail) ? 'perfil' : 'minhaconta');
        }
      } else if (parts.length === 0) {
        if (isParceirosDomain()) {
          setActiveTab('landingpage-parceiros');
        } else if (isLpDomain()) {
          setActiveTab('landingpage');
        } else if (isAppDomain()) {
          const savedRole = localStorage.getItem('hotelnozap_user_role') || '';
          const savedEmail = localStorage.getItem('hotelnozap_user_email') || '';
          if (savedRole && savedEmail) {
            const roleLower = savedRole.toLowerCase();
            if (roleLower.includes('parceiro') || roleLower.includes('franqueado')) {
              const savedTab = localStorage.getItem('hotelnozap_active_tab');
              const curH = currentHotelService.getCurrentHotel();
              const isCurDemo = Boolean(curH && (curH.is_demo || (curH as any).isDemo || (curH.notes || '').includes('[DEMO_PARCEIRO') || curH.id?.startsWith('demo_')));
              if (savedTab === 'dashboard' && isCurDemo) {
                setActiveTab('dashboard');
              } else {
                setActiveTab(prev => prev === 'cadastro-novo-hotel' ? prev : 'portal-parceiro');
              }
            } else if (roleLower.includes('camareira') || roleLower.includes('governanca')) {
              setActiveTab('camareira');
            } else {
              const isAdm = roleLower.includes('admin') || roleLower.includes('super');
              setActiveTab(isAdm ? 'admin-dashboard' : 'dashboard');
            }
          } else {
            setActiveTab('login');
          }
        } else {
          setActiveTab('catalogo-hoteis');
        }
      } else if (parts[0] === 'cidades' || parts[0] === 'cidade') {
        setActiveTab('catalogo-hoteis');
      } else if (parts[0] === 'hoteis') {
        if (parts[1] === 'cardapio') {
          setActiveTab('cardapio-hotel');
        } else if (parts.length >= 2) {
          setActiveTab('pagina-hotel');
        } else {
          setActiveTab('catalogo-hoteis');
        }
      } else if (parts[0] === 'hotel') {
        if (parts.length >= 2 && Boolean(parts[2])) {
          setActiveTab('detalhes-quarto');
        } else {
          setActiveTab('pagina-hotel');
        }
      } else if (parts[0] === 'cardapio') {
        setActiveTab('cardapio-hotel');
      } else if (parts[0] === 'login') {
        if (isAppDomain() && typeof window !== 'undefined' && window.location.pathname !== '/') {
          window.history.replaceState({}, '', '/');
        }
        setActiveTab('login');
      } else if (parts[0] === '404' || parts[0] === 'pagina-404') {
        setActiveTab('pagina-404');
      } else if (parts.length > 0) {
        setActiveTab('pagina-404');
      }
    };

    handleLocationChange();
    window.addEventListener('popstate', handleLocationChange);
    return () => window.removeEventListener('popstate', handleLocationChange);
  }, []);

  // ── Atualização Dinâmica do Título da Aba do Navegador ──
  useEffect(() => {
    switch (activeTab) {
      case 'catalogo-hoteis':
        document.title = 'Sistema de Gestão Hoteleira';
        break;
      case 'login':
        document.title = 'Painel Administrativo';
        break;
      case 'minhaconta':
      case 'perfil':
      case 'historico-pedidos-hospede':
      case 'minhas-reservas-hospede':
      case 'area-hospede':
        document.title = 'Minha Conta';
        break;
      case 'camareira':
        document.title = 'Minha Conta';
        break;
      case 'governanca':
        document.title = 'Controle de Limpeza';
        break;
      case 'lavanderia':
        document.title = 'Lavanderia de Hóspedes';
        break;
      case 'quem-somos':
        document.title = 'Quem Somos';
        break;
      case 'fale-conosco':
        document.title = 'Fale Conosco';
        break;
      case 'privacidade':
        document.title = 'Política de Privacidade';
        break;
      case 'termos':
        document.title = 'Termos de Uso';
        break;
      case 'informacoes-empresa':
        document.title = 'Informações da Empresa';
        break;
      case 'landingpage':
        document.title = 'Hotel no Zap - Sistema de Gestão Hoteleira';
        break;
      case 'landingpage-parceiros':
        document.title = 'Hotel no Zap - Franquia e Licenciamento';
        break;
      case 'checkout-parceiro':
        document.title = 'Checkout Oficial - Franquia Hotel no Zap';
        break;
      case 'portal-parceiro':
        document.title = 'Portal do Parceiro - Hotel no Zap';
        break;
      case 'lp-novo-hotel':
        document.title = 'Cadastre seu Hotel';
        break;
      case 'assinar':
        document.title = 'Planos e Assinatura';
        break;
      case 'pagina-hotel':
      case 'detalhes-quarto':
        // PaginaHotel e DetalhesQuarto definem seus próprios títulos com o nome do hotel
        break;
      case 'pagina-404':
        document.title = '404 - Página Não Encontrada | Hotel no Zap';
        break;
      default:
        // Qualquer aba da área administrativa (dashboard, hoteis, parceiros, etc.)
        document.title = 'Painel Administrativo';
        break;
    }
  }, [activeTab]);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isProdutosSubmenuOpen, setIsProdutosSubmenuOpen] = useState(false);
  const [isConfigSubmenuOpen, setIsConfigSubmenuOpen] = useState(false);
  const [isAdminConfigSubmenuOpen, setIsAdminConfigSubmenuOpen] = useState(false);
  const [adminParametrosTab, setAdminParametrosTab] = useState<'integracoes' | 'templates' | 'regras' | 'retencao' | 'diagnostico' | 'marketing'>('integracoes');

  // Inicialização de tags de rastreamento (Meta Pixel, Google Metatags, GA4, reCAPTCHA)
  useEffect(() => {
    const cleanupTracking = trackingService.initTracking();
    return () => {
      cleanupTracking();
    };
  }, []);

  // Usuário e Perfis Autenticados
  const [currentUserRole, setCurrentUserRole] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('hotelnozap_user_role');
      if (saved) return saved;
    } catch { /* ignore */ }
    return '';
  });

  const [currentUserName, setCurrentUserName] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('hotelnozap_user_name');
      if (saved && saved.trim()) return saved.trim();
    } catch { /* ignore */ }
    return 'Everaldo Souza';
  });

  const userInitials = (() => {
    const parts = (currentUserName || 'Everaldo Souza').trim().split(/\s+/);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return (parts[0]?.[0] || 'E').toUpperCase();
  })();

  useEffect(() => {
    const handleRoleChanged = (e: any) => {
      if (e?.detail) {
        setCurrentUserRole(e.detail);
      } else {
        const saved = localStorage.getItem('hotelnozap_user_role');
        if (saved) setCurrentUserRole(saved);
      }
      try {
        const savedName = localStorage.getItem('hotelnozap_user_name');
        if (savedName && savedName.trim()) setCurrentUserName(savedName.trim());
      } catch { /* ignore */ }
    };
    window.addEventListener('user_role_changed', handleRoleChanged);
    window.addEventListener('storage', handleRoleChanged);
    return () => {
      window.removeEventListener('user_role_changed', handleRoleChanged);
      window.removeEventListener('storage', handleRoleChanged);
    };
  }, []);

  // Modal Multitelas / Alternador de Ambientes
  const [isModalAmbientesOpen, setIsModalAmbientesOpen] = useState(false);
  const [userCadastros, setUserCadastros] = useState<{ temHospede: boolean; temParceiro: boolean; temHotel: boolean }>({
    temHospede: false,
    temParceiro: false,
    temHotel: false
  });

  useEffect(() => {
    const handleOpenAmbientes = () => setIsModalAmbientesOpen(true);
    window.addEventListener('abrir_modal_ambientes', handleOpenAmbientes);
    return () => window.removeEventListener('abrir_modal_ambientes', handleOpenAmbientes);
  }, []);

  useEffect(() => {
    let cancel = false;
    const checkCadastros = async () => {
      try {
        const email = (localStorage.getItem('hotelnozap_user_email') || '').trim().toLowerCase();
        if (!email) return;

        const [resHosp, resParc, resHotel] = await Promise.allSettled([
          supabase.from('hospedes').select('id').ilike('email', email).limit(1),
          supabase.from('parceiros').select('id').ilike('email', email).limit(1),
          supabase.from('hoteis').select('id').or(`manager_email.ilike.${email},login_email.ilike.${email}`).limit(1)
        ]);

        if (cancel) return;

        setUserCadastros({
          temHospede: resHosp.status === 'fulfilled' && !!(resHosp.value.data && resHosp.value.data.length > 0),
          temParceiro: resParc.status === 'fulfilled' && !!(resParc.value.data && resParc.value.data.length > 0),
          temHotel: resHotel.status === 'fulfilled' && !!(resHotel.value.data && resHotel.value.data.length > 0)
        });
      } catch (err) {
        console.warn('Erro ao verificar cadastros:', err);
      }
    };
    checkCadastros();
    window.addEventListener('user_role_changed', checkCadastros);
    return () => {
      cancel = true;
      window.removeEventListener('user_role_changed', checkCadastros);
    };
  }, []);

  // Hotel Demo do parceiro (quando logado como parceiro/franqueado)
  const [partnerDemoInfo, setPartnerDemoInfo] = useState<{ id: string; name: string; full: any } | null>(() => {
    try {
      const storedEmail = (localStorage.getItem('hotelnozap_user_email') || '').trim().toLowerCase();
      const storedId = localStorage.getItem('hotelnozap_user_id') || '';
      const cachedActive = localStorage.getItem('hotelnozap_partner_demo_active');
      if (cachedActive) {
        const parsed = JSON.parse(cachedActive);
        if (parsed?.id) return { id: parsed.id, name: parsed.name, full: parsed };
      }
      if (storedEmail) {
        const cachedEmail = localStorage.getItem(`hotelnozap_partner_demo_${storedEmail}`);
        if (cachedEmail) {
          const parsed = JSON.parse(cachedEmail);
          if (parsed?.id) return { id: parsed.id, name: parsed.name, full: parsed };
        }
      }
      if (storedId) {
        const cachedId = localStorage.getItem(`hotelnozap_partner_demo_${storedId}`);
        if (cachedId) {
          const parsed = JSON.parse(cachedId);
          if (parsed?.id) return { id: parsed.id, name: parsed.name, full: parsed };
        }
      }
      const cur = currentHotelService.getCurrentHotel();
      if (cur && (cur.is_demo || (cur as any).isDemo || (cur.notes || '').includes('[DEMO_PARCEIRO') || cur.id?.startsWith('demo_'))) {
        return { id: cur.id, name: cur.name, full: cur };
      }
    } catch {}
    return null;
  });

  useEffect(() => {
    let cancel = false;
    const carregarDemo = async () => {
      try {
        const roleLower = (currentUserRole || localStorage.getItem('hotelnozap_user_role') || '').toLowerCase().trim();
        const storedEmail = (localStorage.getItem('hotelnozap_user_email') || '').trim().toLowerCase();
        const storedId = localStorage.getItem('hotelnozap_user_id') || '';
        if (roleLower.includes('parceiro') || roleLower.includes('franqueado')) {
          const demo = await partnerDemoHotelService.buscarHotelDemo(storedId, storedEmail, (localStorage.getItem('hotelnozap_user_name') || '').trim());
          if (!cancel) {
            if (demo && demo.id) {
              setPartnerDemoInfo({ id: demo.id, name: demo.name, full: demo });
              localStorage.setItem('hotelnozap_partner_demo_active', JSON.stringify(demo));
            } else {
              setPartnerDemoInfo(null);
              localStorage.removeItem('hotelnozap_partner_demo_active');
            }
          }
        }
      } catch (err) {
        console.warn('Aviso ao carregar hotel demo no App:', err);
      }
    };
    carregarDemo();

    const handleDemoUpdated = (e: any) => {
      const demo = e?.detail;
      if (demo && demo.id) {
        setPartnerDemoInfo({ id: demo.id, name: demo.name, full: demo });
        localStorage.setItem('hotelnozap_partner_demo_active', JSON.stringify(demo));
      } else {
        setPartnerDemoInfo(null);
        localStorage.removeItem('hotelnozap_partner_demo_active');
      }
    };
    const handleHotelDeletado = (e: any) => {
      const deletedId = e?.detail?.id;
      setPartnerDemoInfo(prev => {
        if (prev && (!deletedId || prev.id === deletedId)) {
          localStorage.removeItem('hotelnozap_partner_demo_active');
          return null;
        }
        return prev;
      });
    };
    window.addEventListener('partner_demo_hotel_updated', handleDemoUpdated);
    window.addEventListener('hotel_deletado', handleHotelDeletado);
    return () => {
      cancel = true;
      window.removeEventListener('partner_demo_hotel_updated', handleDemoUpdated);
      window.removeEventListener('hotel_deletado', handleHotelDeletado);
    };
  }, [currentUserRole]);

  const handleAlternarAmbiente = (ambiente: TipoAmbiente) => {
    const roleLowerCurrent = (currentUserRole || localStorage.getItem('hotelnozap_user_role') || '').toLowerCase().trim();
    const isMasterAdminCurrent = (
      roleLowerCurrent === 'admin' ||
      roleLowerCurrent === 'administrador' ||
      roleLowerCurrent === 'superadmin' ||
      roleLowerCurrent === 'master'
    ) && !roleLowerCurrent.includes('parceiro') && !roleLowerCurrent.includes('hospede');
    const isParceiroCurrent = (roleLowerCurrent.includes('parceiro') || roleLowerCurrent.includes('franqueado')) && !isMasterAdminCurrent;

    switch (ambiente) {
      case 'hotel':
        if (isParceiroCurrent) {
          const demoObj = partnerDemoInfo?.full || (() => {
            try {
              const cur = currentHotelService.getCurrentHotel();
              if (cur && (cur.is_demo || (cur as any).isDemo || (cur.notes || '').includes('[DEMO_PARCEIRO'))) return cur;
              const cached = localStorage.getItem('hotelnozap_partner_demo_active');
              if (cached) return JSON.parse(cached);
            } catch {}
            return null;
          })();

          if (demoObj && demoObj.id) {
            const freshActive: HotelAtivo = {
              id: demoObj.id,
              name: demoObj.name,
              category: demoObj.category || 'Hotel Urbano',
              cityUf: demoObj.cityUf || `${demoObj.city || ''} - ${demoObj.uf || ''}`,
              cnpj: demoObj.cnpj || '',
              status: demoObj.status || 'ativo',
              imageUrl: demoObj.imageUrl || '',
              is_demo: true,
              isDemo: true,
              notes: demoObj.notes || '[DEMO_PARCEIRO]'
            };
            currentHotelService.setCurrentHotel(freshActive);
            setActiveHotel(freshActive);
            localStorage.setItem('hotelnozap_current_hotel', JSON.stringify(freshActive));
            localStorage.setItem('hotelnozap_hotel_atual', JSON.stringify({ id: freshActive.id, name: freshActive.name }));
            localStorage.setItem('hotelnozap_active_tab', 'dashboard');
            setActiveTab('dashboard');
          } else {
            alert('Você ainda não cadastrou seu Hotel Demo. No Portal do Parceiro, clique em "Cadastrar Meu Hotel" no topo.');
          }
        } else if (isMasterAdminCurrent || !roleLowerCurrent.includes('hospede') || userCadastros.temHotel) {
          setActiveTab('dashboard');
        } else {
          alert('Acesso restrito: seu perfil não possui hotel cadastrado.');
        }
        break;
      case 'parceiro':
        if (isParceiroCurrent || isMasterAdminCurrent || userCadastros.temParceiro) {
          setActiveTab(prev => prev === 'cadastro-novo-hotel' ? prev : 'portal-parceiro');
        } else {
          alert('Acesso restrito ao Portal do Parceiro.');
        }
        break;
      case 'hospede':
        setActiveTab('minhaconta');
        break;
      case 'master':
        if (isMasterAdminCurrent) {
          setActiveTab('admin-dashboard');
        } else {
          alert('Acesso restrito ao Super Administrador Master.');
        }
        break;
      case 'catalogo':
        setActiveTab('catalogo-hoteis');
        break;
    }
  };

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [autoLogoutEnabled, setAutoLogoutEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('hotelnozap_auto_logout_enabled') === 'true';
    } catch {
      return false;
    }
  });
  const [autoLogoutDuration, setAutoLogoutDuration] = useState<'8h' | '30m'>(() => {
    try {
      const saved = localStorage.getItem('hotelnozap_auto_logout_duration');
      return saved === '30m' ? '30m' : '8h';
    } catch {
      return '8h';
    }
  });
  const [isInactivityConfigModalOpen, setIsInactivityConfigModalOpen] = useState(false);
  const [partnerToEdit, setPartnerToEdit] = useState<Partner | null>(null);
  const [preselectedPartner, setPreselectedPartner] = useState<Partner | null>(null);
  const [hotelToEdit, setHotelToEdit] = useState<Hotel | null>(null);
  const [userToEdit, setUserToEdit] = useState<Usuario | null>(null);
  const [tipoUsuarioToEdit, setTipoUsuarioToEdit] = useState<TipoUsuarioDB | null>(null);
  const [categoriaToEdit, setCategoriaToEdit] = useState<CategoriaQuartoData | null>(null);
  const [categoriaHotelToEdit, setCategoriaHotelToEdit] = useState<CategoriaHotelData | null>(null);
  const [itemToEdit, setItemToEdit] = useState<RoomItemData | null>(null);
  const [tipoQuartoToEdit, setTipoQuartoToEdit] = useState<RoomTypeData | null>(null);
  const [planToEdit, setPlanToEdit] = useState<Plano | null>(null);
  const [quartoToEdit, setQuartoToEdit] = useState<EditingQuartoData | null>(null);
  const [quartoToClone, setQuartoToClone] = useState<EditingQuartoData | null>(null);
  const [cupomToEdit, setCupomToEdit] = useState<CupomDesconto | null>(null);
  const [activeHotel, setActiveHotel] = useState<HotelAtivo>(() => currentHotelService.getCurrentHotel());
  const [globalWhatsappCount, setGlobalWhatsappCount] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('hotelnozap_admin_wa_count');
      return saved ? parseInt(saved, 10) : 1;
    } catch {
      return 1;
    }
  });

  // Limpeza imediata de resíduos de autoresponder / alertas falsos de boas-vindas no localStorage
  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        // 1. Desativa flags antigas de auto-boas-vindas
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith('hotelnozap_automacoes_hotel_')) {
            const raw = localStorage.getItem(k);
            if (raw) {
              const parsed = JSON.parse(raw);
              if (parsed.auto_boas_vindas) {
                parsed.auto_boas_vindas = false;
                localStorage.setItem(k, JSON.stringify(parsed));
              }
            }
          }
        }

        // 2. Remove resíduos de atendimentos simulados
        localStorage.removeItem('hotel_notificacoes_atendimentos');

        // 3. Purgar hotel_notificacoes_pedidos de qualquer falso alerta residual
        const rawPedidos = localStorage.getItem('hotel_notificacoes_pedidos');
        if (rawPedidos) {
          const pedidos = JSON.parse(rawPedidos);
          if (Array.isArray(pedidos)) {
            const limpos = pedidos.filter((p: any) => {
              const txt = `${p.itemNome || ''} ${p.observacoes || ''} ${p.message || ''} ${p.title || ''}`.toLowerCase();
              return !txt.includes('boas-vindas') && !txt.includes('boas vindas') && !txt.includes('atendimento whatsapp') && !txt.includes('everaldo souza');
            });
            localStorage.setItem('hotel_notificacoes_pedidos', JSON.stringify(limpos));
          }
        }
      }
    } catch {}
  }, []);

  // Inicializa o monitoramento global de check-out automático às 07:00 e no-show (tolerância de 1h)
  useEffect(() => {
    const cleanupCheckout = autoCheckoutService.iniciarMonitoramentoGlobal();
    const cleanupNoShow = autoNoShowService.iniciarMonitoramentoGlobal();

    // Checagem para abertura proativa do Modal de Reservas do Dia no Desktop e Mobile
    // Regra estrita: nunca exibir para o Administrador, somente para perfis de Hotel, Gerente e Recepção
    const checkAberturaModal = async () => {
      try {
        const savedRole = (typeof localStorage !== 'undefined' ? (localStorage.getItem('hotelnozap_user_role') || '') : '').toLowerCase();
        const isAdmin = 
          savedRole === 'admin' ||
          savedRole === 'administrador' ||
          savedRole === 'superadmin' ||
          savedRole === 'super admin' ||
          savedRole === 'master' ||
          savedRole.startsWith('admin') ||
          savedRole.startsWith('super');

        const isPermittedRole = !isAdmin && (
          savedRole.includes('hotel') ||
          savedRole.includes('gerente') ||
          savedRole.includes('recep')
        );

        if (!isPermittedRole) return;

        const cur = currentHotelService.getCurrentHotel();
        if (!cur?.id) return;

        const resumo = await autoNoShowService.obterResumoReservasDoDia(cur.id);
        setTotalReservasDiaCount(resumo.totalPendencias);

        // Abre o modal sempre que a tela for carregada e houver pendências do dia
        if (resumo.totalPendencias > 0) {
          setIsModalReservasDiaOpen(true);
        }
      } catch (e) {
        console.warn('Aviso ao checar abertura do modal de reservas:', e);
      }
    };

    const timerAbertura = setTimeout(checkAberturaModal, 1500);

    const handleRecheckContador = () => {
      const cur = currentHotelService.getCurrentHotel();
      if (cur?.id) {
        autoNoShowService.obterResumoReservasDoDia(cur.id)
          .then(r => setTotalReservasDiaCount(r.totalPendencias))
          .catch(() => {});
      }
    };

    window.addEventListener('hotel_reserva_noshow', handleRecheckContador);
    window.addEventListener('hotel_reserva_modificada', handleRecheckContador);

    return () => {
      cleanupCheckout();
      cleanupNoShow();
      clearTimeout(timerAbertura);
      window.removeEventListener('hotel_reserva_noshow', handleRecheckContador);
      window.removeEventListener('hotel_reserva_modificada', handleRecheckContador);
    };
  }, [activeHotel.id]);

  useEffect(() => {
    evolutionApiService.fetchInstances().then((list) => {
      if (list && Array.isArray(list)) {
        setGlobalWhatsappCount(list.length);
        localStorage.setItem('hotelnozap_admin_wa_count', String(list.length));
      }
    }).catch(() => {});
  }, []);

  // Sincronização e registro automático de Push Nativo no App instalado (APK/PWA)
  useEffect(() => {
    if (typeof window !== 'undefined' && isPushSupported()) {
      if (Notification.permission === 'granted' || isAppInstalled()) {
        nativePushService.subscribeUser(activeHotel?.id).then((res) => {
          if (res.success) {
            console.log('[NativePush] Dispositivo registrado com sucesso no banco!');
          }
        }).catch((err) => {
          console.warn('[NativePush] Falha na auto-sincronizacao:', err);
        });
      }
    }
  }, [activeHotel?.id]);

  useEffect(() => {
    const syncActiveHotel = async () => {
      try {
        const current = currentHotelService.getCurrentHotel();
        const isCurrentDemo = Boolean(
          current && (
            current.is_demo || 
            (current as any).isDemo || 
            (current.notes || '').includes('[DEMO_PARCEIRO') || 
            current.id?.startsWith('demo_')
          )
        );
        if (isCurrentDemo) {
          setActiveHotel(current);
          return;
        }

        const dbHoteis = await hoteisService.getHoteis();
        if (dbHoteis && dbHoteis.length > 0) {
          const matched = dbHoteis.find(h => h.id === current.id) || dbHoteis[0];
          if (matched) {
            const freshActive: HotelAtivo = {
              id: matched.id,
              name: matched.name,
              category: matched.category,
              cityUf: matched.cityUf,
              cnpj: matched.cnpj,
              status: matched.status,
              imageUrl: matched.imageUrl,
              plan: matched.plan,
              managerName: matched.managerName,
              managerEmail: matched.managerEmail,
              managerPhone: matched.managerPhone,
              managerCpf: matched.managerCpf,
              loginEmail: matched.loginEmail,
              whatsapp: matched.whatsapp,
              notes: (matched as any).notes || (matched as any).observacoes,
              isImportedFromGoogle: (matched as any).isImportedFromGoogle
            };
            currentHotelService.setCurrentHotel(freshActive);
            setActiveHotel(freshActive);
            return;
          }
        }
        setActiveHotel(current);
      } catch {
        setActiveHotel(currentHotelService.getCurrentHotel());
      }
    };

    syncActiveHotel();

    const handleHotelChanged = (e: any) => {
      const nextH = e.detail || currentHotelService.getCurrentHotel();
      setActiveHotel(prev => {
        if (prev?.id === nextH?.id && prev?.name === nextH?.name) {
          return prev;
        }
        return nextH;
      });
    };

    const handleCreditosChanged = () => {
      syncActiveHotel();
    };

    window.addEventListener('hotel_changed', handleHotelChanged);
    window.addEventListener('hotel_novo_hotel', syncActiveHotel);
    window.addEventListener('hotel_creditos_changed', handleCreditosChanged);

    return () => {
      window.removeEventListener('hotel_changed', handleHotelChanged);
      window.removeEventListener('hotel_novo_hotel', syncActiveHotel);
      window.removeEventListener('hotel_creditos_changed', handleCreditosChanged);
    };
  }, []);

  const hotelNomeFantasia = activeHotel?.name || 'Hotel no Zap';
  const hotelSubtitle = activeHotel?.cityUf 
    ? activeHotel.cityUf 
    : (hotelNomeFantasia.toLowerCase() === 'hotel no zap' ? 'Hotel Ativo' : 'Hotel no Zap');



  const handleLogout = async () => {
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch { /* ignore */ }
    try {
      localStorage.removeItem('hotelnozap_user_role');
      localStorage.removeItem('hotelnozap_user_email');
      localStorage.removeItem('hotelnozap_user_name');
      localStorage.removeItem('hotelnozap_current_user');
      localStorage.removeItem('hotelnozap_user_id');
      localStorage.removeItem('hotelnozap_user_cargo');
      localStorage.removeItem('hotelnozap_hotel_atual');
      localStorage.removeItem('hotelnozap_last_authenticated_at');
      localStorage.removeItem('hotelnozap_last_active_timestamp');
      sessionStorage.clear();
    } catch { /* ignore */ }
    setCurrentUserRole('');
    setIsUserMenuOpen(false);
    setIsMobileMenuOpen(false);

    // Redireciona sempre para a página Home (/)
    const isAppSubdomain = typeof window !== 'undefined' && window.location.hostname === 'app.hotelnozap.com.br';
    if (isAppSubdomain && !isStandaloneMode()) {
      window.location.href = 'https://hotelnozap.com.br/';
    } else {
      window.location.href = '/';
    }
  };

  const handleSalvarConfiguracaoInatividade = (enabled: boolean, duration: '8h' | '30m') => {
    setAutoLogoutEnabled(enabled);
    setAutoLogoutDuration(duration);
    try {
      localStorage.setItem('hotelnozap_auto_logout_enabled', enabled ? 'true' : 'false');
      localStorage.setItem('hotelnozap_auto_logout_duration', duration);
      localStorage.setItem('hotelnozap_last_active_timestamp', String(Date.now()));
    } catch {}
    setIsInactivityConfigModalOpen(false);
  };

  // =========================================================================
  //  CONTROLE DE INATIVIDADE (CONFIGURÁVEL: 8 HORAS TURNO, 30 MINUTOS OU 24H)
  //  1. Se autoLogoutEnabled === false: Permanece ativo 24h sem deslogar (ideal para recepção ouvir alertas)
  //  2. Se autoLogoutEnabled === true: Encerra após 8 horas ou 30 minutos de inatividade real
  //  3. Monitora eventos do usuário (mousemove throttled, click, keydown, scroll, touch)
  //  4. Sincroniza via localStorage para suportar múltiplas abas abertas simultâneas
  //  5. Valida no retorno de foco / visibilidade (ex: fechar notebook ou trocar de janela)
  // =========================================================================
  const STORAGE_KEY_LAST_ACTIVITY = 'hotelnozap_last_active_timestamp';
  const lastActivityRef = useRef<number>(Date.now());

  useEffect(() => {
    // Se não houver usuário ou se o logout por inatividade estiver desativado (Modo Recepção 24h), não desloga
    if (!currentUserRole || !autoLogoutEnabled) return;

    const timeoutMs = autoLogoutDuration === '30m' 
      ? 30 * 60 * 1000 // 30 minutos
      : 8 * 60 * 60 * 1000; // 8 horas (Turno de Trabalho)

    const inicial = Date.now();
    try {
      const saved = localStorage.getItem(STORAGE_KEY_LAST_ACTIVITY);
      if (saved) {
        const parsed = parseInt(saved, 10);
        if (!isNaN(parsed)) {
          // Se ao carregar ou trocar de aba já tiver passado do limite configurado, desloga imediatamente
          if (inicial - parsed >= timeoutMs) {
            console.warn(`[Segurança] Sessão expirada por inatividade (${autoLogoutDuration}) ao verificar.`);
            try {
              localStorage.setItem('hotelnozap_session_expired_reason', `inactivity_${autoLogoutDuration}`);
            } catch {}
            handleLogout();
            return;
          }
          lastActivityRef.current = parsed;
        }
      } else {
        localStorage.setItem(STORAGE_KEY_LAST_ACTIVITY, String(inicial));
        lastActivityRef.current = inicial;
      }
    } catch {
      lastActivityRef.current = inicial;
    }

    let lastRecorded = 0;
    const registrarAtividade = () => {
      const now = Date.now();
      // Throttling de 3 segundos para economizar processamento
      if (now - lastRecorded > 3000) {
        lastRecorded = now;
        lastActivityRef.current = now;
        try {
          localStorage.setItem(STORAGE_KEY_LAST_ACTIVITY, String(now));
        } catch {}
      }
    };

    const verificarInatividade = () => {
      const now = Date.now();
      let last = lastActivityRef.current;
      try {
        const saved = localStorage.getItem(STORAGE_KEY_LAST_ACTIVITY);
        if (saved) {
          const parsed = parseInt(saved, 10);
          if (!isNaN(parsed)) last = Math.max(last, parsed);
        }
      } catch {}

      if (now - last >= timeoutMs) {
        console.warn(`[Segurança] Limite de inatividade (${autoLogoutDuration}) atingido. Deslogando com segurança...`);
        try {
          localStorage.setItem('hotelnozap_session_expired_reason', `inactivity_${autoLogoutDuration}`);
        } catch {}
        handleLogout();
      }
    };

    // Sincronização entre abas: se outra aba registrou atividade recente, sincroniza
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY_LAST_ACTIVITY && e.newValue) {
        const val = parseInt(e.newValue, 10);
        if (!isNaN(val)) {
          lastActivityRef.current = Math.max(lastActivityRef.current, val);
        }
      }
    };

    const userEvents = ['mousedown', 'keydown', 'touchstart', 'scroll', 'click'];
    userEvents.forEach(evt => window.addEventListener(evt, registrarAtividade, { passive: true }));
    window.addEventListener('mousemove', registrarAtividade, { passive: true });
    window.addEventListener('storage', handleStorageChange);

    // Valida imediatamente ao voltar para a aba ou desbloquear a tela do computador
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        verificarInatividade();
      }
    };
    window.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', verificarInatividade);

    // Checagem periódica a cada 15 segundos
    const intervalTimer = setInterval(verificarInatividade, 15000);

    return () => {
      userEvents.forEach(evt => window.removeEventListener(evt, registrarAtividade));
      window.removeEventListener('mousemove', registrarAtividade);
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', verificarInatividade);
      clearInterval(intervalTimer);
    };
  }, [currentUserRole, autoLogoutEnabled, autoLogoutDuration]);

  // ================================================================
  //  MANTÉM SESSÃO APÓS F5 / HOT RELOAD / NOVAS ABAS
  //  1. Restaura sessão do Supabase Auth no boot do SPA
  //  2. Restaura os dados complementares (perfil nome/role) do DB
  //  3. Ouve mudanças de sessão globalmente (refresh / logout remoto)
  //  4. Só vai para o Login quando NÃO houver sessão em lugar nenhum
  // ================================================================
  useEffect(() => {
    let disposed = false;

    const restaurarDadosUsuario = async (authUser: any) => {
      const authEmail = (authUser?.email || '').trim().toLowerCase();
      if (!authEmail) return;
      try {
        const { data: dbUser } = await supabase
          .from('usuarios')
          .select('id, nome, email, perfil, status, cargo, hotel_id, url_avatar')
          .ilike('email', authEmail)
          .maybeSingle();

        // =========================================================================
        // REGRA DE SEGURANÇA ESTRITA (P0):
        // Se o usuário não existir na tabela usuarios e não for everaldozs@gmail.com,
        // revoga a sessão imediatamente.
        // =========================================================================
        if (!dbUser && authEmail !== 'everaldozs@gmail.com') {
          console.warn('Sessão revogada: usuário ausente na tabela usuarios:', authEmail);
          try {
            await supabase.auth.signOut({ scope: 'local' });
          } catch {}
          localStorage.removeItem('hotelnozap_user_role');
          localStorage.removeItem('hotelnozap_user_email');
          localStorage.removeItem('hotelnozap_user_name');
          localStorage.removeItem('hotelnozap_hotel_atual');
          localStorage.removeItem('hotelnozap_last_authenticated_at');
          if (!disposed) {
            setCurrentUserRole('');
            setActiveTab('login');
          }
          return;
        }

        let role = '';
        if (authEmail === 'everaldozs@gmail.com') {
          role = (dbUser?.perfil || 'Super Admin').trim();
        } else {
          role = (dbUser?.perfil || dbUser?.cargo || '').trim();
          if (role.toLowerCase().includes('gerente')) {
            role = 'Hotel';
          }
        }

        if (!role && authEmail !== 'everaldozs@gmail.com') {
          try { await supabase.auth.signOut({ scope: 'local' }); } catch {}
          localStorage.removeItem('hotelnozap_user_role');
          localStorage.removeItem('hotelnozap_user_email');
          localStorage.removeItem('hotelnozap_user_name');
          localStorage.removeItem('hotelnozap_hotel_atual');
          if (!disposed) {
            setCurrentUserRole('');
            setActiveTab('login');
          }
          return;
        }
        const name = (dbUser?.nome || authEmail.split('@')[0] || 'Usuário').trim();
        localStorage.setItem('hotelnozap_user_role', role);
        localStorage.setItem('hotelnozap_user_email', authEmail);
        localStorage.setItem('hotelnozap_user_name', name);
        if (dbUser?.cargo) localStorage.setItem('hotelnozap_user_cargo', dbUser.cargo);
        localStorage.setItem('hotelnozap_last_authenticated_at', new Date().toISOString());
        usuariosService.registrarUltimoAcesso(authEmail);
        if (!disposed) {
          setCurrentUserRole(role);
          window.dispatchEvent(new CustomEvent('user_role_changed', { detail: role }));
        }

        // Se o usuário possui um hotel_id vinculado, sincroniza imediatamente com este hotel
        if (dbUser?.hotel_id) {
          const { data: hotelData } = await supabase
            .from('hoteis')
            .select('*')
            .eq('id', dbUser.hotel_id)
            .maybeSingle();
          if (hotelData && !disposed) {
            const freshActive: HotelAtivo = {
              id: hotelData.id,
              name: hotelData.nome || hotelData.name || 'Hotel',
              category: hotelData.categoria || hotelData.category || 'Hotel',
              cityUf: hotelData.cidade_uf || hotelData.cityUf || `${hotelData.cidade || ''} - ${hotelData.uf || ''}`.trim(),
              cnpj: hotelData.cnpj,
              status: hotelData.status,
              imageUrl: hotelData.url_imagem || hotelData.imageUrl
            };
            currentHotelService.setCurrentHotel(freshActive);
            setActiveHotel(freshActive);
            localStorage.setItem('hotelnozap_hotel_atual', JSON.stringify({ id: hotelData.id, name: freshActive.name }));
          }
        } else {
          localStorage.removeItem('hotelnozap_hotel_atual');
        }
      } catch (err) {
        console.warn('Erro ao restaurar dados do usuário:', err);
      }
    };

    const definirAbaInicialAutenticada = () => {
      if (disposed) return;
      const role = localStorage.getItem('hotelnozap_user_role') || '';
      const email = localStorage.getItem('hotelnozap_user_email') || '';
      if (!role || !email) return;
      const roleLower = role.toLowerCase();

      // Checa se a URL atual já é uma página pública (hotel, catálogo, cardápio, quartos, landing page, etc.)
      const currentParts = window.location.pathname.toLowerCase().split('/').filter(Boolean);
      const isPublicOrHotelRoute =
        currentParts[0] === 'hoteis' ||
        currentParts[0] === 'hotel' ||
        currentParts[0] === 'catalogo-hoteis' ||
        currentParts[0] === 'cardapio' ||
        currentParts[0] === 'lp' ||
        currentParts[0] === 'assinar' ||
        (currentParts[0] === 'parceiros' && currentParts[1] === 'assinar') ||
        currentParts[0] === '404' ||
        currentParts[0] === 'pagina-404' ||
        currentParts[0] === 'privacidade' ||
        currentParts[0] === 'termos' ||
        currentParts[0] === 'empresa' ||
        currentParts[0] === 'informacoes-empresa' ||
        currentParts[0] === 'quem-somos' ||
        currentParts[0] === 'quemsomos' ||
        currentParts[0] === 'fale-conosco' ||
        currentParts[0] === 'faleconosco' ||
        currentParts[0] === 'contato';

      if (roleLower.includes('hospede') || roleLower.includes('hóspede')) {
        // Se o hóspede estiver navegando em uma página de hotel ou rota pública, NÃO sobrescrever a rota!
        if (isPublicOrHotelRoute) {
          return;
        }
        window.history.replaceState({}, '', '/minhaconta');
        setActiveTab('minhaconta');
        return;
      }
      if (roleLower.includes('parceiro') || roleLower.includes('franqueado')) {
        if (isPublicOrHotelRoute) return;
        const savedTab = localStorage.getItem('hotelnozap_active_tab');
        const curH = currentHotelService.getCurrentHotel();
        const isCurDemo = Boolean(curH && (curH.is_demo || (curH as any).isDemo || (curH.notes || '').includes('[DEMO_PARCEIRO') || curH.id?.startsWith('demo_')));
        if (savedTab === 'dashboard' && isCurDemo) {
          setActiveTab('dashboard');
          return;
        }
        setActiveTab(prev => prev === 'cadastro-novo-hotel' ? prev : 'portal-parceiro');
        return;
      }
      if (roleLower.includes('camareira') || roleLower.includes('governanca')) {
        if (isPublicOrHotelRoute) return;
        window.history.replaceState({}, '', '/camareira');
        setActiveTab('camareira');
        return;
      }
      const isAdm = roleLower.includes('admin') ||
                    roleLower.includes('super') ||
                    roleLower.includes('master');
      setActiveTab(prev => {
        if (prev === 'login') return isAdm ? 'admin-dashboard' : 'dashboard';
        return prev;
      });
    };

    const boot = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          await restaurarDadosUsuario(session.user);
          definirAbaInicialAutenticada();
        } else {
          const savedRole  = localStorage.getItem('hotelnozap_user_role')  || '';
          const savedEmail = localStorage.getItem('hotelnozap_user_email') || '';
          const lastAuth   = localStorage.getItem('hotelnozap_last_authenticated_at') || '';
          let menosDe24h = false;
          try {
            if (lastAuth) {
              const diffMs = Date.now() - new Date(lastAuth).getTime();
              menosDe24h = diffMs < 24 * 60 * 60 * 1000;
            }
          } catch { /* ignore */ }
          if (savedRole && savedEmail && menosDe24h) {
            usuariosService.registrarUltimoAcesso(savedEmail);
            setCurrentUserRole(savedRole);
            window.dispatchEvent(new CustomEvent('user_role_changed', { detail: savedRole }));
            definirAbaInicialAutenticada();
          } else {
            setActiveTab(prev => {
              if (isAppDomain() && (prev === 'catalogo-hoteis' || !prev)) {
                return 'login';
              }
              return (prev === 'login' || prev === 'landingpage' || prev === 'landingpage-parceiros' || prev === 'portal-parceiro' || prev === 'checkout-parceiro' || prev === 'assinar' || prev === 'lp-novo-hotel' || prev === 'minhaconta' || prev === 'catalogo-hoteis' || prev === 'pagina-hotel' || prev === 'detalhes-quarto') ? prev : 'login';
            });
          }
        }
      } catch (bootErr) {
        console.warn('Erro ao restaurar sessão no boot:', bootErr);
      } finally {
        if (!disposed) setRestoringSession(false);
      }
    };

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        try {
          localStorage.removeItem('hotelnozap_user_role');
          localStorage.removeItem('hotelnozap_user_email');
          localStorage.removeItem('hotelnozap_user_name');
          localStorage.removeItem('hotelnozap_hotel_atual');
          localStorage.removeItem('hotelnozap_last_authenticated_at');
        } catch { /* ignore */ }
        if (!disposed) {
          setCurrentUserRole('');
          setActiveTab('login');
        }
        return;
      }
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION') {
        if (session?.user) {
          restaurarDadosUsuario(session.user).then(definirAbaInicialAutenticada);
        }
      }
    });

    // Trava de segurança definitiva: garante que em no máximo 2 segundos restoringSession SEMPRE seja false
    const sessionSafetyTimer = setTimeout(() => {
      if (!disposed) setRestoringSession(false);
    }, 2000);

    boot();

    return () => {
      disposed = true;
      clearTimeout(sessionSafetyTimer);
      try { listener?.subscription.unsubscribe(); } catch { /* ignore */ }
    };
  }, []);

  const savedRoleValue = typeof localStorage !== 'undefined' ? (localStorage.getItem('hotelnozap_user_role') || '') : '';
  const userRoleClean = (currentUserRole || savedRoleValue || '').toLowerCase().trim();
  const userPerfilClean = (typeof localStorage !== 'undefined' ? (localStorage.getItem('hotelnozap_user_perfil') || '') : '').toLowerCase();
  const userCargoClean = (typeof localStorage !== 'undefined' ? (localStorage.getItem('hotelnozap_user_cargo') || '') : '').toLowerCase();

  // 1. Super Admin Master REAL (NUNCA inferido por negação!)
  const isMasterAdmin = (
    userRoleClean === 'admin' ||
    userRoleClean === 'administrador' ||
    userRoleClean === 'superadmin' ||
    userRoleClean === 'super admin' ||
    userRoleClean === 'master' ||
    userRoleClean.startsWith('admin') ||
    userRoleClean.startsWith('super')
  ) && !userRoleClean.includes('parceiro') && !userRoleClean.includes('franqueado') && !userRoleClean.includes('hospede') && !userRoleClean.includes('camareira');

  // 2. Parceiro / Franqueado
  const isParceiroUser = (userRoleClean.includes('parceiro') || userRoleClean.includes('franqueado')) && !isMasterAdmin;

  // 3. Hóspede
  const isHospedeUser = (userRoleClean.includes('hospede') || userRoleClean.includes('hóspede')) && !isMasterAdmin && !isParceiroUser;

  // 4. Camareira
  const isCamareiraUser = (userRoleClean.includes('camareira') || userRoleClean.includes('governanca')) && !isMasterAdmin;

  // Helper para identificar se o hotel ativo atual é um hotel modelo/demonstração
  const isDemoHotelAtivo = Boolean(
    (activeHotel && (
      (activeHotel as any).is_demo === true || 
      (activeHotel as any).isDemo === true || 
      (typeof activeHotel.notes === 'string' && activeHotel.notes.includes('[DEMO_PARCEIRO')) ||
      (typeof activeHotel.id === 'string' && activeHotel.id.startsWith('demo_'))
    )) ||
    (() => {
      try {
        const cur = currentHotelService.getCurrentHotel();
        return Boolean(cur && (cur.is_demo || (cur as any).isDemo || (cur.notes || '').includes('[DEMO_PARCEIRO') || cur.id?.startsWith('demo_')));
      } catch { return false; }
    })() ||
    Boolean(isParceiroUser && partnerDemoInfo?.id && activeTab === 'dashboard')
  );

  // 5. Hotel / Recepção / Gerente (permite que o franqueado opere com plenos recursos seu hotel de demonstração)
  const isHotelUser = !isMasterAdmin && !isHospedeUser && !isCamareiraUser && (
    (!isParceiroUser && (
      userRoleClean.includes('hotel') || 
      userRoleClean.includes('gerente') || 
      userRoleClean.includes('recep') || 
      userRoleClean.includes('financeiro') ||
      Boolean(activeHotel?.id && activeHotel.id !== 'default' && activeHotel.id !== '11111111-1111-1111-1111-111111111111')
    )) ||
    (isParceiroUser && isDemoHotelAtivo)
  );

  const isRecepcao = isHotelUser && (
    userRoleClean.includes('recep') || 
    userRoleClean.includes('recepcao') || 
    userRoleClean.includes('recepção')
  );

  const isGerente = isHotelUser && !isRecepcao && (
    userRoleClean.includes('gerente') ||
    userPerfilClean.includes('gerente') ||
    userCargoClean.includes('gerente')
  );

  const isPerfilHotel = isHotelUser && (
    userRoleClean.includes('hotel') ||
    userPerfilClean.includes('hotel') ||
    (!isRecepcao && !isGerente && !userPerfilClean.includes('financeiro') && !userPerfilClean.includes('governan') && !userPerfilClean.includes('camareira') && !userRoleClean.includes('camareira'))
  );

  // Apenas perfis Hotel e Gerente (e Administrador SaaS) podem ter acesso ao menu de Lavanderia
  const canAccessLavanderia = isMasterAdmin || isPerfilHotel || isGerente;



  // Contagens consolidadas para a Sidebar do Super Admin Master
  const [adminCounts, setAdminCounts] = useState({
    hoteis: 0,
    parceiros: 0,
    planos: 0,
    cupons: 0
  });

  useEffect(() => {
    if (isHotelUser) return;
    let isMounted = true;
    const loadAdminCounts = async () => {
      try {
        const [hList, pList, plList, cList] = await Promise.all([
          hoteisService.getHoteis().catch(() => []),
          parceirosService.getParceiros().catch(() => []),
          planosService.getPlanos().catch(() => []),
          cuponsService.getCuponsHotel().catch(() => [])
        ]);
        if (isMounted) {
          setAdminCounts({
            hoteis: Array.isArray(hList) ? hList.length : 0,
            parceiros: Array.isArray(pList) ? pList.length : 0,
            planos: Array.isArray(plList) ? plList.length : 0,
            cupons: Array.isArray(cList) ? cList.length : 0
          });
        }
      } catch (err) {
        console.warn('Erro ao carregar contagens administrativas:', err);
      }
    };
    loadAdminCounts();

    const handleUpdate = () => loadAdminCounts();
    window.addEventListener('hotel_novo_hotel', handleUpdate);
    window.addEventListener('hotel_modificado', handleUpdate);
    window.addEventListener('hotel_deletado', handleUpdate);
    window.addEventListener('hotel_novo_parceiro', handleUpdate);
    window.addEventListener('hotel_parceiro_modificado', handleUpdate);
    window.addEventListener('hotel_parceiro_deletado', handleUpdate);
    window.addEventListener('cupom_criado', handleUpdate);
    window.addEventListener('cupom_atualizado', handleUpdate);
    window.addEventListener('cupom_deletado', handleUpdate);

    return () => { 
      isMounted = false; 
      window.removeEventListener('hotel_novo_hotel', handleUpdate);
      window.removeEventListener('hotel_modificado', handleUpdate);
      window.removeEventListener('hotel_deletado', handleUpdate);
      window.removeEventListener('hotel_novo_parceiro', handleUpdate);
      window.removeEventListener('hotel_parceiro_modificado', handleUpdate);
      window.removeEventListener('hotel_parceiro_deletado', handleUpdate);
      window.removeEventListener('cupom_criado', handleUpdate);
      window.removeEventListener('cupom_atualizado', handleUpdate);
      window.removeEventListener('cupom_deletado', handleUpdate);
    };
  }, [isHotelUser, activeTab]);

  const mainContentRef = useRef<HTMLDivElement>(null);
  const userMenuTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const [currentDateTime, setCurrentDateTime] = useState<string>(() => {
    const now = new Date();
    const dia = now.getDate();
    const mes = now.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
    const mesCap = mes.charAt(0).toUpperCase() + mes.slice(1);
    const horas = String(now.getHours()).padStart(2, '0');
    const minutos = String(now.getMinutes()).padStart(2, '0');
    return `${dia} de ${mesCap}, ${horas}:${minutos}`;
  });

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const dia = now.getDate();
      const mes = now.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
      const mesCap = mes.charAt(0).toUpperCase() + mes.slice(1);
      const horas = String(now.getHours()).padStart(2, '0');
      const minutos = String(now.getMinutes()).padStart(2, '0');
      setCurrentDateTime(`${dia} de ${mesCap}, ${horas}:${minutos}`);
    };
    const timer = setInterval(updateTime, 30000);
    return () => clearInterval(timer);
  }, []);

  const handleUserMenuEnter = () => {
    if (userMenuTimeoutRef.current) {
      clearTimeout(userMenuTimeoutRef.current);
      userMenuTimeoutRef.current = null;
    }
    setIsUserMenuOpen(true);
  };

  const handleUserMenuLeave = () => {
    if (userMenuTimeoutRef.current) {
      clearTimeout(userMenuTimeoutRef.current);
    }
    userMenuTimeoutRef.current = setTimeout(() => {
      setIsUserMenuOpen(false);
    }, 300);
  };

  // Fechar menu de usuário ao clicar fora
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent | TouchEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.user-menu-container')) {
        setIsUserMenuOpen(false);
      }
    };
    if (isUserMenuOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
      document.addEventListener('touchstart', handleOutsideClick);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
    };
  }, [isUserMenuOpen]);

  // Rolagem automática para o topo ao alternar qualquer aba / tela
  useEffect(() => {
    window.scrollTo(0, 0);
    if (mainContentRef.current) {
      mainContentRef.current.scrollTop = 0;
    }
  }, [activeTab]);

  const handleNavigateToLoginFromCatalogo = useCallback(() => {
    if (!shouldStayInternal() && typeof window !== 'undefined' && !window.location.hostname.includes('localhost') && window.location.hostname !== '127.0.0.1') {
      window.location.href = 'https://app.hotelnozap.com.br/';
    } else {
      window.history.pushState({}, '', '/paineladmin');
      setActiveTab('login');
    }
  }, []);

  const handleNavigateToHotelFromCatalogo = useCallback((hotel: PublicHotel) => {
    setSelectedHotelForPage(hotel);
    setActiveTab('pagina-hotel');
  }, []);

  // Proteção de abas: Administrador não acessa abas operacionais de hotel e Hotel não acessa abas administrativas
  useEffect(() => {
    if (isHotelUser) {
      if (isRecepcao) {
        const recepcaoBlockedTabs = [
          'camareira',
          'cupons', 'cadastro-cupom',
          'usuarios', 'cadastro-usuario', 'tipos-usuarios', 'cadastro-tipo-usuario',
          'caixa', 'controle-caixa', 'contas-pagar', 'contas-receber',
          'categorias-contas-pagar', 'categorias-contas-receber',
          'cadastro-conta-pagar', 'cadastro-conta-receber',
          'cadastro-categoria-conta-pagar', 'cadastro-categoria-conta-receber',
          'config', 'config-hotel', 'config-mercado-pago', 'config-infinitepay', 'config-infinitepay',
          'relatorios',
          'lavanderia'
        ];
        if (recepcaoBlockedTabs.includes(activeTab)) {
          setActiveTab('dashboard');
          return;
        }
      }

      if (isGerente) {
        const gerenteBlockedTabs = [
          'config', 'config-hotel', 'config-mercado-pago',
          'usuarios', 'cadastro-usuario', 'tipos-usuarios', 'cadastro-tipo-usuario'
        ];
        if (gerenteBlockedTabs.includes(activeTab)) {
          setActiveTab('dashboard');
          return;
        }
      }

      // Restrição estrita: Apenas Hotel e Gerente acessam Lavanderia
      if (!canAccessLavanderia && activeTab === 'lavanderia') {
        setActiveTab('dashboard');
        return;
      }

      const adminOnlyTabs = [
        'admin-dashboard', 'parceiros', 'cadastro-parceiro', 'planos', 
        'cadastro-plano', 'admin-conexoes', 'admin-financeiro', 
        'admin-config', 'status-quartos', 'logs-sistema', 'admin-notificacoes'
      ];
      if (adminOnlyTabs.includes(activeTab)) {
        setActiveTab('dashboard');
      }
    } else if (isMasterAdmin) {
      // Para o administrador não há vínculo operacional com nenhum hotel
      const hotelOnlyTabs = [
        'mapa', 'cadastro-quarto', 'itens-quartos', 'cadastro-item', 
        'categorias-quartos', 'cadastro-categoria', 'tipos-quartos', 
        'cadastro-tipo-quarto', 'produto', 'produto-categorias', 
        'produto-estoque', 'pedidos-cardapio', 'cadastro-produto', 'cadastro-categoria-produto', 
        'cadastro-movimentacao-estoque', 'caixa', 'contas-pagar', 
        'contas-receber', 'categorias-contas-pagar', 'categorias-contas-receber', 
        'cadastro-conta-pagar', 'cadastro-conta-receber', 
        'cadastro-categoria-conta-pagar', 'cadastro-categoria-conta-receber', 
        'conexao', 'reservas', 'cadastro-reserva', 'hospedes', 'cadastro-hospede'
      ];
      if (hotelOnlyTabs.includes(activeTab)) {
        setActiveTab('admin-dashboard');
      }
    } else if (isParceiroUser) {
      if (isDemoHotelAtivo) {
        return;
      }
      const rotasPermitidas = ['portal-parceiro', 'cadastro-novo-hotel', 'area-hospede', 'minhaconta', 'catalogo-hoteis', 'pagina-hotel', 'detalhes-quarto', 'cardapio-hotel', 'pagina-404'];
      if (!rotasPermitidas.includes(activeTab)) {
        setActiveTab(prev => prev === 'cadastro-novo-hotel' ? prev : 'portal-parceiro');
      }
    }
  }, [isHotelUser, isMasterAdmin, isParceiroUser, isRecepcao, isGerente, canAccessLavanderia, activeTab, isDemoHotelAtivo]);

  // Garante estritamente que o Modal de Reservas do Dia nunca fique aberto para administrador master ou parceiro
  useEffect(() => {
    if ((isMasterAdmin || isParceiroUser) && isModalReservasDiaOpen) {
      setIsModalReservasDiaOpen(false);
    }
  }, [isMasterAdmin, isParceiroUser, isModalReservasDiaOpen]);

  // Função para obter o link público do hotel logado na rota /hoteis/nomedohotel
  const getLoggedHotelUrl = () => {
    const current = currentHotelService.getCurrentHotel();
    const domain = (typeof window !== 'undefined' && window.location.origin) ? window.location.origin : 'https://app.hotelnozap.com.br';

    if (current?.link) {
      const rawLink = current.link.trim();
      if (rawLink.startsWith('http://') || rawLink.startsWith('https://')) {
        const slugPart = rawLink.replace(/^https?:\/\/[^\/]+\/(hotel|hoteis)\/?/i, '').replace(/[^a-z0-9]/g, '');
        if (slugPart) return `${domain}/hoteis/${slugPart}`;
        return rawLink;
      }
      if (rawLink.startsWith('/hoteis/') || rawLink.startsWith('/hotel/')) {
        const slugPart = rawLink.replace(/^\/(hotel|hoteis)\/?/i, '').replace(/[^a-z0-9]/g, '');
        return `${domain}/hoteis/${slugPart || 'hotelmoradadalua'}`;
      }
    }
    const nameToUse = (current?.name && current.name.toLowerCase() !== 'hotel master')
      ? current.name
      : (hotelNomeFantasia && hotelNomeFantasia.toLowerCase() !== 'hotel master' ? hotelNomeFantasia : '');

    if (nameToUse) {
      return `${domain}/hoteis/${slugify(nameToUse)}`;
    }
    return `${domain}/hoteis/hotelmoradadalua`;
  };

  // Menus distintos: Administrador tem menus globais SaaS, Usuário de Hotel tem menus operacionais
  const hotelMenuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
    { id: 'reservas', label: 'Reservas', icon: 'book_online' },
    { id: 'mapa', label: 'Mapa dos Quartos', icon: 'calendar_view_month' },
    { id: 'caixa', label: 'Controle de Caixa', icon: 'account_balance_wallet' },
    { id: 'usuarios', label: 'Usuários da Equipe', icon: 'manage_accounts' },
    { id: 'hospedes', label: 'Hóspedes', icon: 'group' },
    { id: 'governanca', label: 'Controle de Limpeza', icon: 'cleaning_services' },
    { id: 'lavanderia', label: 'Lavanderia de Hóspedes', icon: 'dry_cleaning' },
    { id: 'produto', label: 'Cadastro de Produtos', icon: 'inventory_2' },
    { id: 'cupons', label: 'Cupom de Desconto', icon: 'confirmation_number' },
    { id: 'conexao', label: 'Conexão WhatsApp', icon: 'sync' },
    { id: 'hotel-notificacoes', label: 'Notificações', icon: 'campaign' },
    { id: 'relatorios', label: 'Relatórios', icon: 'assessment' },
    { id: 'config', label: 'Configurações', icon: 'settings' },
    { id: 'tutoriais', label: 'Tutoriais', icon: 'school' },
    { id: 'catalogo-hoteis', label: 'Catálogo Público', icon: 'travel_explore' },
  ];

  const filteredHotelMenuItems = hotelMenuItems.filter(item => {
    if (item.id === 'lavanderia' && !canAccessLavanderia) return false;
    if (isRecepcao && ['cupons', 'usuarios', 'caixa', 'config', 'relatorios', 'lavanderia'].includes(item.id)) return false;
    if (isGerente && ['config', 'usuarios'].includes(item.id)) return false;
    return true;
  });

  const menuItems = isMasterAdmin ? [
    { id: 'admin-dashboard', label: 'Área Administrativa', icon: 'admin_panel_settings' },
    { id: 'cadastro-hoteis', label: 'Hotéis & Pousadas', icon: 'domain' },
    { id: 'categorias-hoteis', label: 'Categorias de Hotéis', icon: 'category' },
    { id: 'status-quartos', label: 'Status dos Quartos', icon: 'room_preferences' },
    { id: 'parceiros', label: 'Parceiros', icon: 'handshake' },
    { id: 'planos', label: 'Planos & Preços', icon: 'sell' },
    { id: 'cupons', label: 'Cupons de Desconto', icon: 'confirmation_number' },
    { id: 'creditos-saas', label: 'Controle de Planos & Créditos', icon: 'fact_check' },
    { id: 'usuarios', label: 'Usuários do Sistema', icon: 'manage_accounts' },
    { id: 'admin-conexoes', label: 'Conexões WhatsApp', icon: 'sync_alt' },
    { id: 'disparador-google', label: 'Disparador Google Maps', icon: 'send_to_mobile' },
    { id: 'radar-cliques', label: 'Radar de Cliques Google', icon: 'radar' },
    { id: 'admin-notificacoes', label: 'Notificações', icon: 'campaign' },
    { id: 'admin-financeiro', label: 'Receita & Repasses', icon: 'payments' },
    { id: 'admin-config', label: 'Parâmetros do Sistema', icon: 'settings_suggest' },
    { id: 'logs-sistema', label: 'Logs do Sistema', icon: 'manage_search' },
    { id: 'catalogo-hoteis', label: 'Catálogo Público', icon: 'travel_explore' },
    { id: 'relatorios', label: 'Relatórios', icon: 'assessment' },
    { id: 'tutoriais', label: 'Tutoriais', icon: 'school' },
  ] : filteredHotelMenuItems;

  // ── Bloqueio Inteligente & Alerta: Hotel com Plano / Créditos / Dias Bônus Expirados ──
  const isUserAuthenticated = Boolean(
    currentUserRole || 
    localStorage.getItem('hotelnozap_user_email')
  );

  const isMasterDefault = Boolean(
    !activeHotel ||
    activeHotel.id === 'default' ||
    activeHotel.id === '11111111-1111-1111-1111-111111111111' ||
    activeHotel.name?.toLowerCase() === 'hotel master'
  );

  const hotelCreditInfo = (isUserAuthenticated && isHotelUser && activeHotel && !isMasterDefault)
    ? creditosService.calcularInfoCreditos(activeHotel)
    : null;

  const isHotelExpired = Boolean(
    !isDemoHotelAtivo &&
    hotelCreditInfo &&
    (hotelCreditInfo.status === 'expirado' || activeHotel?.status === 'inativo' || activeHotel?.status === 'bloqueado')
  );

  // Disparo automático do Modal de Alerta de Expiração de Plano quando faltar 10 dias ou menos (executado sempre no topo incondicionalmente)
  useEffect(() => {
    if (isUserAuthenticated && isHotelUser && activeHotel && !isMasterDefault && hotelCreditInfo) {
      if (hotelCreditInfo.status === 'alerta' || (hotelCreditInfo.diasRestantes <= 10 && hotelCreditInfo.diasRestantes > 0)) {
        const storageKey = `hotelnozap_alerta_expiracao_dismissed_${activeHotel.id}`;
        try {
          const dismissed = sessionStorage.getItem(storageKey);
          if (!dismissed) {
            setIsModalAlertaExpiracaoOpen(true);
          }
        } catch {
          setIsModalAlertaExpiracaoOpen(true);
        }
      }
    }
  }, [isUserAuthenticated, isHotelUser, activeHotel?.id, hotelCreditInfo?.diasRestantes, hotelCreditInfo?.status, isMasterDefault]);

  const pathParts = window.location.pathname
    .toLowerCase()
    .replace(/\\/g, '/')
    .split('/')
    .map(p => p.trim())
    .filter(Boolean);

  // ── Rota: /assinar?ref=CODIGO — Cadastro de Parceiro (Standalone) ──
  const isAssinarRoute = activeTab === 'assinar' || checkIsAssinarUrl(window.location.pathname, window.location.search, window.location.hash);

  if (isAssinarRoute) {
    return (
      <Suspense fallback={<PageLoadingFallback />}>
        <LpAssinar
          onNavigateToLP={() => {
            if (isLpDomain()) {
              window.history.pushState({}, '', '/');
              setActiveTab('landingpage');
            } else if (typeof window !== 'undefined' && !window.location.hostname.includes('localhost') && window.location.hostname !== '127.0.0.1') {
              window.location.href = 'https://lp.hotelnozap.com.br';
            } else {
              window.history.pushState({}, '', '/lp');
              setActiveTab('landingpage');
            }
          }}
          onNavigateToLogin={() => {
            if (!shouldStayInternal() && typeof window !== 'undefined' && !window.location.hostname.includes('localhost') && window.location.hostname !== '127.0.0.1') {
              window.location.href = 'https://app.hotelnozap.com.br/';
            } else {
              window.history.pushState({}, '', '/paineladmin');
              setActiveTab('login');
            }
          }}
        />
      </Suspense>
    );
  }

  // ── Pre-load prioritário durante restauração de sessão ──
  if (restoringSession) {
    return (
      <div className="fixed inset-0 h-screen w-screen bg-gradient-to-br from-[#003400] to-black flex flex-col items-center justify-center z-[100] select-none">
        <div className="w-16 h-16 rounded-full border-4 border-emerald-400/30 border-t-emerald-400 animate-spin mb-6" />
        <h2 className="text-white text-2xl font-black tracking-widest mb-1">HOTEL NO ZAP</h2>
        <p className="text-emerald-400 text-sm font-semibold tracking-wide">Restaurando sua sessão...</p>
      </div>
    );
  }

  // ── Rota: 404 — Página Não Encontrada ──
  const is404Route = activeTab === 'pagina-404' || pathParts[0] === '404' || pathParts[0] === 'pagina-404';

  if (is404Route) {
    return (
      <Suspense fallback={<PageLoadingFallback />}>
        <Pagina404
          onNavigateHome={() => {
            if (isParceirosDomain()) {
              window.history.pushState({}, '', '/');
              setActiveTab('landingpage-parceiros');
            } else if (isLpDomain()) {
              window.history.pushState({}, '', '/');
              setActiveTab('landingpage');
            } else if (isAppDomain()) {
              window.history.pushState({}, '', '/');
              const savedRole = localStorage.getItem('hotelnozap_user_role') || '';
              const savedEmail = localStorage.getItem('hotelnozap_user_email') || '';
              if (savedRole && savedEmail) {
                const rLower = savedRole.toLowerCase();
                if (rLower.includes('parceiro') || rLower.includes('franqueado')) {
                  setActiveTab(prev => prev === 'cadastro-novo-hotel' ? prev : 'portal-parceiro');
                } else if (rLower.includes('camareira') || rLower.includes('governanca')) {
                  setActiveTab('camareira');
                } else {
                  setActiveTab(rLower.includes('admin') || rLower.includes('super') ? 'admin-dashboard' : 'dashboard');
                }
              } else {
                setActiveTab('login');
              }
            } else {
              window.history.pushState({}, '', '/');
              setActiveTab('catalogo-hoteis');
            }
          }}
          onNavigateCatalog={() => {
            window.history.pushState({}, '', '/hoteis');
            setActiveTab('catalogo-hoteis');
          }}
          onNavigateLogin={() => {
            if (!shouldStayInternal() && typeof window !== 'undefined' && !window.location.hostname.includes('localhost') && window.location.hostname !== '127.0.0.1') {
              window.location.href = 'https://app.hotelnozap.com.br/';
            } else {
              window.history.pushState({}, '', '/paineladmin');
              setActiveTab('login');
            }
          }}
        />
      </Suspense>
    );
  }

  // ── Rotas Institucionais do Hotel no Zap: /privacidade, /termos, /empresa, /quem-somos, /fale-conosco ──
  if (activeTab === 'privacidade' || pathParts[0] === 'privacidade') {
    return <Suspense fallback={<PageLoadingFallback />}><PaginaInstitucional tipo="privacidade" /></Suspense>;
  }

  if (activeTab === 'termos' || pathParts[0] === 'termos') {
    return <Suspense fallback={<PageLoadingFallback />}><PaginaInstitucional tipo="termos" /></Suspense>;
  }

  if (activeTab === 'informacoes-empresa' || pathParts[0] === 'empresa' || pathParts[0] === 'informacoes-empresa') {
    return <Suspense fallback={<PageLoadingFallback />}><PaginaInstitucional tipo="empresa" /></Suspense>;
  }

  if (activeTab === 'quem-somos' || pathParts[0] === 'quem-somos' || pathParts[0] === 'quemsomos') {
    return <Suspense fallback={<PageLoadingFallback />}><PaginaInstitucional tipo="quem-somos" /></Suspense>;
  }

  if (activeTab === 'fale-conosco' || pathParts[0] === 'fale-conosco' || pathParts[0] === 'faleconosco' || pathParts[0] === 'contato') {
    return <Suspense fallback={<PageLoadingFallback />}><PaginaInstitucional tipo="fale-conosco" /></Suspense>;
  }

  // ── Rota: /lpnovohotel ou /lp/lpnovohotel — Formulário de Cadastro de Hotel (Standalone) ──
  const isLpNovoHotelRoute = activeTab === 'lp-novo-hotel' ||
    pathParts[0] === 'lpnovohotel' ||
    (pathParts[0] === 'lp' && pathParts[1] === 'lpnovohotel');

  if (isLpNovoHotelRoute) {
    return (
      <Suspense fallback={<PageLoadingFallback />}>
        <LpNovoHotel
          onNavigateToLP={() => {
            if (isLpDomain()) {
              window.history.pushState({}, '', '/');
            } else {
              window.history.pushState({}, '', '/lp');
            }
            setActiveTab('landingpage');
          }}
          onNavigateToLogin={() => {
            if (!shouldStayInternal() && typeof window !== 'undefined' && !window.location.hostname.includes('localhost') && window.location.hostname !== '127.0.0.1') {
              window.location.href = 'https://app.hotelnozap.com.br/';
            } else {
              window.history.pushState({}, '', '/paineladmin');
              setActiveTab('login');
            }
          }}
        />
      </Suspense>
    );
  }

  const isLandingPageRoute = activeTab === 'landingpage' ||
    (isLpDomain() && pathParts[0] !== 'lpnovohotel') ||
    (pathParts[0] === 'lp' && pathParts[1] !== 'lpnovohotel');

  if (isLandingPageRoute) {
    return (
      <Suspense fallback={<PageLoadingFallback />}>
        <LandingPage
          onNavigateToLogin={() => {
            if (!shouldStayInternal() && typeof window !== 'undefined' && !window.location.hostname.includes('localhost') && window.location.hostname !== '127.0.0.1') {
              window.location.href = 'https://app.hotelnozap.com.br/';
            } else {
              window.history.pushState({}, '', '/paineladmin');
              setActiveTab('login');
            }
          }}
          onNavigateToSystem={() => {
            if (!shouldStayInternal() && typeof window !== 'undefined' && !window.location.hostname.includes('localhost') && window.location.hostname !== '127.0.0.1') {
              window.location.href = 'https://app.hotelnozap.com.br/';
            } else {
              window.history.pushState({}, '', '/paineladmin');
              setActiveTab('dashboard');
            }
          }}
          onNavigateToNovoHotel={() => {
            if (isLpDomain()) {
              window.history.pushState({}, '', '/lpnovohotel');
            } else {
              window.history.pushState({}, '', '/lp/lpnovohotel');
            }
            setActiveTab('lp-novo-hotel');
          }}
        />
      </Suspense>
    );
  }

  // ── Rota: Checkout de Franquia/Parceiro — R$ 197/ano ──
  const isParceirosCheckoutRoute = activeTab === 'checkout-parceiro' ||
    pathParts[0] === 'checkout' ||
    (pathParts[0] === 'parceiros' && pathParts[1] === 'checkout') ||
    (pathParts[0] === 'parceiro' && pathParts[1] === 'checkout');

  if (isParceirosCheckoutRoute) {
    return (
      <Suspense fallback={<PageLoadingFallback />}>
        <CheckoutParceiro
          onNavigateBack={() => {
            if (isParceirosDomain()) {
              window.history.pushState({}, '', '/');
            } else {
              window.history.pushState({}, '', '/parceiros');
            }
            setActiveTab('landingpage-parceiros');
          }}
          onNavigateToLogin={() => {
            if (!shouldStayInternal() && typeof window !== 'undefined' && !window.location.hostname.includes('localhost') && window.location.hostname !== '127.0.0.1') {
              window.location.href = 'https://app.hotelnozap.com.br/';
            } else {
              window.history.pushState({}, '', '/paineladmin');
              setActiveTab('login');
            }
          }}
          onNavigateToDashboard={() => {
            if (!shouldStayInternal() && typeof window !== 'undefined' && !window.location.hostname.includes('localhost') && window.location.hostname !== '127.0.0.1') {
              window.location.href = 'https://app.hotelnozap.com.br/';
            } else {
              setActiveTab(prev => prev === 'cadastro-novo-hotel' ? prev : 'portal-parceiro');
            }
          }}
        />
      </Suspense>
    );
  }

  // ── Rota: /parceiros ou subdomínio parceiros.hotelnozap.com.br — Landing Page de Franqueados/Parceiros ──
  const isParceirosLandingRoute = activeTab === 'landingpage-parceiros' ||
    (isParceirosDomain() && pathParts[0] !== 'assinar' && pathParts[0] !== 'checkout') ||
    (pathParts[0] === 'parceiros' && pathParts[1] !== 'assinar' && pathParts[1] !== 'checkout') ||
    (pathParts[0] === 'parceiro' && pathParts[1] !== 'checkout') ||
    pathParts[0] === 'franquia';

  if (isParceirosLandingRoute) {
    return (
      <Suspense fallback={<PageLoadingFallback />}>
        <LandingPageParceiros
          onNavigateToLogin={() => {
            if (!shouldStayInternal() && typeof window !== 'undefined' && !window.location.hostname.includes('localhost') && window.location.hostname !== '127.0.0.1') {
              window.location.href = 'https://app.hotelnozap.com.br/';
            } else {
              window.history.pushState({}, '', '/paineladmin');
              setActiveTab('login');
            }
          }}
          onNavigateToHome={() => {
            if (isParceirosDomain()) {
              window.location.href = 'https://hotelnozap.com.br/';
            } else {
              window.history.pushState({}, '', '/');
              setActiveTab('catalogo-hoteis');
            }
          }}
          onNavigateToCheckout={() => {
            if (isParceirosDomain()) {
              window.history.pushState({}, '', '/checkout');
            } else {
              window.history.pushState({}, '', '/parceiros/checkout');
            }
            setActiveTab('checkout-parceiro');
          }}
        />
      </Suspense>
    );
  }

  const isRoomRoute = activeTab === 'detalhes-quarto' || (pathParts[0] === 'hotel' && pathParts.length >= 3);

  if (isRoomRoute) {
    return (
      <Suspense fallback={<PageLoadingFallback />}>
        <DetalhesQuarto 
          hotel={selectedHotelForPage}
          quarto={selectedQuartoForPage}
          onNavigateToHotel={() => {
            const hSlug = selectedHotelForPage ? slugify(selectedHotelForPage.name) : (pathParts[1] || 'hotel');
            window.history.pushState({}, '', `/hotel/${hSlug}`);
            setActiveTab('pagina-hotel');
          }}
          onNavigateToCatalog={() => {
            window.history.pushState({}, '', '/hoteis');
            setActiveTab('catalogo-hoteis');
          }}
          onNavigateToLogin={() => {
            if (!shouldStayInternal() && typeof window !== 'undefined' && !window.location.hostname.includes('localhost') && window.location.hostname !== '127.0.0.1') {
              window.location.href = 'https://app.hotelnozap.com.br/';
            } else {
              window.history.pushState({}, '', '/paineladmin');
              setActiveTab('login');
            }
          }}
          onNavigateToMinhaConta={() => {
            window.history.pushState({}, '', '/minhaconta');
            setActiveTab('minhaconta');
          }}
        />
      </Suspense>
    );
  }

  // ── Rota: /hoteis/cardapio/:slug — Cardápio Digital do Hotel (Standalone para Hóspedes) ──
  const isCardapioRoute = activeTab === 'cardapio-hotel' ||
    (pathParts[0] === 'hoteis' && pathParts[1] === 'cardapio');

  if (isCardapioRoute) {
    const cardapioSlug = pathParts[1] === 'cardapio' ? (pathParts[2] || '') : (pathParts[0] === 'cardapio' ? pathParts[1] || '' : '');
    return (
      <Suspense fallback={<PageLoadingFallback />}>
        <CardapioHotel
          hotelSlug={cardapioSlug}
          onNavigateHome={() => {
            window.history.pushState({}, '', '/');
            setActiveTab('catalogo-hoteis');
          }}
        />
      </Suspense>
    );
  }

  const isHotelRoute = activeTab === 'pagina-hotel' || 
                       pathParts[0] === 'hotel' || 
                       (pathParts[0] === 'hoteis' && pathParts[1] !== 'cardapio' && pathParts.length >= 2);

  if (isHotelRoute) {
    const hotelSlug = pathParts.length >= 2 ? pathParts[1] : '';
    return (
      <Suspense fallback={<PageLoadingFallback />}>
        <PaginaHotel 
          hotel={selectedHotelForPage}
          hotelSlug={hotelSlug}
          onNavigateBack={() => {
            window.history.pushState({}, '', '/hoteis');
            setActiveTab('catalogo-hoteis');
          }}
          onNavigateToLogin={() => {
            if (!shouldStayInternal() && typeof window !== 'undefined' && !window.location.hostname.includes('localhost') && window.location.hostname !== '127.0.0.1') {
              window.location.href = 'https://app.hotelnozap.com.br/';
            } else {
              window.history.pushState({}, '', '/paineladmin');
              setActiveTab('login');
            }
          }}
          onNavigateToRoom={(quarto) => {
            setSelectedQuartoForPage(quarto);
            setActiveTab('detalhes-quarto');
          }}
        />
      </Suspense>
    );
  }


  const isInternalAuthenticatedTab =
    activeTab === 'portal-parceiro' ||
    activeTab === 'cadastro-novo-hotel' ||
    activeTab === 'dashboard' ||
    activeTab === 'admin-dashboard' ||
    activeTab === 'login' ||
    activeTab === 'camareira' ||
    activeTab === 'minhaconta';

  if (activeTab === 'catalogo-hoteis' || (!isInternalAuthenticatedTab && !isAppDomain() && !isLpDomain() && !isParceirosDomain() && (pathParts.length === 0 || (pathParts[0] === 'hoteis' && pathParts.length <= 1) || pathParts[0] === 'cidades' || pathParts[0] === 'cidade'))) {
    return (
      <Suspense fallback={<PageLoadingFallback />}>
        <CatalogoHoteis 
          onNavigateToLogin={handleNavigateToLoginFromCatalogo}
          onNavigateToHotel={handleNavigateToHotelFromCatalogo}
        />
      </Suspense>
    );
  }

  const isAdminUser = isMasterAdmin;
  const isCamareiraAuthorized = isCamareiraUser || isMasterAdmin;

  // Proteção: não redirecionar para /minhaconta se estiver em rotas públicas ou de hotéis
  const isPublicOrHotelPath = 
    pathParts[0] === 'hoteis' || 
    pathParts[0] === 'hotel' || 
    pathParts[0] === 'cidades' ||
    pathParts[0] === 'cidade' ||
    pathParts[0] === 'catalogo-hoteis' || 
    pathParts[0] === 'cardapio' ||
    pathParts[0] === 'lp' ||
    pathParts[0] === 'assinar' ||
    pathParts[0] === '404' ||
    pathParts[0] === 'pagina-404' ||
    (pathParts[0] === 'parceiros' && pathParts[1] === 'assinar') ||
    activeTab === 'pagina-hotel' ||
    activeTab === 'catalogo-hoteis' ||
    activeTab === 'detalhes-quarto' ||
    activeTab === 'cardapio-hotel' ||
    activeTab === 'pagina-404';

  const isNavigatingToOtherAppTab = 
    activeTab === 'portal-parceiro' || 
    activeTab === 'dashboard' || 
    activeTab === 'admin-dashboard' ||
    activeTab === 'catalogo-hoteis';

  const handleNavigateToHotelFromAreaHospede = async (hotelIdentifier: string, codigoCupom?: string, cupomObj?: any) => {
    const query = codigoCupom ? `?cupom=${encodeURIComponent(codigoCupom)}` : '';
    
    try {
      const allHoteis = await hoteisService.getHoteis();
      const rawId = (cupomObj?.hotel_id || hotelIdentifier || '').replace(/^\/(hotel|hoteis)\/?/, '').split('?')[0].trim();
      const targetName = (cupomObj?.hotel_nome || hotelIdentifier || '').trim();
      const normCleanName = targetName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
      const safeSlugFromInput = slugify(rawId || targetName);

      const matched = (allHoteis || []).find((h: any) => {
        if (rawId && h.id === rawId) return true;
        if (cupomObj?.hotel_id && h.id === cupomObj.hotel_id) return true;
        if (h.name && h.name.toLowerCase() === targetName.toLowerCase()) return true;
        const hNorm = h.name ? h.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '') : '';
        if (hNorm && normCleanName && (hNorm === normCleanName || hNorm.includes(normCleanName) || normCleanName.includes(hNorm))) return true;
        const hSlug = h.name ? slugify(h.name) : '';
        if (hSlug && (hSlug === safeSlugFromInput || hSlug.includes(safeSlugFromInput))) return true;
        return false;
      });

      if (matched) {
        const matchedPublic: PublicHotel = {
          id: matched.id,
          name: matched.name,
          link: matched.link,
          category: matched.category || 'Hotel & Pousada',
          city: matched.city || matched.cityUf?.split('/')[0]?.trim() || '',
          uf: matched.uf || matched.cityUf?.split('/')[1]?.trim() || '',
          neighborhood: matched.neighborhood || 'Centro',
          imageUrl: matched.imageUrl || '',
          rating: 4.90,
          reviewsCount: 45,
          pricePerNight: 0,
          whatsappPhone: (matched.whatsapp ? matched.whatsapp.replace(/\D/g, '') : ''),
          instagram: matched.instagram,
          facebook: matched.facebook,
          tiktok: matched.tiktok,
          whatsapp: matched.whatsapp,
          cancellationText: 'Cancelamento flexível via Zap',
          capacity: 0,
          roomTitle: 'Contato Direto',
          amenities: []
        };
        setSelectedHotelForPage(matchedPublic);
        const targetSlug = matched.link ? matched.link.replace(/^\/(hotel|hoteis)\/?/, '') : slugify(matched.name);
        const targetUrl = `/hoteis/${targetSlug}${query}`;
        window.history.pushState({}, '', targetUrl);
        setActiveTab('pagina-hotel');
        return;
      }
    } catch (e) {
      console.warn('Erro ao resolver hotel para navegação em Área do Hóspede:', e);
    }

    const fallbackSlug = slugify(hotelIdentifier.replace(/^\/(hotel|hoteis)\/?/, '').split('?')[0]);
    const targetUrl = `/hoteis/${fallbackSlug}${query}`;
    window.history.pushState({}, '', targetUrl);
    setActiveTab('pagina-hotel');
  };

  if (!isPublicOrHotelPath && !isNavigatingToOtherAppTab && (activeTab === 'minhaconta' || pathParts[0] === 'minhaconta' || isHospedeUser)) {
    if (typeof window !== 'undefined' && window.location.pathname !== '/minhaconta') {
      window.history.replaceState({}, '', '/minhaconta');
    }
    return (
      <Suspense fallback={<PageLoadingFallback />}>
        <AreaHospede
          userRole={currentUserRole || 'hospede'}
          userName={localStorage.getItem('hotelnozap_user_name') || 'Hóspede'}
          userEmail={localStorage.getItem('hotelnozap_user_email') || ''}
          onNavigateToHotel={handleNavigateToHotelFromAreaHospede}
          onNavigateToSystem={() => {
            if (isParceiroUser || userCadastros.temParceiro) {
              setActiveTab(prev => prev === 'cadastro-novo-hotel' ? prev : 'portal-parceiro');
              return;
            }
            if (!shouldStayInternal() && typeof window !== 'undefined' && !window.location.hostname.includes('localhost') && window.location.hostname !== '127.0.0.1') {
              window.location.href = 'https://app.hotelnozap.com.br/';
            } else {
              window.history.pushState({}, '', isAppDomain() ? '/' : '/paineladmin');
              setActiveTab(isMasterAdmin ? 'admin-dashboard' : 'dashboard');
            }
          }}
          onNavigateToLogin={() => {
            if (!shouldStayInternal() && typeof window !== 'undefined' && !window.location.hostname.includes('localhost') && window.location.hostname !== '127.0.0.1') {
              window.location.href = 'https://app.hotelnozap.com.br/';
            } else {
              window.history.pushState({}, '', isAppDomain() ? '/' : '/paineladmin');
              setActiveTab('login');
            }
          }}
          onLogout={async () => {
            try {
              await supabase.auth.signOut();
            } catch { /* ignore */ }
            try {
              localStorage.removeItem('hotelnozap_user_role');
              localStorage.removeItem('hotelnozap_user_email');
              localStorage.removeItem('hotelnozap_user_name');
              localStorage.removeItem('hotelnozap_current_user');
              localStorage.removeItem('hotelnozap_sb_session');
              localStorage.removeItem('hotelnozap_hotel_atual');
              localStorage.removeItem('hotelnozap_last_authenticated_at');
              sessionStorage.clear();
            } catch { /* ignore */ }
            setCurrentUserRole('');
            
            const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
            const defaultProd = import.meta.env?.VITE_APP_BASE_URL || 'https://app.hotelnozap.com.br/';
            const targetHome = isLocalhost ? `${window.location.protocol}//${window.location.host}/` : (window.location.origin || defaultProd);
            window.location.href = targetHome;
          }}
        />
        <ModalAlternarAmbientes
          isOpen={isModalAmbientesOpen}
          onClose={() => setIsModalAmbientesOpen(false)}
          ambienteAtual="hospede"
          onSelecionarAmbiente={handleAlternarAmbiente}
          isAdmin={isMasterAdmin}
          isParceiro={isParceiroUser}
          isHotel={isHotelUser}
          isHospede={isHospedeUser}
          temCadastroHospede={userCadastros.temHospede}
          temCadastroParceiro={userCadastros.temParceiro}
          temCadastroHotel={userCadastros.temHotel}
          userEmail={(() => { try { return localStorage.getItem('hotelnozap_user_email') || ''; } catch { return ''; } })()}
          userName={(() => { try { return localStorage.getItem('hotelnozap_user_name') || 'Usuário'; } catch { return 'Usuário'; } })()}
          hotelNome={hotelNomeFantasia}
          temHotelDemo={Boolean(partnerDemoInfo?.id)}
          hotelDemoNome={partnerDemoInfo?.name}
        />
      </Suspense>
    );
  }

  if (activeTab === 'login') {
    return (
      <Suspense fallback={<PageLoadingFallback />}>
        <Login 
          onLoginSuccess={(userData) => {
            if (userData?.role) {
              setCurrentUserRole(userData.role);
            }
            const roleLower = (userData?.role || '').toLowerCase();
            if (roleLower.includes('parceiro') || roleLower.includes('franqueado')) {
              setActiveTab(prev => prev === 'cadastro-novo-hotel' ? prev : 'portal-parceiro');
              return;
            }
            if (roleLower.includes('hospede') || roleLower.includes('hóspede')) {
              window.history.pushState({}, '', '/minhaconta');
              setActiveTab('minhaconta');
              return;
            }
            if (roleLower.includes('camareira') || roleLower.includes('governanca')) {
              window.history.pushState({}, '', '/camareira');
              setActiveTab('camareira');
              return;
            }
            const isAdm = roleLower.includes('admin') || roleLower.includes('super');
            setActiveTab(isAdm ? 'admin-dashboard' : 'dashboard');
          }}
        />
      </Suspense>
    );
  }

  // ── Rota Dedicada: /camareira ou aba 'camareira' — Painel de Governança ──

  const isCamareiraRoute = (activeTab === 'camareira' && isCamareiraUser) || pathParts[0] === 'camareira';

  if (isCamareiraRoute) {
    if (!isCamareiraAuthorized) {
      const userLogged = Boolean(localStorage.getItem('hotelnozap_user_email'));
      return (
        <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center p-4">
          <div className="bg-slate-800 p-6 sm:p-8 rounded-2xl max-w-md w-full text-center border border-slate-700 space-y-4 shadow-2xl animate-in fade-in">
            <div className="w-16 h-16 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-400 flex items-center justify-center mx-auto">
              <span className="material-symbols-outlined text-3xl">block</span>
            </div>
            <div>
              <h2 className="text-xl font-black text-white">Acesso Recusado</h2>
              <p className="text-xs text-rose-300 font-semibold mt-1">Permissão Restrita à Governança</p>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Somente usuários do tipo <strong className="text-emerald-400">Camareira</strong> podem acessar esta tela.
            </p>
            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              {userLogged && (
                <button
                  type="button"
                  onClick={() => {
                    window.history.pushState({}, '', isAppDomain() ? '/' : '/paineladmin');
                    setActiveTab('dashboard');
                  }}
                  className="flex-1 px-4 py-2.5 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl text-xs cursor-pointer transition-colors"
                >
                  Voltar ao Meu Painel
                </button>
              )}
              <button
                type="button"
                onClick={async () => {
                  await handleLogout();
                }}
                className="flex-1 px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs cursor-pointer transition-colors shadow-sm"
              >
                Sair / Outra Conta
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (typeof window !== 'undefined' && window.location.pathname !== '/camareira') {
      window.history.replaceState({}, '', '/camareira');
    }

    return (
      <Suspense fallback={<PageLoadingFallback />}>
        <PainelCamareira
          currentUserRole={currentUserRole}
          activeHotel={activeHotel}
          onNavigateBack={isAdminUser ? () => {
            window.history.pushState({}, '', isAppDomain() ? '/' : '/paineladmin');
            setActiveTab(isHotelUser ? 'dashboard' : 'admin-dashboard');
          } : undefined}
          onLogout={() => handleLogout()}
        />
      </Suspense>
    );
  }

  // ── Portal do Franqueado / Parceiro (Acesso pelo Login Padrão de Acordo com Perfil) ──
  const isParceiroAuthorized = isParceiroUser || isMasterAdmin || userCadastros.temParceiro;

  // Renderização direta do Cadastro de Hotel do Parceiro (imune a redirecionamentos para Home)
  if (activeTab === 'cadastro-novo-hotel' && isParceiroAuthorized && !isMasterAdmin) {
    return (
      <div className="min-h-screen bg-[#f8f9ff] overflow-y-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
          <Suspense fallback={<RouteLoadingFallback />}>
            <FormHotel
              key={hotelToEdit ? hotelToEdit.id : 'novo-hotel-parceiro'}
              hotelToEdit={hotelToEdit}
              preselectedPartner={preselectedPartner}
              isAdmin={true}
              userRole={currentUserRole || 'parceiro'}
              onBack={() => {
                setPreselectedPartner(null);
                setHotelToEdit(null);
                setActiveTab('portal-parceiro');
              }}
              onSaveSuccess={() => {
                setPreselectedPartner(null);
                setHotelToEdit(null);
                try {
                  const storedEmail = (localStorage.getItem('hotelnozap_user_email') || '').trim().toLowerCase();
                  const storedId = localStorage.getItem('hotelnozap_user_id') || '';
                  const storedName = (localStorage.getItem('hotelnozap_user_name') || '').trim();
                  partnerDemoHotelService.buscarHotelDemo(storedId, storedEmail, storedName).then((demo) => {
                    if (demo && demo.id) {
                      setPartnerDemoInfo({ id: demo.id, name: demo.name, full: demo });
                      localStorage.setItem('hotelnozap_partner_demo_active', JSON.stringify(demo));
                    }
                  }).catch(() => {});
                } catch {}
                setActiveTab('portal-parceiro');
              }}
            />
          </Suspense>
        </div>
      </div>
    );
  }

  const isParceiroRoute = activeTab === 'portal-parceiro';

  if (isParceiroRoute) {
    if (!isParceiroAuthorized) {
      const userLogged = Boolean(localStorage.getItem('hotelnozap_user_email'));
      return (
        <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center p-4">
          <div className="bg-slate-800 p-6 sm:p-8 rounded-2xl max-w-md w-full text-center border border-slate-700 space-y-4 shadow-2xl animate-in fade-in">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto">
              <span className="material-symbols-outlined text-3xl">lock</span>
            </div>
            <div>
              <h2 className="text-xl font-black text-white">Acesso Restrito ao Franqueado</h2>
              <p className="text-xs text-emerald-300 font-semibold mt-1">Área Exclusiva para Franqueados e Parceiros</p>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {userLogged 
                ? 'Seu perfil atual não possui autorização de Franqueado/Parceiro. Acesse com uma conta de parceiro credenciado.' 
                : 'Esta área é exclusiva para parceiros credenciados Hotel no Zap. Por favor, realize o login com sua conta.'}
            </p>
            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              {userLogged && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab(isCamareiraUser ? 'camareira' : (isHotelUser ? 'dashboard' : (isMasterAdmin ? 'admin-dashboard' : 'catalogo-hoteis')));
                  }}
                  className="flex-1 px-4 py-2.5 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl text-xs cursor-pointer transition-colors"
                >
                  Meu Painel
                </button>
              )}
              <button
                type="button"
                onClick={async () => {
                  await handleLogout();
                }}
                className="flex-1 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs cursor-pointer transition-colors shadow-sm"
              >
                {userLogged ? 'Trocar de Conta' : 'Fazer Login'}
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <Suspense fallback={<PageLoadingFallback />}>
        <PortalParceiro
          onLogout={async () => {
            await handleLogout();
          }}
          onNavigateHome={() => {
            setActiveTab('catalogo-hoteis');
          }}
          onAlternarAmbiente={() => setIsModalAmbientesOpen(true)}
          onNavigateToCreateHotel={() => {
            setHotelToEdit(null);
            setActiveTab('cadastro-novo-hotel');
          }}
          onNavigateToHotelDashboard={(hotel) => {
            const freshActive: HotelAtivo = {
              id: hotel.id,
              name: hotel.name,
              category: hotel.category || 'Pousada',
              cityUf: hotel.cityUf || `${hotel.city || ''} - ${hotel.uf || ''}`,
              cnpj: hotel.cnpj || '',
              status: hotel.status || 'ativo',
              imageUrl: hotel.imageUrl || '',
              is_demo: true,
              isDemo: true,
              notes: (hotel as any).notes || '[DEMO_PARCEIRO]'
            };
            currentHotelService.setCurrentHotel(freshActive);
            setActiveHotel(freshActive);
            localStorage.setItem('hotelnozap_current_hotel', JSON.stringify(freshActive));
            localStorage.setItem('hotelnozap_hotel_atual', JSON.stringify({ id: freshActive.id, name: freshActive.name }));
            localStorage.setItem('hotelnozap_active_tab', 'dashboard');
            setActiveTab('dashboard');
          }}
        />
        <ModalAlternarAmbientes
          isOpen={isModalAmbientesOpen}
          onClose={() => setIsModalAmbientesOpen(false)}
          ambienteAtual="parceiro"
          onSelecionarAmbiente={handleAlternarAmbiente}
          isAdmin={isMasterAdmin}
          isParceiro={isParceiroUser}
          isHotel={isHotelUser}
          isHospede={isHospedeUser}
          temCadastroHospede={userCadastros.temHospede}
          temCadastroParceiro={userCadastros.temParceiro}
          temCadastroHotel={userCadastros.temHotel}
          userEmail={(() => { try { return localStorage.getItem('hotelnozap_user_email') || ''; } catch { return ''; } })()}
          userName={(() => { try { return localStorage.getItem('hotelnozap_user_name') || 'Usuário'; } catch { return 'Usuário'; } })()}
          hotelNome={hotelNomeFantasia}
          temHotelDemo={Boolean(partnerDemoInfo?.id)}
          hotelDemoNome={partnerDemoInfo?.name}
        />
      </Suspense>
    );
  }

  if (isHotelExpired && hotelCreditInfo) {
    return (
      <Suspense fallback={<PageLoadingFallback />}>
        <TelaPlanoExpirado
          hotel={activeHotel}
          infoCredito={hotelCreditInfo}
          onPlanSubscribed={async () => {
            try {
              const dbHoteis = await hoteisService.getHoteis();
              if (dbHoteis && dbHoteis.length > 0) {
                const matched = dbHoteis.find(h => h.id === activeHotel.id);
                if (matched) {
                  const freshActive: HotelAtivo = {
                    id: matched.id,
                    name: matched.name,
                    category: matched.category,
                    cityUf: matched.cityUf,
                    cnpj: matched.cnpj,
                    status: matched.status,
                    imageUrl: matched.imageUrl,
                    plan: matched.plan,
                    managerName: matched.managerName,
                    managerEmail: matched.managerEmail,
                    managerPhone: matched.managerPhone,
                    managerCpf: matched.managerCpf,
                    loginEmail: matched.loginEmail,
                    whatsapp: matched.whatsapp,
                    notes: (matched as any).notes || (matched as any).observacoes,
                    isImportedFromGoogle: (matched as any).isImportedFromGoogle
                  };
                  currentHotelService.setCurrentHotel(freshActive);
                  setActiveHotel(freshActive);
                }
              }
            } catch { /* ignore */ }
            setActiveTab('dashboard');
          }}
          onLogout={() => handleLogout()}
        />
      </Suspense>
    );
  }

  // ── FIREWALL DE SEGURANÇA MÁXIMA: BLOQUEIO DE ACESSO INDEVIDO AO DASHBOARD DO HOTEL OU MASTER ADMIN ──
  if (!isHotelUser && !isMasterAdmin) {
    if (isParceiroUser || userCadastros.temParceiro) {
      const temDemo = isDemoHotelAtivo || Boolean(partnerDemoInfo?.id) || (() => {
        try {
          const cached = localStorage.getItem('hotelnozap_partner_demo_active');
          if (cached) return true;
          const cur = currentHotelService.getCurrentHotel();
          return Boolean(cur && (cur.is_demo || (cur as any).isDemo || (cur.notes || '').includes('[DEMO_PARCEIRO') || cur.id?.startsWith('demo_')));
        } catch { return false; }
      })();

      if ((activeTab === 'dashboard' && temDemo) || activeTab === 'cadastro-novo-hotel') {
        // Permite a renderização normal do dashboard com hotel demo ativo ou o cadastro de novo hotel!
      } else if (activeTab === 'minhaconta' || activeTab === 'area-hospede') {
        window.history.replaceState({}, '', '/minhaconta');
        return (
          <Suspense fallback={<PageLoadingFallback />}>
            <AreaHospede
              userRole={currentUserRole || 'parceiro'}
              userName={localStorage.getItem('hotelnozap_user_name') || 'Parceiro'}
              userEmail={localStorage.getItem('hotelnozap_user_email') || ''}
              onNavigateToHotel={handleNavigateToHotelFromAreaHospede}
              onNavigateToSystem={() => setActiveTab('portal-parceiro')}
              onNavigateToLogin={handleNavigateToLoginFromCatalogo}
              onLogout={handleLogout}
            />
            <ModalAlternarAmbientes
              isOpen={isModalAmbientesOpen}
              onClose={() => setIsModalAmbientesOpen(false)}
              ambienteAtual="hospede"
              onSelecionarAmbiente={handleAlternarAmbiente}
              isAdmin={isMasterAdmin}
              isParceiro={isParceiroUser}
              isHotel={isHotelUser}
              isHospede={isHospedeUser}
              temCadastroHospede={userCadastros.temHospede}
              temCadastroParceiro={userCadastros.temParceiro}
              temCadastroHotel={userCadastros.temHotel}
              userEmail={(() => { try { return localStorage.getItem('hotelnozap_user_email') || ''; } catch { return ''; } })()}
              userName={(() => { try { return localStorage.getItem('hotelnozap_user_name') || 'Usuário'; } catch { return 'Usuário'; } })()}
              hotelNome={hotelNomeFantasia}
              temHotelDemo={Boolean(partnerDemoInfo?.id)}
              hotelDemoNome={partnerDemoInfo?.name}
            />
          </Suspense>
        );
      } else {
        return (
          <Suspense fallback={<PageLoadingFallback />}>
            <PortalParceiro
              onLogout={async () => {
                await handleLogout();
              }}
              onNavigateHome={() => {
                setActiveTab('catalogo-hoteis');
              }}
              onAlternarAmbiente={() => setIsModalAmbientesOpen(true)}
              onNavigateToCreateHotel={() => {
                setHotelToEdit(null);
                setActiveTab('cadastro-novo-hotel');
              }}
              onNavigateToHotelDashboard={(hotel) => {
                const freshActive: HotelAtivo = {
                  id: hotel.id,
                  name: hotel.name,
                  category: hotel.category || 'Pousada',
                  cityUf: hotel.cityUf || `${hotel.city || ''} - ${hotel.uf || ''}`,
                  cnpj: hotel.cnpj || '',
                  status: hotel.status || 'ativo',
                  imageUrl: hotel.imageUrl || '',
                  is_demo: true,
                  isDemo: true,
                  notes: (hotel as any).notes || '[DEMO_PARCEIRO]'
                };
                currentHotelService.setCurrentHotel(freshActive);
                setActiveHotel(freshActive);
                localStorage.setItem('hotelnozap_current_hotel', JSON.stringify(freshActive));
                localStorage.setItem('hotelnozap_hotel_atual', JSON.stringify({ id: freshActive.id, name: freshActive.name }));
                localStorage.setItem('hotelnozap_active_tab', 'dashboard');
                setActiveTab('dashboard');
              }}
            />
            <ModalAlternarAmbientes
              isOpen={isModalAmbientesOpen}
              onClose={() => setIsModalAmbientesOpen(false)}
              ambienteAtual="parceiro"
              onSelecionarAmbiente={handleAlternarAmbiente}
              isAdmin={isMasterAdmin}
              isParceiro={isParceiroUser}
              isHotel={isHotelUser}
              isHospede={isHospedeUser}
              temCadastroHospede={userCadastros.temHospede}
              temCadastroParceiro={userCadastros.temParceiro}
              temCadastroHotel={userCadastros.temHotel}
              userEmail={(() => { try { return localStorage.getItem('hotelnozap_user_email') || ''; } catch { return ''; } })()}
              userName={(() => { try { return localStorage.getItem('hotelnozap_user_name') || 'Usuário'; } catch { return 'Usuário'; } })()}
              hotelNome={hotelNomeFantasia}
              temHotelDemo={Boolean(partnerDemoInfo?.id)}
              hotelDemoNome={partnerDemoInfo?.name}
            />
          </Suspense>
        );
      }
    }

    if (isHospedeUser) {
      window.history.replaceState({}, '', '/minhaconta');
      return (
        <Suspense fallback={<PageLoadingFallback />}>
          <AreaHospede
            userRole={currentUserRole || 'hospede'}
            userName={localStorage.getItem('hotelnozap_user_name') || 'Hóspede'}
            userEmail={localStorage.getItem('hotelnozap_user_email') || ''}
            onNavigateToHotel={handleNavigateToHotelFromAreaHospede}
            onNavigateToSystem={() => setActiveTab('catalogo-hoteis')}
            onNavigateToLogin={handleNavigateToLoginFromCatalogo}
            onLogout={handleLogout}
          />
          <ModalAlternarAmbientes
            isOpen={isModalAmbientesOpen}
            onClose={() => setIsModalAmbientesOpen(false)}
            ambienteAtual="hospede"
            onSelecionarAmbiente={handleAlternarAmbiente}
            isAdmin={isMasterAdmin}
            isParceiro={isParceiroUser}
            isHotel={isHotelUser}
            isHospede={isHospedeUser}
            temCadastroHospede={userCadastros.temHospede}
            temCadastroParceiro={userCadastros.temParceiro}
            temCadastroHotel={userCadastros.temHotel}
            userEmail={(() => { try { return localStorage.getItem('hotelnozap_user_email') || ''; } catch { return ''; } })()}
            userName={(() => { try { return localStorage.getItem('hotelnozap_user_name') || 'Usuário'; } catch { return 'Usuário'; } })()}
            hotelNome={hotelNomeFantasia}
            temHotelDemo={Boolean(partnerDemoInfo?.id)}
            hotelDemoNome={partnerDemoInfo?.name}
          />
        </Suspense>
      );
    }

    if (isCamareiraUser) {
      window.history.replaceState({}, '', '/camareira');
      return (
        <Suspense fallback={<PageLoadingFallback />}>
          <PainelCamareira
            currentUserRole={currentUserRole}
            activeHotel={activeHotel}
            onLogout={() => handleLogout()}
          />
        </Suspense>
      );
    }

    window.history.replaceState({}, '', '/');
    return (
      <Suspense fallback={<PageLoadingFallback />}>
        <CatalogoHoteis
          onNavigateToLogin={handleNavigateToLoginFromCatalogo}
          onNavigateToHotel={handleNavigateToHotelFromCatalogo}
        />
      </Suspense>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row h-screen w-screen overflow-hidden bg-[#f8f9ff]">
      
      {/* BANNER MODO DEMONSTRAÇÃO MOBILE */}
      {isParceiroUser && isDemoHotelAtivo && (
        <div className="bg-[#002600] text-white px-3 py-1.5 flex items-center justify-between text-[11px] font-bold border-b border-emerald-500/30 z-50 lg:hidden shrink-0">
          <div className="flex items-center gap-1.5 truncate">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <span className="truncate">Hotel Demo: <strong className="text-emerald-300">{activeHotel?.name}</strong></span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('portal-parceiro')}
            className="px-2.5 py-1 bg-emerald-400 text-slate-950 font-black rounded text-[10px] flex items-center gap-1 shrink-0 cursor-pointer shadow-xs active:scale-95 transition-transform"
          >
            <span className="material-symbols-outlined text-[13px]">arrow_back</span>
            <span>Parceiro</span>
          </button>
        </div>
      )}

      {/* MOBILE TOP NAVIGATION HEADER */}
      <header 
        className="sticky top-0 z-40 flex justify-between items-center w-full px-4 h-16 border-b border-[#c6c6cd]/40 shadow-sm lg:hidden shrink-0"
        style={{ background: 'linear-gradient(to right, rgb(0, 52, 0), rgb(0, 0, 0))' }}
      >
        <div className="flex items-center gap-3">
          <button 
            onClick={() => {
              setIsProdutosSubmenuOpen(false);
              setIsMobileMenuOpen(!isMobileMenuOpen);
            }}
            aria-label="Menu"
            className="p-2 -ml-2 rounded-full hover:bg-white/10 transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-white text-2xl">
              {isMobileMenuOpen ? 'close' : 'menu'}
            </span>
          </button>
          {isMasterAdmin ? (
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-700/40 border border-emerald-500/50 flex items-center justify-center text-[#FDB116] shadow-sm shrink-0">
                <span className="material-symbols-outlined text-lg">admin_panel_settings</span>
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-black tracking-wider text-white uppercase leading-none">HOTEL NO ZAP</span>
                <span className="text-[10px] font-bold text-emerald-300 leading-tight">Admin Master</span>
              </div>
            </div>
          ) : (
            <div className="flex flex-col leading-tight min-w-0">
              <span className="text-xs font-black text-white truncate max-w-[170px]" title={hotelNomeFantasia}>{hotelNomeFantasia}</span>
              <span className="text-[10px] text-emerald-300 font-medium truncate">Olá, {currentUserName}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {/* Botão Alerta de Expiração de Plano (Mobile) */}
          {!isMasterAdmin && hotelCreditInfo && (hotelCreditInfo.status === 'alerta' || (hotelCreditInfo.diasRestantes <= 10 && hotelCreditInfo.diasRestantes > 0)) && (
            <button
              type="button"
              onClick={() => setIsModalAlertaExpiracaoOpen(true)}
              className="relative px-2 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-400/50 font-bold text-[11px] flex items-center gap-1 transition-all cursor-pointer animate-pulse"
              title="Seu plano está prestes a expirar. Clique para renovar agora."
            >
              <span className="material-symbols-outlined text-sm text-amber-400">hourglass_top</span>
              <span>{hotelCreditInfo.diasRestantes}d</span>
            </button>
          )}

          {/* Botão Reservas do Dia (Mobile - Exclusivo Hotel, Gerente e Recepção) */}
          {!isMasterAdmin && (isPerfilHotel || isGerente || isRecepcao) && (
            <button
              type="button"
              onClick={() => setIsModalReservasDiaOpen(true)}
              className="relative p-1.5 rounded-lg bg-emerald-950/60 hover:bg-emerald-900 text-emerald-200 border border-emerald-500/40 font-bold text-xs flex items-center justify-center transition-all cursor-pointer"
              title="Reservas do Dia & Alertas"
            >
              <span className="material-symbols-outlined text-lg text-emerald-300">today</span>
              {totalReservasDiaCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-400 text-emerald-950 text-[9px] flex items-center justify-center font-black animate-pulse">
                  {totalReservasDiaCount}
                </span>
              )}
            </button>
          )}

          <NotificationSystem isMobile={true} onNavigateTab={(tab) => setActiveTab(tab)} currentUserRole={currentUserRole} />
          
          <div 
            className="relative ml-2 user-menu-container"
            onMouseEnter={handleUserMenuEnter}
            onMouseLeave={handleUserMenuLeave}
          >
            <button 
              type="button"
              onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
              onMouseEnter={handleUserMenuEnter}
              className="w-8 h-8 rounded-full bg-[#131b2e] border border-[#c6c6cd]/40 overflow-hidden flex-shrink-0 flex items-center justify-center font-bold text-xs text-white cursor-pointer shadow-xs"
            >
              {userInitials}
            </button>

            {/* MENU SUSPENSO MOBILE (PERFIL, AJUDA E SAIR) */}
            {isUserMenuOpen && (
              <div 
                onMouseEnter={handleUserMenuEnter}
                onMouseLeave={handleUserMenuLeave}
                className="absolute right-0 top-full mt-2 w-56 bg-white rounded-2xl border border-slate-200 shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150 before:absolute before:-top-4 before:left-0 before:w-full before:h-4 before:content-['']"
              >
                <div className="p-2.5 border-b border-slate-100 bg-slate-50/50 rounded-xl mb-1">
                  <div className="font-extrabold text-slate-900 text-xs truncate">
                    {(() => { try { return localStorage.getItem('hotelnozap_user_name') || 'Usuário'; } catch { return 'Usuário'; } })() + ' (' + currentUserRole + ')'}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">
                    {(() => { try { return localStorage.getItem('hotelnozap_user_email') || ''; } catch { return ''; } })()}
                  </div>
                  <div className="mt-2 pt-1.5 border-t border-slate-200/60 flex items-center justify-between">
                    <span className="text-[9px] font-semibold text-slate-500">Tipo:</span>
                    <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                      {currentUserRole || 'Hotel'}
                    </span>
                  </div>
                </div>

                <div className="space-y-0.5">
                  {isMasterAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('admin-dashboard');
                        setIsUserMenuOpen(false);
                      }}
                      className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-bold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 transition-colors text-left cursor-pointer border border-emerald-200/60 mb-1"
                    >
                      <span className="material-symbols-outlined text-base text-emerald-700">admin_panel_settings</span>
                      <span>Área Administrativa Master</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('perfil');
                      setIsUserMenuOpen(false);
                    }}
                    className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors text-left cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-base text-emerald-700">account_circle</span>
                    <span>Meu Perfil (Minha Conta)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      alert('Central de Suporte & Documentação Hotel no Zap');
                      setIsUserMenuOpen(false);
                    }}
                    className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors text-left cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-base text-blue-600">help_outline</span>
                    <span>Ajuda</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsInactivityConfigModalOpen(true);
                      setIsUserMenuOpen(false);
                    }}
                    className="w-full px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="material-symbols-outlined text-base text-amber-600">timer</span>
                      <span>Sessão & Inatividade</span>
                    </div>
                    <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full ${
                      !autoLogoutEnabled 
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' 
                        : autoLogoutDuration === '8h' 
                          ? 'bg-amber-100 text-amber-800 border border-amber-200' 
                          : 'bg-blue-100 text-blue-800 border border-blue-200'
                    }`}>
                      {!autoLogoutEnabled ? '24h' : autoLogoutDuration === '8h' ? '8h' : '30m'}
                    </span>
                  </button>

                  <div className="border-t border-slate-100 my-1"></div>

                  <button
                    type="button"
                    onClick={() => handleLogout()}
                    className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-bold text-red-600 hover:bg-red-50 transition-colors text-left cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-base text-red-600">logout</span>
                    <span>Sair</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* MOBILE DRAWER OVERLAY & MENU (1:1 com a imagem anexada) */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-[100] flex lg:hidden">
          {/* Backdrop escurecido */}
          <div 
            onClick={() => {
              setIsProdutosSubmenuOpen(false);
              setIsMobileMenuOpen(false);
            }}
            className="absolute inset-0 bg-black/50 backdrop-blur-xs"
          ></div>

          {/* Drawer Sidebar */}
          <aside 
            className="relative w-[285px] h-full flex flex-col shadow-xl z-10"
            style={{ background: 'linear-gradient(180deg, #003400 0%, #000000 100%)' }}
          >
            {/* Drawer Header com Botão de Recolher */}
            <div className="py-4 px-4 border-b border-white/10 shrink-0 flex items-center justify-between">
              {isMasterAdmin ? (
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-400 font-bold shadow-md shrink-0">
                    <span className="material-symbols-outlined text-2xl">admin_panel_settings</span>
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-black text-base text-white leading-tight tracking-wide">
                      HOTEL NO ZAP
                    </span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-400/20 text-emerald-300 border border-emerald-400/30 uppercase tracking-wider w-fit mt-0.5">
                      Super Admin Master
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2.5 min-w-0">
                  <ZapHotelLogo size={32} className="shrink-0" />
                  <div className="flex flex-col min-w-0">
                    <span className="font-black text-base text-white leading-tight tracking-tight truncate">
                      Hotel no Zap
                    </span>
                    <span className="text-[10px] font-bold text-[#6cf8bb] tracking-wider uppercase truncate mt-0.5">
                      Hospedagem Digital
                    </span>
                  </div>
                </div>
              )}
              <button 
                onClick={() => {
                  setIsProdutosSubmenuOpen(false);
                  setIsMobileMenuOpen(false);
                }}
                aria-label="Recolher Menu"
                className="p-1.5 rounded-lg hover:bg-white/10 text-white/80 hover:text-white transition-colors cursor-pointer flex items-center justify-center"
                title="Recolher Menu"
              >
                <span className="material-symbols-outlined text-2xl">menu_open</span>
              </button>
            </div>

            {/* Navigation Items */}
            <nav className="flex-1 min-h-0 py-4 overflow-y-auto no-scrollbar">
              {isMasterAdmin ? (
                <div className="flex flex-col gap-1 px-3 text-sm">
                  <div className="px-3 pt-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-400/70">
                    Visão Geral
                  </div>

                  <button
                    type="button"
                    onClick={() => { setActiveTab('admin-dashboard'); setIsMobileMenuOpen(false); }}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                      activeTab === 'admin-dashboard'
                        ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                        : 'text-white/80 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className={`material-symbols-outlined ${activeTab === 'admin-dashboard' ? 'text-emerald-400' : ''}`}>dashboard</span>
                    <span>Dashboard</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setActiveTab('cadastro-hoteis'); setIsMobileMenuOpen(false); }}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                      activeTab === 'cadastro-hoteis' || activeTab === 'cadastro-novo-hotel'
                        ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                        : 'text-white/80 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className={`material-symbols-outlined ${activeTab === 'cadastro-hoteis' || activeTab === 'cadastro-novo-hotel' ? 'text-emerald-400' : ''}`}>domain</span>
                    <span>Hotéis &amp; Pousadas</span>
                    <span className="ml-auto text-xs font-semibold px-2 py-0.5 rounded-full bg-white/10 text-emerald-300">
                      {adminCounts.hoteis}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setActiveTab('categorias-hoteis'); setIsMobileMenuOpen(false); }}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                      activeTab === 'categorias-hoteis' || activeTab === 'cadastro-categoria-hotel'
                        ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                        : 'text-white/80 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className={`material-symbols-outlined ${activeTab === 'categorias-hoteis' || activeTab === 'cadastro-categoria-hotel' ? 'text-emerald-400' : ''}`}>category</span>
                    <span>Categorias de Hotéis</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setActiveTab('status-quartos'); setIsMobileMenuOpen(false); }}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                      activeTab === 'status-quartos'
                        ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                        : 'text-white/80 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className={`material-symbols-outlined ${activeTab === 'status-quartos' ? 'text-emerald-400' : ''}`}>room_preferences</span>
                    <span>Status dos Quartos</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setActiveTab('parceiros'); setIsMobileMenuOpen(false); }}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                      activeTab === 'parceiros' || activeTab === 'cadastro-parceiro'
                        ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                        : 'text-white/80 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className={`material-symbols-outlined ${activeTab === 'parceiros' || activeTab === 'cadastro-parceiro' ? 'text-emerald-400' : ''}`}>handshake</span>
                    <span>Parceiros</span>
                    <span className="ml-auto text-xs font-semibold px-2 py-0.5 rounded-full bg-white/10 text-amber-300">
                      {adminCounts.parceiros}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setActiveTab('planos'); setIsMobileMenuOpen(false); }}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                      activeTab === 'planos' || activeTab === 'cadastro-plano'
                        ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                        : 'text-white/80 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className={`material-symbols-outlined ${activeTab === 'planos' || activeTab === 'cadastro-plano' ? 'text-emerald-400' : ''}`}>loyalty</span>
                    <span>Planos &amp; Assinaturas</span>
                    <span className="ml-auto text-xs font-semibold px-2 py-0.5 rounded-full bg-white/10 text-emerald-300">
                      {adminCounts.planos}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setActiveTab('cupons'); setIsMobileMenuOpen(false); }}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                      activeTab === 'cupons' || activeTab === 'cadastro-cupom'
                        ? 'bg-white/10 text-white font-medium border-l-4 border-amber-400'
                        : 'text-white/80 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className={`material-symbols-outlined ${activeTab === 'cupons' || activeTab === 'cadastro-cupom' ? 'text-amber-300' : 'text-amber-400'}`}>confirmation_number</span>
                    <span>Cupons de Desconto</span>
                    <span className="ml-auto text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300">
                      {adminCounts.cupons > 0 ? adminCounts.cupons : 'Novo'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setActiveTab('creditos-saas'); setIsMobileMenuOpen(false); }}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                      activeTab === 'creditos-saas'
                        ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                        : 'text-white/80 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className={`material-symbols-outlined ${activeTab === 'creditos-saas' ? 'text-emerald-400' : ''}`}>fact_check</span>
                    <span>Controle de Planos &amp; Créditos</span>
                    <span className="ml-auto text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300">
                      Gestão
                    </span>
                  </button>

                  <div className="px-3 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-400/70">
                    Infraestrutura &amp; SaaS
                  </div>

                  <button
                    type="button"
                    onClick={() => { setActiveTab('admin-conexoes'); setIsMobileMenuOpen(false); }}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                      activeTab === 'admin-conexoes'
                        ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                        : 'text-white/80 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className={`material-symbols-outlined ${activeTab === 'admin-conexoes' ? 'text-emerald-400' : ''}`}>sync_alt</span>
                    <span>Conexões WhatsApp</span>
                    <span className="ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white/10 text-slate-300">
                      {globalWhatsappCount}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setActiveTab('disparador-google'); setIsMobileMenuOpen(false); }}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                      activeTab === 'disparador-google'
                        ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                        : 'text-white/80 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className={`material-symbols-outlined ${activeTab === 'disparador-google' ? 'text-emerald-400' : ''}`}>send_to_mobile</span>
                    <span>Disparador Google</span>
                    <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                      Antibloqueio
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setActiveTab('radar-cliques'); setIsMobileMenuOpen(false); }}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                      activeTab === 'radar-cliques'
                        ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                        : 'text-white/80 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className={`material-symbols-outlined ${activeTab === 'radar-cliques' ? 'text-emerald-400' : ''}`}>radar</span>
                    <span>Radar de Cliques</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setActiveTab('super-agente-vendedor'); setIsMobileMenuOpen(false); }}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                      activeTab === 'super-agente-vendedor'
                        ? 'bg-white/10 text-white font-medium border-l-4 border-amber-400'
                        : 'text-white/80 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className={`material-symbols-outlined ${activeTab === 'super-agente-vendedor' ? 'text-amber-400' : ''}`}>smart_toy</span>
                    <span>Super Agente Vendedor</span>
                    <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300">
                      IA VIP
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setActiveTab('admin-notificacoes'); setIsMobileMenuOpen(false); }}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                      activeTab === 'admin-notificacoes'
                        ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                        : 'text-white/80 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className={`material-symbols-outlined ${activeTab === 'admin-notificacoes' ? 'text-emerald-400' : ''}`}>campaign</span>
                    <span>Notificações</span>
                    <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300">
                      Nativo
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setActiveTab('admin-financeiro'); setIsMobileMenuOpen(false); }}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                      activeTab === 'admin-financeiro'
                        ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                        : 'text-white/80 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className={`material-symbols-outlined ${activeTab === 'admin-financeiro' ? 'text-emerald-400' : ''}`}>payments</span>
                    <span>Receita &amp; Repasses</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setActiveTab('usuarios'); setIsMobileMenuOpen(false); }}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                      activeTab === 'usuarios' || activeTab === 'cadastro-usuario'
                        ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                        : 'text-white/80 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className={`material-symbols-outlined ${activeTab === 'usuarios' || activeTab === 'cadastro-usuario' ? 'text-emerald-400' : ''}`}>manage_accounts</span>
                    <span>Usuários Administrativos</span>
                  </button>

                  {/* Menu Configurações com Submenu Mercado Pago e Parâmetros */}
                  <div className="flex flex-col gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsAdminConfigSubmenuOpen(!isAdminConfigSubmenuOpen)}
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                        activeTab === 'admin-config' || activeTab === 'config-mercado-pago' || activeTab === 'config-infinitepay'
                          ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                          : 'text-white/80 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className={`material-symbols-outlined ${(activeTab === 'admin-config' || activeTab === 'config-mercado-pago' || activeTab === 'config-infinitepay') ? 'text-emerald-400' : ''}`}>
                          settings
                        </span>
                        <span>Configurações</span>
                      </div>
                      <span className="material-symbols-outlined text-lg transition-transform duration-200">
                        {isAdminConfigSubmenuOpen ? 'expand_less' : 'expand_more'}
                      </span>
                    </button>

                    {isAdminConfigSubmenuOpen && (
                      <div className="ml-4 pl-3 border-l border-white/10 flex flex-col gap-1 py-1">
                        <button
                          type="button"
                          onClick={() => { setAdminParametrosTab('integracoes'); setActiveTab('admin-config'); setIsMobileMenuOpen(false); }}
                          className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                            activeTab === 'admin-config' && adminParametrosTab !== 'marketing'
                              ? 'bg-emerald-500/20 text-emerald-300 font-bold'
                              : 'text-white/80 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          <span className="material-symbols-outlined text-base">settings_suggest</span>
                          <span>Parâmetros do Sistema</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => { setActiveTab('config-mercado-pago'); setIsMobileMenuOpen(false); }}
                          className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                            activeTab === 'config-mercado-pago'
                              ? 'bg-emerald-500/20 text-emerald-300 font-bold'
                              : 'text-white/80 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          <span className="material-symbols-outlined text-base">payments</span>
                          <span>Mercado Pago</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => { setActiveTab('config-infinitepay'); setIsMobileMenuOpen(false); }}
                          className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                            activeTab === 'config-infinitepay'
                              ? 'bg-emerald-500/20 text-emerald-300 font-bold'
                              : 'text-white/80 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          <span className="material-symbols-outlined text-base">bolt</span>
                          <span>InfinitePay (Pix)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => { setAdminParametrosTab('marketing'); setActiveTab('admin-config'); setIsMobileMenuOpen(false); }}
                          className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                            activeTab === 'admin-config' && adminParametrosTab === 'marketing'
                              ? 'bg-emerald-500/20 text-emerald-300 font-bold'
                              : 'text-white/80 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          <span className="material-symbols-outlined text-base">campaign</span>
                          <span>Pixel, Meta Tags & Analytics</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => { setActiveTab('logs-sistema'); setIsMobileMenuOpen(false); }}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                      activeTab === 'logs-sistema'
                        ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                        : 'text-white/80 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className={`material-symbols-outlined ${activeTab === 'logs-sistema' ? 'text-emerald-400' : ''}`}>manage_search</span>
                    <span>Logs do Sistema</span>
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-1 px-2">
                  {menuItems.map((item) => {
                    const isProdutoMenu = item.id === 'produto';
                    const isConfigMenu = item.id === 'config';
                    const isActive = activeTab === item.id || 
                                     (isProdutoMenu && (activeTab === 'produto-categorias' || activeTab === 'produto-estoque' || activeTab === 'pedidos-cardapio')) ||
                                     (isConfigMenu && (activeTab === 'config' || activeTab === 'config-hotel' || activeTab === 'config-mercado-pago' || activeTab === 'config-infinitepay'));

                    return (
                      <div key={item.id} className="flex flex-col gap-0.5 shrink-0">
                        <button
                          onClick={() => {
                            if (item.id === 'catalogo-hoteis') {
                              const url = getLoggedHotelUrl();
                              window.open(url, '_blank');
                              setIsMobileMenuOpen(false);
                              return;
                            }
                            if (isProdutoMenu) {
                              setIsProdutosSubmenuOpen(!isProdutosSubmenuOpen);
                              setIsConfigSubmenuOpen(false);
                              return;
                            }
                            if (isConfigMenu) {
                              setIsConfigSubmenuOpen(!isConfigSubmenuOpen);
                              setIsProdutosSubmenuOpen(false);
                              return;
                            }
                            setActiveTab(item.id);
                            setIsMobileMenuOpen(false);
                          }}
                          className={`flex items-center justify-between px-4 py-3 rounded-xl transition-all cursor-pointer ${
                            isActive
                              ? 'bg-[#10B981] text-white font-semibold shadow-md'
                              : 'text-white/80 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span className="material-symbols-outlined text-xl">
                              {item.icon}
                            </span>
                            <span className="text-sm font-medium">{item.label}</span>
                          </div>

                          {item.id === 'catalogo-hoteis' && (
                            <span className="material-symbols-outlined text-base text-white/60">
                              open_in_new
                            </span>
                          )}

                          {(isProdutoMenu || isConfigMenu) && (
                            <span className="material-symbols-outlined text-lg transition-transform duration-200">
                              {(isProdutoMenu ? isProdutosSubmenuOpen : isConfigSubmenuOpen) ? 'expand_less' : 'expand_more'}
                            </span>
                          )}
                        </button>

                        {/* SUBMENU PRODUTOS MOBILE */}
                        {isProdutoMenu && isProdutosSubmenuOpen && (
                          <div className="flex flex-col gap-1 pl-10 pr-2 py-1">
                            <button
                              onClick={() => {
                                setActiveTab('pedidos-cardapio');
                                setIsProdutosSubmenuOpen(false);
                                setIsMobileMenuOpen(false);
                              }}
                              className={
                                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors text-left w-full cursor-pointer " +
                                (activeTab === 'pedidos-cardapio'
                                  ? 'bg-[#6cf8bb]/30 text-[#6cf8bb]'
                                  : 'text-white/80 hover:bg-white/10 hover:text-white')
                              }
                            >
                              <span className="material-symbols-outlined text-base">receipt_long</span>
                              <span>Pedidos do Cardápio</span>
                            </button>

                            <button
                              onClick={() => {
                                setActiveTab('produto-categorias');
                                setIsProdutosSubmenuOpen(false);
                                setIsMobileMenuOpen(false);
                              }}
                              className={
                                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors text-left w-full cursor-pointer " +
                                (activeTab === 'produto-categorias'
                                  ? 'bg-[#6cf8bb]/30 text-[#6cf8bb]'
                                  : 'text-white/80 hover:bg-white/10 hover:text-white')
                              }
                            >
                              <span className="material-symbols-outlined text-base">category</span>
                              <span>Categorias</span>
                            </button>

                            <button
                              onClick={() => {
                                setActiveTab('produto-estoque');
                                setIsProdutosSubmenuOpen(false);
                                setIsMobileMenuOpen(false);
                              }}
                              className={
                                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors text-left w-full cursor-pointer " +
                                (activeTab === 'produto-estoque'
                                  ? 'bg-[#6cf8bb]/30 text-[#6cf8bb]'
                                  : 'text-white/80 hover:bg-white/10 hover:text-white')
                              }
                            >
                              <span className="material-symbols-outlined text-base">inventory</span>
                              <span>Estoque</span>
                            </button>
                          </div>
                        )}

                        {/* SUBMENU CONFIGURAÇÕES MOBILE */}
                        {isConfigMenu && isConfigSubmenuOpen && (
                          <div className="flex flex-col gap-1 pl-10 pr-2 py-1">
                            <button
                              onClick={() => {
                                setActiveTab('config-hotel');
                                setIsConfigSubmenuOpen(false);
                                setIsMobileMenuOpen(false);
                              }}
                              className={
                                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors text-left w-full cursor-pointer " +
                                (activeTab === 'config-hotel' || activeTab === 'config'
                                  ? 'bg-[#6cf8bb]/30 text-[#6cf8bb]'
                                  : 'text-white/80 hover:bg-white/10 hover:text-white')
                              }
                            >
                              <span className="material-symbols-outlined text-base">tune</span>
                              <span>Geral, Horários & LGPD</span>
                            </button>

                            <button
                              onClick={() => {
                                setActiveTab('config-mercado-pago');
                                setIsConfigSubmenuOpen(false);
                                setIsMobileMenuOpen(false);
                              }}
                              className={
                                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors text-left w-full cursor-pointer " +
                                (activeTab === 'config-mercado-pago'
                                  ? 'bg-[#6cf8bb]/30 text-[#6cf8bb]'
                                  : 'text-white/80 hover:bg-white/10 hover:text-white')
                              }
                            >
                              <span className="material-symbols-outlined text-base">payments</span>
                              <span>Mercado Pago</span>
                            </button>

                            <button
                              onClick={() => {
                                setActiveTab('config-infinitepay');
                                setIsConfigSubmenuOpen(false);
                                setIsMobileMenuOpen(false);
                              }}
                              className={
                                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors text-left w-full cursor-pointer " +
                                (activeTab === 'config-infinitepay'
                                  ? 'bg-[#6cf8bb]/30 text-[#6cf8bb]'
                                  : 'text-white/80 hover:bg-white/10 hover:text-white')
                              }
                            >
                              <span className="material-symbols-outlined text-base">bolt</span>
                              <span>InfinitePay</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </nav>

            {/* Drawer Footer / Logout */}
            <div className="p-4 border-t border-white/10 shrink-0 bg-[#000000]">
              {isMasterAdmin ? (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg bg-white/5 border border-white/10">
                    <div className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300 font-bold text-xs shrink-0">
                      <span className="material-symbols-outlined text-base">shield_person</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-white truncate">
                        {(() => { try { return localStorage.getItem('hotelnozap_user_name') || 'Usuário'; } catch { return 'Usuário'; } })() + ' (Você)'}
                      </p>
                      <p className="text-[10px] text-emerald-300/80 truncate font-mono">
                        {(() => { try { return localStorage.getItem('hotelnozap_user_email') || ''; } catch { return ''; } })()}
                      </p>
                    </div>
                  </div>
                  <button 
                    onClick={() => handleLogout()}
                    className="flex items-center gap-2.5 w-full px-3 py-2 rounded-lg hover:bg-red-500/20 text-white transition-colors text-xs font-medium cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-base">logout</span>
                    <span>Sair da Conta Master</span>
                  </button>
                </div>
              ) : (
                <button 
                  onClick={() => handleLogout()}
                  className="flex items-center gap-4 w-full px-4 py-3 rounded-lg hover:bg-red-500/10 transition-colors text-white cursor-pointer"
                >
                  <span className="material-symbols-outlined">logout</span>
                  <span className="text-sm font-medium">Sair</span>
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* DESKTOP FIXED SIDEBAR */}
      {isMasterAdmin ? (
        <aside 
          className="hidden lg:flex flex-col fixed left-0 top-0 h-full w-72 z-40 text-white overflow-hidden justify-between border-r border-emerald-950/40"
          style={{ background: 'linear-gradient(180deg, #003400 0%, #000000 100%)' }}
        >
          <div className="overflow-y-auto no-scrollbar">
            {/* Top Brand */}
            <div className="px-6 py-6 border-b border-white/10 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-400 font-extrabold text-xl shadow-inner">
                <span className="material-symbols-outlined text-2xl">admin_panel_settings</span>
              </div>
              <div>
                <h1 className="font-bold text-lg tracking-wider text-white">HOTEL NO ZAP</h1>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-400/20 text-emerald-300 border border-emerald-400/30 uppercase tracking-wider">
                  Super Admin Master
                </span>
              </div>
            </div>

            {/* Navigation Links */}
            <nav className="p-4 space-y-1.5 text-sm">
              <div className="px-3 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-400/70">
                Visão Geral
              </div>

              <button 
                type="button"
                onClick={() => setActiveTab('admin-dashboard')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                  activeTab === 'admin-dashboard'
                    ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                    : 'text-white/80 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className={`material-symbols-outlined ${activeTab === 'admin-dashboard' ? 'text-emerald-400' : ''}`}>dashboard</span>
                <span>Dashboard</span>
              </button>

              <button 
                type="button"
                onClick={() => setActiveTab('cadastro-hoteis')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                  activeTab === 'cadastro-hoteis' || activeTab === 'cadastro-novo-hotel'
                    ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                    : 'text-white/80 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className={`material-symbols-outlined ${activeTab === 'cadastro-hoteis' || activeTab === 'cadastro-novo-hotel' ? 'text-emerald-400' : ''}`}>domain</span>
                <span>Hotéis &amp; Pousadas</span>
                <span className="ml-auto text-xs font-semibold px-2 py-0.5 rounded-full bg-white/10 text-emerald-300">
                  {adminCounts.hoteis}
                </span>
              </button>

              <button 
                type="button"
                onClick={() => setActiveTab('categorias-hoteis')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                  activeTab === 'categorias-hoteis' || activeTab === 'cadastro-categoria-hotel'
                    ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                    : 'text-white/80 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className={`material-symbols-outlined ${activeTab === 'categorias-hoteis' || activeTab === 'cadastro-categoria-hotel' ? 'text-emerald-400' : ''}`}>category</span>
                <span>Categorias de Hotéis</span>
              </button>

              <button 
                type="button"
                onClick={() => setActiveTab('status-quartos')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                  activeTab === 'status-quartos'
                    ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                    : 'text-white/80 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className={`material-symbols-outlined ${activeTab === 'status-quartos' ? 'text-emerald-400' : ''}`}>room_preferences</span>
                <span>Status dos Quartos</span>
              </button>

              <button 
                type="button"
                onClick={() => setActiveTab('parceiros')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                  activeTab === 'parceiros' || activeTab === 'cadastro-parceiro'
                    ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                    : 'text-white/80 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className={`material-symbols-outlined ${activeTab === 'parceiros' || activeTab === 'cadastro-parceiro' ? 'text-emerald-400' : ''}`}>handshake</span>
                <span>Parceiros</span>
                <span className="ml-auto text-xs font-semibold px-2 py-0.5 rounded-full bg-white/10 text-amber-300">
                  {adminCounts.parceiros}
                </span>
              </button>

              <button 
                type="button"
                onClick={() => setActiveTab('planos')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                  activeTab === 'planos' || activeTab === 'cadastro-plano'
                    ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                    : 'text-white/80 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className={`material-symbols-outlined ${activeTab === 'planos' || activeTab === 'cadastro-plano' ? 'text-emerald-400' : ''}`}>loyalty</span>
                <span>Planos &amp; Assinaturas</span>
                <span className="ml-auto text-xs font-semibold px-2 py-0.5 rounded-full bg-white/10 text-emerald-300">
                  {adminCounts.planos}
                </span>
              </button>

              <button 
                type="button"
                onClick={() => setActiveTab('cupons')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                  activeTab === 'cupons' || activeTab === 'cadastro-cupom'
                    ? 'bg-white/10 text-white font-medium border-l-4 border-amber-400'
                    : 'text-white/80 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className={`material-symbols-outlined ${activeTab === 'cupons' || activeTab === 'cadastro-cupom' ? 'text-amber-300' : 'text-amber-400'}`}>confirmation_number</span>
                <span>Cupons de Desconto</span>
                <span className="ml-auto text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300">
                  {adminCounts.cupons > 0 ? adminCounts.cupons : 'Novo'}
                </span>
              </button>

              <button 
                type="button"
                onClick={() => setActiveTab('creditos-saas')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                  activeTab === 'creditos-saas'
                    ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                    : 'text-white/80 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className={`material-symbols-outlined ${activeTab === 'creditos-saas' ? 'text-emerald-400' : ''}`}>fact_check</span>
                <span>Controle de Planos &amp; Créditos</span>
                <span className="ml-auto text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300">
                  Gestão
                </span>
              </button>

              <div className="px-3 pt-4 pb-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-400/70">
                Infraestrutura &amp; SaaS
              </div>

              <button 
                type="button"
                onClick={() => setActiveTab('admin-conexoes')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                  activeTab === 'admin-conexoes'
                    ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                    : 'text-white/80 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className={`material-symbols-outlined ${activeTab === 'admin-conexoes' ? 'text-emerald-400' : ''}`}>sync_alt</span>
                <span>Conexões WhatsApp</span>
                <span className="ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white/10 text-slate-300">
                  {globalWhatsappCount}
                </span>
              </button>

              <button 
                type="button"
                onClick={() => setActiveTab('disparador-google')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                  activeTab === 'disparador-google'
                    ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                    : 'text-white/80 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className={`material-symbols-outlined ${activeTab === 'disparador-google' ? 'text-emerald-400' : ''}`}>send_to_mobile</span>
                <span>Disparador Google</span>
                <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                  Antibloqueio
                </span>
              </button>

              <button 
                type="button"
                onClick={() => setActiveTab('radar-cliques')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                  activeTab === 'radar-cliques'
                    ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                    : 'text-white/80 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className={`material-symbols-outlined ${activeTab === 'radar-cliques' ? 'text-emerald-400' : ''}`}>radar</span>
                <span>Radar de Cliques</span>
              </button>

              <button 
                type="button"
                onClick={() => setActiveTab('super-agente-vendedor')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                  activeTab === 'super-agente-vendedor'
                    ? 'bg-white/10 text-white font-medium border-l-4 border-amber-400'
                    : 'text-white/80 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className={`material-symbols-outlined ${activeTab === 'super-agente-vendedor' ? 'text-amber-400' : ''}`}>smart_toy</span>
                <span>Super Agente Vendedor</span>
                <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300">
                  IA VIP
                </span>
              </button>

              <button 
                type="button"
                onClick={() => setActiveTab('admin-notificacoes')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                  activeTab === 'admin-notificacoes'
                    ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                    : 'text-white/80 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className={`material-symbols-outlined ${activeTab === 'admin-notificacoes' ? 'text-emerald-400' : ''}`}>campaign</span>
                <span>Notificações</span>
                <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300">
                  Nativo
                </span>
              </button>

              <button 
                type="button"
                onClick={() => setActiveTab('admin-financeiro')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                  activeTab === 'admin-financeiro'
                    ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                    : 'text-white/80 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className={`material-symbols-outlined ${activeTab === 'admin-financeiro' ? 'text-emerald-400' : ''}`}>payments</span>
                <span>Receita &amp; Repasses</span>
              </button>

              <button 
                type="button"
                onClick={() => setActiveTab('usuarios')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                  activeTab === 'usuarios' || activeTab === 'cadastro-usuario'
                    ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                    : 'text-white/80 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className={`material-symbols-outlined ${activeTab === 'usuarios' || activeTab === 'cadastro-usuario' ? 'text-emerald-400' : ''}`}>manage_accounts</span>
                <span>Usuários Administrativos</span>
              </button>

              {/* Menu Configurações com Submenu Mercado Pago e Parâmetros */}
              <div className="flex flex-col gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsAdminConfigSubmenuOpen(!isAdminConfigSubmenuOpen)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                    activeTab === 'admin-config' || activeTab === 'config-mercado-pago'
                      ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                      : 'text-white/80 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className={`material-symbols-outlined ${(activeTab === 'admin-config' || activeTab === 'config-mercado-pago' || activeTab === 'config-infinitepay') ? 'text-emerald-400' : ''}`}>
                      settings
                    </span>
                    <span>Configurações</span>
                  </div>
                  <span className="material-symbols-outlined text-lg transition-transform duration-200">
                    {isAdminConfigSubmenuOpen ? 'expand_less' : 'expand_more'}
                  </span>
                </button>

                {isAdminConfigSubmenuOpen && (
                  <div className="ml-4 pl-3 border-l border-white/10 flex flex-col gap-1 py-1">
                    <button
                      type="button"
                      onClick={() => { setAdminParametrosTab('integracoes'); setActiveTab('admin-config'); }}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                        activeTab === 'admin-config' && adminParametrosTab !== 'marketing'
                          ? 'bg-emerald-500/20 text-emerald-300 font-bold'
                          : 'text-white/80 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <span className="material-symbols-outlined text-base">settings_suggest</span>
                      <span>Parâmetros do Sistema</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('config-mercado-pago')}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                        activeTab === 'config-mercado-pago'
                          ? 'bg-emerald-500/20 text-emerald-300 font-bold'
                          : 'text-white/80 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <span className="material-symbols-outlined text-base">payments</span>
                      <span>Mercado Pago</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('config-infinitepay')}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                        activeTab === 'config-infinitepay'
                          ? 'bg-emerald-500/20 text-emerald-300 font-bold'
                          : 'text-white/80 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <span className="material-symbols-outlined text-base">bolt</span>
                      <span>InfinitePay (Pix)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => { setAdminParametrosTab('marketing'); setActiveTab('admin-config'); }}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                        activeTab === 'admin-config' && adminParametrosTab === 'marketing'
                          ? 'bg-emerald-500/20 text-emerald-300 font-bold'
                          : 'text-white/80 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <span className="material-symbols-outlined text-base">campaign</span>
                      <span>Pixel, Meta Tags & Analytics</span>
                    </button>
                  </div>
                )}
              </div>

              <button 
                type="button"
                onClick={() => setActiveTab('logs-sistema')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-left cursor-pointer ${
                  activeTab === 'logs-sistema'
                    ? 'bg-white/10 text-white font-medium border-l-4 border-emerald-400'
                    : 'text-white/80 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className={`material-symbols-outlined ${activeTab === 'logs-sistema' ? 'text-emerald-400' : ''}`}>manage_search</span>
                <span>Logs do Sistema</span>
              </button>
            </nav>
          </div>

          {/* Bottom User Section */}
          <div className="p-4 border-t border-white/10 space-y-3 shrink-0">
            <div className="flex items-center gap-3 px-2 py-2 rounded-xl bg-white/5 border border-white/10">
              <div className="w-9 h-9 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300 font-bold text-sm shrink-0">
                <span className="material-symbols-outlined text-lg">shield_person</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-white truncate">
                  {(() => { try { return localStorage.getItem('hotelnozap_user_name') || 'Usuário'; } catch { return 'Usuário'; } })() + ' (Você)'}
                </p>
                <p className="text-[11px] text-emerald-300/80 truncate font-mono">
                  {(() => { try { return localStorage.getItem('hotelnozap_user_email') || ''; } catch { return ''; } })()}
                </p>
              </div>
            </div>
            {/* Botão Alternar Telas Master Admin */}
            <button
              type="button"
              onClick={() => setIsModalAmbientesOpen(true)}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-black transition-all cursor-pointer shadow-md"
              title="Alternar entre Telas e Ambientes"
            >
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-base">sync_alt</span>
                <span>Alternar Telas</span>
              </div>
              <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-slate-950 text-emerald-300 font-extrabold">
                Trocar
              </span>
            </button>

            <button 
              type="button"
              onClick={() => handleLogout()}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-white/90 hover:text-white hover:bg-red-500/20 text-sm font-medium transition-colors text-left cursor-pointer"
            >
              <span className="material-symbols-outlined text-lg">logout</span>
              <span>Sair da Conta Master</span>
            </button>
          </div>
        </aside>
      ) : (
        <aside className="hidden lg:flex flex-col fixed left-0 top-0 h-full w-[280px] p-4 gap-1.5 z-40 bg-gradient-to-b from-[#003400] to-[#000000] text-white overflow-hidden">
          {/* Logo Hotel no Zap - Hospedagem Digital */}
          <div className="flex items-center gap-3 mb-4 px-3 py-2 mt-2 shrink-0">
            <ZapHotelLogo size={38} className="shrink-0" />
            <div className="flex flex-col min-w-0">
              <span className="text-lg font-black text-white tracking-tight leading-none">
                Hotel no Zap
              </span>
              <span className="text-[10px] font-bold text-[#6cf8bb] tracking-wider uppercase mt-1">
                Hospedagem Digital
              </span>
            </div>
          </div>

          {/* Menu Navigation */}
          <nav className="flex-1 min-h-0 flex flex-col gap-1 overflow-y-auto no-scrollbar pb-2">
            {menuItems.filter(item => item.id !== 'catalogo-hoteis').map((item) => {
              const isProdutoMenu = item.id === 'produto';
              const isConfigMenu = item.id === 'config';
              const isActive = activeTab === item.id || 
                               (isProdutoMenu && (activeTab === 'produto-categorias' || activeTab === 'produto-estoque' || activeTab === 'pedidos-cardapio')) ||
                               (isConfigMenu && (activeTab === 'config' || activeTab === 'config-hotel' || activeTab === 'config-mercado-pago' || activeTab === 'config-infinitepay'));

              return (
                <div key={item.id} className="flex flex-col gap-0.5 shrink-0">
                  <button
                    onClick={() => {
                      if (item.id === 'catalogo-hoteis') {
                        const url = getLoggedHotelUrl();
                        window.open(url, '_blank');
                        return;
                      }
                      if (isProdutoMenu) {
                        setIsProdutosSubmenuOpen(!isProdutosSubmenuOpen);
                        setIsConfigSubmenuOpen(false);
                        setActiveTab('produto');
                      } else if (isConfigMenu) {
                        setIsConfigSubmenuOpen(!isConfigSubmenuOpen);
                        setIsProdutosSubmenuOpen(false);
                        setActiveTab('config-mercado-pago');
                      } else {
                        setIsProdutosSubmenuOpen(false);
                        setIsConfigSubmenuOpen(false);
                        setActiveTab(item.id);
                      }
                    }}
                    className={
                      "flex items-center justify-between px-4 py-2.5 rounded-lg transition-all text-left cursor-pointer " +
                      (isActive 
                        ? 'bg-[#6cf8bb]/20 text-[#6cf8bb] font-bold' 
                        : 'text-white hover:bg-white/10')
                    }
                  >
                    <div className="flex items-center gap-3">
                      <span className={"material-symbols-outlined " + (isActive ? 'icon-fill' : '')}>
                        {item.icon}
                      </span>
                      <span className="text-sm font-medium">{item.label}</span>
                    </div>

                    {item.id === 'catalogo-hoteis' && (
                      <span className="material-symbols-outlined text-sm text-white/50 hover:text-white transition-colors" title="Abrir em nova aba">
                        open_in_new
                      </span>
                    )}

                    {(isProdutoMenu || isConfigMenu) && (
                      <span className="material-symbols-outlined text-lg transition-transform duration-200">
                        {(isProdutoMenu ? isProdutosSubmenuOpen : isConfigSubmenuOpen) ? 'expand_less' : 'expand_more'}
                      </span>
                    )}
                  </button>

                  {/* SUBMENU PRODUTOS DESKTOP */}
                  {isProdutoMenu && isProdutosSubmenuOpen && (
                    <div className="flex flex-col gap-1 pl-9 pr-2 py-1 animate-in fade-in slide-in-from-top-2 duration-150">
                      <button
                        onClick={() => {
                          setActiveTab('pedidos-cardapio');
                          setIsProdutosSubmenuOpen(false);
                        }}
                        className={
                          "flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer " +
                          (activeTab === 'pedidos-cardapio'
                            ? 'bg-[#6cf8bb]/30 text-[#6cf8bb]'
                            : 'text-white/80 hover:bg-white/10 hover:text-white')
                        }
                      >
                        <span className="material-symbols-outlined text-base">receipt_long</span>
                        <span>Pedidos do Cardápio</span>
                      </button>

                      <button
                        onClick={() => {
                          setActiveTab('produto-categorias');
                          setIsProdutosSubmenuOpen(false);
                        }}
                        className={
                          "flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer " +
                          (activeTab === 'produto-categorias'
                            ? 'bg-[#6cf8bb]/30 text-[#6cf8bb]'
                            : 'text-white/80 hover:bg-white/10 hover:text-white')
                        }
                      >
                        <span className="material-symbols-outlined text-base">category</span>
                        <span>Categorias</span>
                      </button>

                      <button
                        onClick={() => {
                          setActiveTab('produto-estoque');
                          setIsProdutosSubmenuOpen(false);
                        }}
                        className={
                          "flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer " +
                          (activeTab === 'produto-estoque'
                            ? 'bg-[#6cf8bb]/30 text-[#6cf8bb]'
                            : 'text-white/80 hover:bg-white/10 hover:text-white')
                        }
                      >
                        <span className="material-symbols-outlined text-base">inventory</span>
                        <span>Estoque</span>
                      </button>
                    </div>
                  )}

                  {/* SUBMENU CONFIGURAÇÕES DESKTOP */}
                  {isConfigMenu && isConfigSubmenuOpen && (
                    <div className="flex flex-col gap-1 pl-9 pr-2 py-1 animate-in fade-in slide-in-from-top-2 duration-150">
                      <button
                        onClick={() => {
                          setActiveTab('config-hotel');
                          setIsConfigSubmenuOpen(false);
                        }}
                        className={
                          "flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer " +
                          (activeTab === 'config-hotel' || activeTab === 'config'
                            ? 'bg-[#6cf8bb]/30 text-[#6cf8bb]'
                            : 'text-white/80 hover:bg-white/10 hover:text-white')
                        }
                      >
                        <span className="material-symbols-outlined text-base">tune</span>
                        <span>Geral, Horários & LGPD</span>
                      </button>

                      <button
                        onClick={() => {
                          setActiveTab('config-mercado-pago');
                          setIsConfigSubmenuOpen(false);
                        }}
                        className={
                          "flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer " +
                          (activeTab === 'config-mercado-pago'
                            ? 'bg-[#6cf8bb]/30 text-[#6cf8bb]'
                            : 'text-white/80 hover:bg-white/10 hover:text-white')
                        }
                      >
                        <span className="material-symbols-outlined text-base">payments</span>
                        <span>Mercado Pago</span>
                      </button>

                      <button
                        onClick={() => {
                          setActiveTab('config-infinitepay');
                          setIsConfigSubmenuOpen(false);
                        }}
                        className={
                          "flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer " +
                          (activeTab === 'config-infinitepay'
                            ? 'bg-[#6cf8bb]/30 text-[#6cf8bb]'
                            : 'text-white/80 hover:bg-white/10 hover:text-white')
                        }
                      >
                        <span className="material-symbols-outlined text-base">bolt</span>
                        <span>InfinitePay</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {/* User Account & Logout */}
          <div className="px-4 py-2 mt-auto border-t border-white/10 shrink-0 bg-[#000000]">
            <button 
              onClick={() => handleLogout()}
              className="flex items-center gap-3 px-4 py-3 hover:bg-white/10 rounded-lg transition-all text-white w-full cursor-pointer text-sm font-medium"
            >
              <span className="material-symbols-outlined">logout</span>
              <span>Sair</span>
            </button>
          </div>
        </aside>
      )}

      {/* MAIN CONTENT AREA */}
      <main className={`flex-1 flex flex-col ${isMasterAdmin ? 'lg:ml-72' : 'lg:ml-[280px]'} h-full overflow-hidden bg-[#f8f9ff]`}>
        
        {/* BANNER MODO DEMONSTRAÇÃO DO FRANQUEADO */}
        {isParceiroUser && isDemoHotelAtivo && (
          <div className="hidden lg:flex bg-gradient-to-r from-[#003400] via-[#004d00] to-slate-900 text-white px-8 py-2.5 items-center justify-between text-xs font-bold border-b border-emerald-500/40 z-30 shrink-0 shadow-xs">
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>Ambiente de Demonstração do Franqueado: <strong className="text-emerald-300 font-extrabold">{activeHotel?.name}</strong></span>
              <span className="text-emerald-300/80 font-normal">• Painel 100% liberado para apresentar e demonstrar aos clientes</span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('portal-parceiro')}
              className="px-3.5 py-1.5 bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black rounded-lg text-xs flex items-center gap-1.5 cursor-pointer shadow-xs transition-transform active:scale-95"
            >
              <span className="material-symbols-outlined text-sm">arrow_back</span>
              <span>Voltar ao Portal do Parceiro</span>
            </button>
          </div>
        )}

        {/* DESKTOP TOP HEADER */}
        {isHotelUser && (
          <header className="hidden lg:flex items-center justify-between w-full px-6 sm:px-8 lg:px-10 bg-[#f8f9ff] h-16 border-b border-[#c6c6cd]/40 shrink-0">
            <div className="flex flex-col justify-center leading-tight">
              <span className="font-extrabold text-base text-[#0b1c30] tracking-tight truncate max-w-xl" title={hotelNomeFantasia}>
                {hotelNomeFantasia}
              </span>
              <span className="text-xs text-[#45464d] font-normal mt-0.5">
                Olá, <span className="font-semibold text-[#0b1c30]">{currentUserName}</span>
              </span>
            </div>

            <div className="flex items-center gap-4 text-sm">
              <span className="text-[#45464d] hidden sm:inline mr-2">{currentDateTime}</span>
              <div className="flex items-center gap-2">
                {/* Botão Ver Catálogo Público (Desktop) */}
                <button
                  type="button"
                  onClick={() => {
                    const url = getLoggedHotelUrl();
                    window.open(url, '_blank');
                  }}
                  className="relative px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-950 border border-blue-200 font-bold text-xs flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
                  title="Abrir Catálogo Público do Hotel em nova aba"
                >
                  <span className="material-symbols-outlined text-base text-blue-700">travel_explore</span>
                  <span>Catálogo Público</span>
                  <span className="material-symbols-outlined text-xs text-blue-500">open_in_new</span>
                </button>

                {/* Botão Alerta de Expiração de Plano (Desktop) */}
                {!isMasterAdmin && hotelCreditInfo && (hotelCreditInfo.status === 'alerta' || (hotelCreditInfo.diasRestantes <= 10 && hotelCreditInfo.diasRestantes > 0)) && (
                  <button
                    type="button"
                    onClick={() => setIsModalAlertaExpiracaoOpen(true)}
                    className="relative px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500/15 to-orange-500/15 hover:from-amber-500/25 hover:to-orange-500/25 text-amber-900 border border-amber-400 font-extrabold text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer animate-pulse"
                    title="Seu plano está prestes a expirar. Clique para renovar agora."
                  >
                    <span className="material-symbols-outlined text-base text-amber-600">hourglass_top</span>
                    <span>Plano vence em {hotelCreditInfo.diasRestantes}d • Renovar</span>
                  </button>
                )}

                {/* Botão Reservas do Dia (Desktop - Exclusivo Hotel, Gerente e Recepção) */}
                {!isMasterAdmin && (isPerfilHotel || isGerente || isRecepcao) && (
                  <button
                    type="button"
                    onClick={() => setIsModalReservasDiaOpen(true)}
                    className="relative px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border border-emerald-300 font-bold text-xs flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
                    title="Painel de Reservas do Dia e Alertas de No-Show"
                  >
                    <span className="material-symbols-outlined text-base text-emerald-700">today</span>
                    <span>Reservas do Dia</span>
                    {totalReservasDiaCount > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-emerald-950 text-[10px] font-black animate-pulse">
                        {totalReservasDiaCount}
                      </span>
                    )}
                  </button>
                )}

                {/* Botão Alternar Telas (Desktop) */}
                <button
                  type="button"
                  onClick={() => setIsModalAmbientesOpen(true)}
                  className="relative px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-emerald-50 text-slate-800 hover:text-emerald-950 border border-slate-300 hover:border-emerald-400 font-bold text-xs flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer group"
                  title="Alternar entre Painel do Hotel, Portal do Parceiro e Área do Hóspede"
                >
                  <span className="material-symbols-outlined text-base text-emerald-700 transition-transform group-hover:rotate-180 duration-300">sync_alt</span>
                  <span>Alternar Telas</span>
                </button>

                <NotificationSystem isMobile={false} onNavigateTab={(tab) => setActiveTab(tab)} currentUserRole={currentUserRole} />
                <div className="w-px h-6 bg-[#c6c6cd]/50 mx-1"></div>
                <div 
                  className="relative user-menu-container"
                  onMouseEnter={handleUserMenuEnter}
                  onMouseLeave={handleUserMenuLeave}
                >
                  <button 
                    type="button"
                    onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                    onMouseEnter={handleUserMenuEnter}
                    className="flex items-center gap-2 hover:bg-[#eff4ff] p-1 rounded-full transition-colors cursor-pointer"
                  >
                    <div className="w-8 h-8 rounded-full bg-[#003400] flex items-center justify-center text-emerald-400 font-bold text-xs shadow-xs border border-emerald-500/30">
                      {userInitials}
                    </div>
                  </button>

                  {/* MENU SUSPENSO DESKTOP (PERFIL, AJUDA E SAIR) */}
                  {isUserMenuOpen && (
                    <div 
                      onMouseEnter={handleUserMenuEnter}
                      onMouseLeave={handleUserMenuLeave}
                      className="absolute right-0 top-full mt-1.5 w-60 bg-white rounded-2xl border border-slate-200 shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150 before:absolute before:-top-4 before:left-0 before:w-full before:h-4 before:content-['']"
                    >
                      {/* Cabeçalho do Perfil */}
                      <div className="p-3 border-b border-slate-100 flex items-center gap-3 bg-slate-50/50 rounded-xl mb-1">
                        <div className="w-10 h-10 rounded-full bg-[#003400] flex items-center justify-center text-emerald-400 font-bold text-sm shrink-0 border border-emerald-500/30">
                          {userInitials}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-extrabold text-slate-900 text-sm truncate">
                            {(() => { try { return localStorage.getItem('hotelnozap_user_name') || 'Usuário'; } catch { return 'Usuário'; } })()}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {(() => { try { return localStorage.getItem('hotelnozap_user_email') || ''; } catch { return ''; } })()}
                          </div>
                          <div className="mt-1 flex items-center gap-1.5">
                            <span className={`inline-block px-2 py-0.5 text-[9px] font-extrabold rounded-full ${
                              isMasterAdmin ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'
                            }`}>
                              {currentUserRole || 'Hotel'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Lista de Opções */}
                      <div className="space-y-1">
                        <button
                          type="button"
                          onClick={() => {
                            setIsModalAmbientesOpen(true);
                            setIsUserMenuOpen(false);
                          }}
                          className="w-full px-3 py-2.5 rounded-xl flex items-center justify-between text-xs font-black text-emerald-950 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors text-left cursor-pointer mb-1 shadow-2xs"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="material-symbols-outlined text-base text-emerald-700">sync_alt</span>
                            <span>Alternar Telas & Ambientes</span>
                          </div>
                          <span className="text-[9px] font-black uppercase tracking-wider bg-emerald-700 text-white px-1.5 py-0.5 rounded-md">
                            Atalho
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('perfil');
                            setIsUserMenuOpen(false);
                          }}
                          className="w-full px-3 py-2.5 rounded-xl flex items-center gap-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors text-left cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-lg text-emerald-700">account_circle</span>
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-900">Meu Perfil (Minha Conta)</span>
                            <span className="text-[10px] text-slate-400 font-normal">Dados cadastrais e da conta</span>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            alert('Central de Suporte & Documentação Hotel no Zap');
                            setIsUserMenuOpen(false);
                          }}
                          className="w-full px-3 py-2.5 rounded-xl flex items-center gap-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors text-left cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-lg text-blue-600">help_outline</span>
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-900">Ajuda</span>
                            <span className="text-[10px] text-slate-400 font-normal">Suporte e documentação</span>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setIsInactivityConfigModalOpen(true);
                            setIsUserMenuOpen(false);
                          }}
                          className="w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-3">
                            <span className="material-symbols-outlined text-lg text-amber-600">timer</span>
                            <div className="flex flex-col">
                              <span className="font-bold text-slate-900">Sessão & Inatividade</span>
                              <span className="text-[10px] text-slate-400 font-normal">Tempo de auto-logout</span>
                            </div>
                          </div>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            !autoLogoutEnabled 
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' 
                              : autoLogoutDuration === '8h' 
                                ? 'bg-amber-100 text-amber-800 border border-amber-200' 
                                : 'bg-blue-100 text-blue-800 border border-blue-200'
                          }`}>
                            {!autoLogoutEnabled ? '24h Ativa' : autoLogoutDuration === '8h' ? '8 Horas' : '30 Min'}
                          </span>
                        </button>

                        <div className="border-t border-slate-100 my-1"></div>

                        <button
                          type="button"
                          onClick={() => handleLogout()}
                          className="w-full px-3 py-2.5 rounded-xl flex items-center gap-3 text-xs font-bold text-red-600 hover:bg-red-50 transition-colors text-left cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-lg text-red-600">logout</span>
                          <span>Sair</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </header>
        )}

        {/* VIEW ROUTER */}
        <div className="flex-1 overflow-y-auto" ref={mainContentRef}>
          <Suspense fallback={<RouteLoadingFallback />}>
            {activeTab === 'admin-dashboard' && isMasterAdmin && (
            <AdminMasterDashboard
              hideSidebar={true}
              adminName={(() => { try { return localStorage.getItem('hotelnozap_user_name') || 'Administrador'; } catch { return 'Administrador'; } })()}
              adminEmail={(() => { try { return localStorage.getItem('hotelnozap_user_email') || ''; } catch { return ''; } })()}
              onNavigateToHotelDashboard={(hotel) => {
                const freshActive: HotelAtivo = {
                  id: hotel.id,
                  name: hotel.name,
                  category: hotel.category,
                  cityUf: hotel.cityUf,
                  cnpj: hotel.cnpj,
                  status: hotel.status,
                  imageUrl: hotel.imageUrl,
                  instanceName: hotel.instanceName || (hotel as any).nome_instancia || '',
                  whatsappInstances: hotel.whatsappInstances ?? (hotel as any).instancias_whatsapp ?? 1,
                  plan: hotel.plan
                };
                currentHotelService.setCurrentHotel(freshActive);
                setActiveHotel(freshActive);
                setActiveTab('dashboard');
              }}
              onNavigateToEditHotel={(hotel) => {
                setHotelToEdit(hotel);
                setActiveTab('cadastro-novo-hotel');
              }}
              onNavigateToCreateHotel={() => {
                setHotelToEdit(null);
                setActiveTab('cadastro-novo-hotel');
              }}
              onNavigateToHoteisList={() => {
                setActiveTab('cadastro-hoteis');
              }}
              onNavigateToParceiros={() => {
                setActiveTab('parceiros');
              }}
              onNavigateToPlanos={() => {
                setActiveTab('planos');
              }}
              onNavigateToCupons={() => {
                setActiveTab('cupons');
              }}
              onNavigateToCreditos={() => {
                setActiveTab('creditos-saas');
              }}
              onNavigateToUsuarios={() => {
                setActiveTab('usuarios');
              }}
              onNavigateToWhatsApp={() => {
                setActiveTab('admin-conexoes');
              }}
              onNavigateToDisparador={() => {
                setActiveTab('disparador-google');
              }}
              onNavigateToNotificacoes={() => {
                setActiveTab('admin-notificacoes');
              }}
              onNavigateToCaixa={() => {
                setActiveTab('admin-financeiro');
              }}
              onNavigateToConfig={() => {
                setActiveTab('admin-config');
              }}
              onNavigateToMercadoPago={() => {
                setActiveTab('config-mercado-pago');
              }}
              onNavigateToInfinitePay={() => {
                setActiveTab('config-infinitepay');
              }}
              onNavigateToLogs={() => {
                setActiveTab('logs-sistema');
              }}
              onLogout={() => handleLogout()}
            />
          )}
          {activeTab === 'dashboard' && <Dashboard onNavigateTab={(tab) => setActiveTab(tab)} currentUserRole={currentUserRole} />}
          {activeTab === 'mapa' && isHotelUser && (
            <MapaQuartos 
              currentUserRole={currentUserRole}
              onNavigateToDashboard={() => setActiveTab('dashboard')} 
              onNavigateToCadastroQuarto={() => {
                setQuartoToEdit(null);
                setQuartoToClone(null);
                try { localStorage.setItem('hotelnozap_active_tab', 'cadastro-quarto'); } catch {}
                setActiveTab('cadastro-quarto');
              }}
              onCloneQuarto={(room) => {
                const r = room as any;
                const cat = r.category || r.categoria || r.items?.categoria || r.items?.category || '';
                const tip = r.type || r.tipo || r.tipoQuarto || r.items?.tipoQuarto || r.items?.type || '';
                const photosList = Array.isArray(r.photos) ? r.photos : (r.fotoCapa ? [r.fotoCapa] : (r.imageUrl ? [r.imageUrl] : []));
                setQuartoToEdit(null);
                setQuartoToClone({
                  id: String(room.id || ''),
                  number: '',
                  name: room.name || (room.number ? `Quarto ${room.number}` : ''),
                  category: cat,
                  floor: room.floor || r.andar || '1º Andar',
                  capacity: Number(room.capacity) || 2,
                  dailyPrice: Number(room.dailyPrice || r.valor_diaria) || 0,
                  active: room.active !== undefined ? Boolean(room.active) : true,
                  status: 'livre',
                  photos: photosList,
                  videoUrl: r.videoUrl || r.video || '',
                  notes: r.notes || r.observacoes || '',
                  items: (r.items && typeof r.items === 'object') ? r.items : {},
                  beds: Number(r.beds) || 1,
                  type: tip,
                  comodidades: r.comodidades || r.items?.comodidades || [],
                });
                try { localStorage.setItem('hotelnozap_active_tab', 'cadastro-quarto'); } catch {}
                setActiveTab('cadastro-quarto');
              }}
              onEditQuarto={(room) => {
                const r = room as any;
                const cat = r.category || r.categoria || r.items?.categoria || r.items?.category || 'Standard';
                const tip = r.type || r.tipo || r.tipoQuarto || r.items?.tipoQuarto || r.items?.type || 'Casal';
                const photosList = Array.isArray(r.photos) ? r.photos : (r.fotoCapa ? [r.fotoCapa] : (r.imageUrl ? [r.imageUrl] : []));
                setQuartoToClone(null);
                setQuartoToEdit({
                  id: String(room.id || ''),
                  number: String(room.number || r.numero || ''),
                  name: room.name || (room.number ? `Quarto ${room.number}` : ''),
                  category: cat,
                  floor: room.floor || r.andar || '1º Andar',
                  capacity: Number(room.capacity) || 2,
                  dailyPrice: Number(room.dailyPrice || r.valor_diaria) || 0,
                  active: room.active !== undefined ? Boolean(room.active) : true,
                  status: room.status || 'livre',
                  photos: photosList,
                  notes: r.notes || r.observacoes || '',
                  items: (r.items && typeof r.items === 'object') ? r.items : {},
                  beds: Number(r.beds) || 1,
                  type: tip,
                  comodidades: r.comodidades || r.items?.comodidades || [],
                });
                try { localStorage.setItem('hotelnozap_active_tab', 'cadastro-quarto'); } catch {}
                setActiveTab('cadastro-quarto');
              }}
              onNavigateToItens={() => setActiveTab('itens-quartos')}
              onNavigateToCategorias={() => setActiveTab('categorias-quartos')}
              onNavigateToTiposQuarto={() => setActiveTab('tipos-quartos')}
              onNavigateToDestaques={() => setActiveTab('destaques-quarto')}
              onNavigateToNovaReserva={(quartoNumero) => {
                if (quartoNumero) {
                  try { localStorage.setItem('hotelnozap_preselect_quarto', String(quartoNumero)); } catch {}
                }
                setActiveTab('cadastro-reserva');
              }}
            />
          )}

          {activeTab === 'governanca' && (
            <GestaoGovernanca
              activeHotel={activeHotel}
              onBackToDashboard={() => setActiveTab(isHotelUser ? 'dashboard' : 'admin-dashboard')}
              onNavigateToMapa={() => setActiveTab('mapa')}
            />
          )}

          {activeTab === 'lavanderia' && canAccessLavanderia && (
            <GestaoLavanderia
              activeHotel={activeHotel}
              onBackToDashboard={() => setActiveTab(isHotelUser ? 'dashboard' : 'admin-dashboard')}
            />
          )}

          {activeTab === 'cadastro-quarto' && (
            <SafeModuleBoundary
              fallbackTitle="Não foi possível carregar o formulário do quarto"
              backLabel="Voltar ao Mapa de Quartos"
              onBack={() => {
                setQuartoToEdit(null);
                setQuartoToClone(null);
                try { localStorage.setItem('hotelnozap_active_tab', 'mapa'); } catch {}
                setActiveTab('mapa');
              }}
            >
              <CadastroQuarto 
                onBack={() => {
                  setQuartoToEdit(null);
                  setQuartoToClone(null);
                  try { localStorage.setItem('hotelnozap_active_tab', 'mapa'); } catch {}
                  setActiveTab('mapa');
                }} 
                editingQuarto={quartoToEdit}
                cloningQuarto={quartoToClone}
                onClearEditingQuarto={() => {
                  setQuartoToEdit(null);
                  setQuartoToClone(null);
                }}
              />
            </SafeModuleBoundary>
          )}
          {activeTab === 'destaques-quarto' && (
            <CadastroDestaquesQuarto
              onBack={() => setActiveTab('mapa')}
            />
          )}
          {activeTab === 'itens-quartos' && (
            <ListagemItens 
              onBack={() => setActiveTab('mapa')} 
              onNavigateToCadastroItem={() => setActiveTab('cadastro-item')}
            />
          )}
          {activeTab === 'cadastro-item' && (
            <CadastroItem 
              onBack={() => setActiveTab('itens-quartos')} 
              onSaveSuccess={() => setActiveTab('itens-quartos')}
            />
          )}
          {activeTab === 'categorias-quartos' && (
            <ListagemCategorias 
              onBack={() => setActiveTab('mapa')} 
              onNavigateToNovaCategoria={() => {
                setCategoriaToEdit(null);
                setActiveTab('cadastro-categoria');
              }}
              onNavigateToEdit={(cat) => {
                setCategoriaToEdit(cat);
                setActiveTab('cadastro-categoria');
              }}
            />
          )}
          {activeTab === 'cadastro-categoria' && (
            <CadastroCategoriaitensquarto 
              categoriaToEdit={categoriaToEdit}
              onBack={() => {
                setCategoriaToEdit(null);
                setActiveTab('categorias-quartos');
              }} 
              onSaveSuccess={() => {
                setCategoriaToEdit(null);
                setActiveTab('categorias-quartos');
              }}
            />
          )}
          {activeTab === 'hospedes' && (
            <ListagemHospedes 
              onNavigateToDashboard={() => setActiveTab('dashboard')} 
              onNavigateToNovoHospede={() => setActiveTab('cadastro-hospede')}
            />
          )}
          {activeTab === 'cadastro-hospede' && (
            <CadastroHospede 
              onBack={() => setActiveTab('hospedes')} 
              onSaveSuccess={() => setActiveTab('hospedes')}
            />
          )}
          {activeTab === 'cupons' && (
            <ListagemCupons 
              isAdmin={isMasterAdmin}
              onNavigateToDashboard={() => setActiveTab(isHotelUser ? 'dashboard' : 'admin-dashboard')}
              onNavigateToPlanos={() => setActiveTab('planos')}
              onNavigateToNovoCupom={() => {
                setCupomToEdit(null);
                setActiveTab('cadastro-cupom');
              }}
              onNavigateToEditCupom={(c) => {
                setCupomToEdit(c);
                setActiveTab('cadastro-cupom');
              }}
            />
          )}
          {activeTab === 'cadastro-cupom' && (
            <CadastroCupom 
              isAdmin={isMasterAdmin}
              cupomToEdit={cupomToEdit}
              onBack={() => setActiveTab('cupons')}
              onSaveSuccess={() => setActiveTab('cupons')}
            />
          )}
          {activeTab === 'produto' && (
            <ListagemProdutos 
              onNavigateToDashboard={() => setActiveTab('dashboard')} 
              onNavigateToNovoProduto={() => setActiveTab('cadastro-produto')}
              onNavigateToNovaCategoria={() => setActiveTab('produto-categorias')}
              onNavigateToPedidosCardapio={() => setActiveTab('pedidos-cardapio')}
            />
          )}
          {activeTab === 'pedidos-cardapio' && (
            <GestaoPedidosCardapio
              hotelId={activeHotel?.id}
              hotelNome={activeHotel?.name}
              currentUser={{ role: currentUserRole, email: (typeof localStorage !== 'undefined' ? localStorage.getItem('hotelnozap_user_email') || '' : '') }}
              onNavigate={(tab) => setActiveTab(tab)}
            />
          )}
          {activeTab === 'produto-categorias' && (
            <CategoriasProdutos 
              onNavigateToDashboard={() => setActiveTab('dashboard')}
              onNavigateToNovaCategoria={() => setActiveTab('cadastro-categoria-produto')}
              onNavigateToNovoProduto={() => setActiveTab('cadastro-produto')}
            />
          )}
          {activeTab === 'produto-estoque' && (
            <EstoqueProdutos 
              onNavigateToDashboard={() => setActiveTab('dashboard')}
              onNavigateToNovaMovimentacao={() => setActiveTab('cadastro-movimentacao-estoque')}
            />
          )}
          {activeTab === 'cadastro-movimentacao-estoque' && (
            <CadastroMovimentacaoEstoque 
              onBack={() => setActiveTab('produto-estoque')}
              onSaveSuccess={() => setActiveTab('produto-estoque')}
              onNavigateToNovoProduto={() => setActiveTab('cadastro-produto')}
            />
          )}
          {activeTab === 'cadastro-produto' && (
            <CadastroProduto 
              onBack={() => setActiveTab('produto')} 
              onSaveSuccess={() => setActiveTab('produto')}
            />
          )}
          {activeTab === 'cadastro-categoria-produto' && (
            <CadastroCategoriaProduto 
              onBack={() => setActiveTab('produto-categorias')} 
              onSaveSuccess={() => setActiveTab('produto-categorias')}
            />
          )}
          {activeTab === 'reservas' && (
            <ListagemReservas 
              onNavigateToDashboard={() => setActiveTab('dashboard')}
              onNavigateToNovaReserva={() => setActiveTab('cadastro-reserva')}
            />
          )}
          {activeTab === 'cadastro-reserva' && (
            <CadastroReserva 
              onBack={() => setActiveTab('reservas')}
              onSaveSuccess={() => setActiveTab('reservas')}
            />
          )}
          {activeTab === 'tipos-quartos' && (
            <ListagemTiposQuartos 
              onBack={() => setActiveTab('mapa')} 
              onNavigateToNovoTipo={() => setActiveTab('cadastro-tipo-quarto')}
            />
          )}
          {activeTab === 'cadastro-tipo-quarto' && (
            <CadastroTipoQuarto 
              onBack={() => setActiveTab('tipos-quartos')}
              onSaveSuccess={() => setActiveTab('tipos-quartos')}
            />
          )}
          {(activeTab === 'caixa' || activeTab === 'controle-caixa') && (
            <ControleCaixa 
              onNavigateToDashboard={() => setActiveTab('dashboard')}
              onNavigateToContasPagar={() => setActiveTab('contas-pagar')}
              onNavigateToContasReceber={() => setActiveTab('contas-receber')}
            />
          )}
          {activeTab === 'contas-pagar' && (
            <ListagemContasPagar 
              onBack={() => setActiveTab('caixa')}
              onNavigateToCreate={() => setActiveTab('cadastro-conta-pagar')}
              onNavigateToCategorias={() => setActiveTab('categorias-contas-pagar')}
            />
          )}
          {activeTab === 'categorias-contas-pagar' && (
            <CategoriasContasPagar 
              onBack={() => setActiveTab('contas-pagar')}
              onNavigateToNovaCategoria={() => setActiveTab('cadastro-categoria-conta-pagar')}
            />
          )}
          {activeTab === 'cadastro-categoria-conta-pagar' && (
            <CadastroCategoriaContaPagar 
              onBack={() => setActiveTab('categorias-contas-pagar')}
              onSaveSuccess={() => setActiveTab('categorias-contas-pagar')}
            />
          )}
          {activeTab === 'cadastro-conta-pagar' && (
            <CadastroContaPagar 
              onBack={() => setActiveTab('contas-pagar')}
              onSaveSuccess={() => setActiveTab('contas-pagar')}
            />
          )}
          {activeTab === 'contas-receber' && (
            <ListagemContasReceber 
              onBack={() => setActiveTab('caixa')}
              onNavigateToCreate={() => setActiveTab('cadastro-conta-receber')}
              onNavigateToCategorias={() => setActiveTab('categorias-contas-receber')}
            />
          )}
          {activeTab === 'categorias-contas-receber' && (
            <CategoriasContasReceber 
              onBack={() => setActiveTab('contas-receber')}
              onNavigateToNovaCategoria={() => setActiveTab('cadastro-categoria-conta-receber')}
            />
          )}
          {activeTab === 'cadastro-categoria-conta-receber' && (
            <CadastroCategoriaContaReceber 
              onBack={() => setActiveTab('categorias-contas-receber')}
              onSaveSuccess={() => setActiveTab('categorias-contas-receber')}
            />
          )}
          {activeTab === 'cadastro-conta-receber' && (
            <CadastroContaReceber 
              onBack={() => setActiveTab('contas-receber')}
              onSaveSuccess={() => setActiveTab('contas-receber')}
            />
          )}
          {(activeTab === 'conexao' || activeTab === 'conexoes-whatsapp') && (
            <ConexoesWhatsapp 
              currentUserRole={currentUserRole}
              onNavigateToDashboard={() => setActiveTab('dashboard')}
              onNavigateToUpgrade={() => setActiveTab(isHotelUser ? 'assinar' : 'planos')}
            />
          )}
          {activeTab === 'parceiros' && isMasterAdmin && (
            <ListagemParceiros 
              onBackToDashboard={() => setActiveTab('admin-dashboard')}
              onNavigateToCreate={() => {
                setPartnerToEdit(null);
                setActiveTab('cadastro-parceiro');
              }}
              onNavigateToEdit={(partner) => {
                setPartnerToEdit(partner);
                setActiveTab('cadastro-parceiro');
              }}
              onNavigateToCreateHotelWithPartner={(partner) => {
                setPreselectedPartner(partner);
                setHotelToEdit(null);
                setActiveTab('cadastro-novo-hotel');
              }}
            />
          )}
          {activeTab === 'cadastro-parceiro' && isMasterAdmin && (
            <CadastroParceiro 
              partnerToEdit={partnerToEdit}
              onBack={() => setActiveTab('parceiros')}
              onSaveSuccess={() => setActiveTab('parceiros')}
            />
          )}
          {activeTab === 'cadastro-hoteis' && (
            <CadastroHoteis 
              onBackToDashboard={() => setActiveTab(isMasterAdmin ? 'admin-dashboard' : 'dashboard')}
              onNavigateToCategories={() => setActiveTab('categorias-hoteis')}
              onNavigateToCreate={() => {
                setHotelToEdit(null);
                setPreselectedPartner(null);
                setActiveTab('cadastro-novo-hotel');
              }}
              onNavigateToEdit={(hotel) => {
                setHotelToEdit(hotel);
                setPreselectedPartner(null);
                setActiveTab('cadastro-novo-hotel');
              }}
              onNavigateToHotelDashboard={(hotel) => {
                const freshActive: HotelAtivo = {
                  id: hotel.id,
                  name: hotel.name,
                  category: hotel.category,
                  cityUf: hotel.cityUf,
                  cnpj: hotel.cnpj,
                  status: hotel.status,
                  imageUrl: hotel.imageUrl,
                  instanceName: hotel.instanceName || (hotel as any).nome_instancia || '',
                  whatsappInstances: hotel.whatsappInstances ?? (hotel as any).instancias_whatsapp ?? 1,
                  plan: hotel.plan
                };
                currentHotelService.setCurrentHotel(freshActive);
                setActiveHotel(freshActive);
                setActiveTab('dashboard');
              }}
            />
          )}
          {activeTab === 'categorias-hoteis' && (
            <ListagemCategoriasHotel
              onBackToHoteis={() => setActiveTab('cadastro-hoteis')}
              onNavigateToCreate={() => {
                setCategoriaHotelToEdit(null);
                setActiveTab('cadastro-categoria-hotel');
              }}
              onNavigateToEdit={(cat) => {
                setCategoriaHotelToEdit(cat);
                setActiveTab('cadastro-categoria-hotel');
              }}
            />
          )}
          {activeTab === 'cadastro-categoria-hotel' && (
            <CadastroCategoriaHotel
              categoriaToEdit={categoriaHotelToEdit}
              onBack={() => {
                setCategoriaHotelToEdit(null);
                setActiveTab('categorias-hoteis');
              }}
              onSaveSuccess={() => {
                setCategoriaHotelToEdit(null);
                setActiveTab('categorias-hoteis');
              }}
            />
          )}
          {activeTab === 'status-quartos' && (
            <ListagemStatusQuartos
              onBackToDashboard={() => setActiveTab(isMasterAdmin ? 'admin-dashboard' : 'dashboard')}
              currentUserRole={currentUserRole || localStorage.getItem('hotelnozap_user_role') || ''}
              isHotelUser={isHotelUser}
            />
          )}
          {activeTab === 'cadastro-novo-hotel' && (
            <FormHotel 
              key={hotelToEdit ? hotelToEdit.id : 'novo-hotel'}
              hotelToEdit={hotelToEdit}
              preselectedPartner={preselectedPartner}
              isAdmin={isMasterAdmin || isParceiroUser || userCadastros.temParceiro}
              userRole={currentUserRole}
              onBack={() => {
                setPreselectedPartner(null);
                setHotelToEdit(null);
                setActiveTab((isParceiroUser || userCadastros.temParceiro) && !isMasterAdmin ? 'portal-parceiro' : 'cadastro-hoteis');
              }}
              onSaveSuccess={() => {
                setPreselectedPartner(null);
                setHotelToEdit(null);
                setActiveTab((isParceiroUser || userCadastros.temParceiro) && !isMasterAdmin ? 'portal-parceiro' : 'cadastro-hoteis');
              }}
            />
          )}
          {(activeTab === 'config' || activeTab === 'config-hotel') && !isGerente && (
            <ConfiguracoesHotel 
              initialTab="horarios"
              onBackToDashboard={() => setActiveTab(isMasterAdmin ? 'admin-dashboard' : 'dashboard')}
            />
          )}
          {activeTab === 'config-mercado-pago' && isMasterAdmin && (
            <ConfiguracoesMercadoPago 
              isAdmin={true}
              onBackToDashboard={() => setActiveTab('admin-dashboard')}
            />
          )}
          {activeTab === 'config-mercado-pago' && isHotelUser && !isGerente && (
            <ConfiguracoesMercadoPago 
              isAdmin={false}
              hotelId={activeHotel?.id}
              hotelNome={activeHotel?.name}
              onBackToDashboard={() => setActiveTab('dashboard')}
            />
          )}
          {activeTab === 'config-infinitepay' && isMasterAdmin && (
            <ConfiguracoesInfinitePay 
              isAdmin={true}
              onBackToDashboard={() => setActiveTab('admin-dashboard')}
            />
          )}
          {activeTab === 'config-infinitepay' && isHotelUser && !isGerente && (
            <ConfiguracoesInfinitePay 
              isAdmin={false}
              hotelId={activeHotel?.id}
              hotelNome={activeHotel?.name}
              onBackToDashboard={() => setActiveTab('dashboard')}
            />
          )}
          {activeTab === 'planos' && isMasterAdmin && (
            <ListagemPlanos 
              onNavigateToDashboard={() => setActiveTab('admin-dashboard')}
              onNavigateToCreate={() => {
                setPlanToEdit(null);
                setActiveTab('cadastro-plano');
              }}
              onNavigateToEdit={(plan) => {
                setPlanToEdit(plan);
                setActiveTab('cadastro-plano');
              }}
              onNavigateToCupons={() => setActiveTab('cupons')}
            />
          )}
          {activeTab === 'cadastro-plano' && isMasterAdmin && (
            <CadastroPlano 
              planToEdit={planToEdit}
              onBack={() => {
                setPlanToEdit(null);
                setActiveTab('planos');
              }}
              onSaveSuccess={() => {
                setPlanToEdit(null);
                setActiveTab('planos');
              }}
            />
          )}
          {activeTab === 'creditos-saas' && isMasterAdmin && (
            <GestaoCreditosSaaS 
              onBackToDashboard={() => setActiveTab('admin-dashboard')}
              onNavigateToHotel={(hotel) => {
                currentHotelService.setCurrentHotel({
                  id: hotel.id,
                  name: hotel.name,
                  category: hotel.category,
                  cnpj: hotel.cnpj,
                  cityUf: hotel.cityUf,
                  status: hotel.status as any,
                  imageUrl: hotel.imageUrl,
                  instanceName: hotel.instanceName || (hotel as any).nome_instancia || '',
                  whatsappInstances: hotel.whatsappInstances ?? (hotel as any).instancias_whatsapp ?? 1,
                  plan: hotel.plan
                });
                setActiveTab('dashboard');
              }}
            />
          )}
          {activeTab === 'admin-conexoes' && isMasterAdmin && (
            <AdminConexoesWhatsapp
              onBackToDashboard={() => setActiveTab('admin-dashboard')}
              onNavigateToHotel={async (hotelId) => {
                try {
                  const dbHoteis = await hoteisService.getHoteis();
                  const targetHotel = (dbHoteis || []).find((h) => h.id === hotelId);
                  if (targetHotel) {
                    currentHotelService.setCurrentHotel({
                      id: targetHotel.id,
                      name: targetHotel.name,
                      category: targetHotel.category,
                      cnpj: targetHotel.cnpj,
                      cityUf: targetHotel.cityUf,
                      status: targetHotel.status as any,
                      imageUrl: targetHotel.imageUrl,
                      instanceName: targetHotel.instanceName || (targetHotel as any).nome_instancia || '',
                      whatsappInstances: targetHotel.whatsappInstances ?? (targetHotel as any).instancias_whatsapp ?? 1,
                      plan: targetHotel.plan
                    });
                    setActiveTab('dashboard');
                  }
                } catch (e) {
                  console.error('Erro ao navegar para hotel:', e);
                }
              }}
            />
          )}
          {activeTab === 'disparador-google' && isMasterAdmin && (
            <AdminDisparadorGoogle
              onBackToDashboard={() => setActiveTab('admin-dashboard')}
              onGoToSuperAgente={() => setActiveTab('super-agente-vendedor')}
            />
          )}
          {activeTab === 'radar-cliques' && isMasterAdmin && (
            <div className="max-w-6xl mx-auto p-4 sm:p-6">
              <RadarCliquesGoogle />
            </div>
          )}
          {activeTab === 'super-agente-vendedor' && isMasterAdmin && (
            <AdminSuperAgenteVendedor
              onBackToDashboard={() => setActiveTab('admin-dashboard')}
              onGoToDisparador={() => setActiveTab('disparador-google')}
            />
          )}
          {activeTab === 'admin-financeiro' && isMasterAdmin && (
            <ReceitaRepasses
              onNavigateToDashboard={() => setActiveTab('admin-dashboard')}
              adminEmail={localStorage.getItem('hotelnozap_user_email') || 'master@hotelnozap.com.br'}
              adminName={localStorage.getItem('hotelnozap_user_name') || 'Super Admin Master'}
            />
          )}
          {activeTab === 'admin-config' && isMasterAdmin && (
            <ParametrosSistema
              onBackToDashboard={() => setActiveTab('admin-dashboard')}
              initialTab={adminParametrosTab}
              userRole={currentUserRole}
            />
          )}
          {activeTab === 'logs-sistema' && isMasterAdmin && (
            <LogsSistema
              onBackToDashboard={() => setActiveTab('admin-dashboard')}
            />
          )}
          {(activeTab === 'admin-notificacoes' || activeTab === 'hotel-notificacoes') && (
            <NotificacoesPushAdmin
              onBackToDashboard={() => setActiveTab(isMasterAdmin ? 'admin-dashboard' : 'dashboard')}
              currentUserRole={currentUserRole}
              isHotelUser={!isMasterAdmin}
              activeHotel={activeTab === 'admin-notificacoes' ? null : activeHotel}
            />
          )}

          {activeTab === 'relatorios' && (
            <RelatoriosHotel 
              activeHotel={activeHotel}
              onBackToDashboard={() => setActiveTab(isMasterAdmin ? 'admin-dashboard' : 'dashboard')}
            />
          )}

          {activeTab === 'tutoriais' && (
            <Tutoriais 
              onBackToDashboard={() => setActiveTab(isMasterAdmin ? 'admin-dashboard' : 'dashboard')}
            />
          )}
          {(activeTab === 'perfil' || activeTab === 'minhaconta') && (
            <FormHotel 
              isProfileView={true}
              isAdmin={isMasterAdmin}
              userRole={currentUserRole}
              onBack={() => setActiveTab(isMasterAdmin ? 'admin-dashboard' : 'dashboard')}
              onSaveSuccess={() => setActiveTab(isMasterAdmin ? 'admin-dashboard' : 'dashboard')}
            />
          )}
          {activeTab === 'usuarios' && !isGerente && (
            <ListagemUsuarios 
              isHotelScope={isHotelUser}
              hotelId={activeHotel?.id}
              onNavigateToDashboard={() => setActiveTab(isMasterAdmin ? 'admin-dashboard' : 'dashboard')}
              onNavigateToCreate={() => {
                setUserToEdit(null);
                setActiveTab('cadastro-usuario');
              }}
              onNavigateToEdit={(user) => {
                setUserToEdit(user);
                setActiveTab('cadastro-usuario');
              }}
              onNavigateToTiposUsuarios={() => {
                setActiveTab('tipos-usuarios');
              }}
            />
          )}
          {activeTab === 'cadastro-usuario' && !isGerente && (
            <FormUsuario 
              userToEdit={userToEdit}
              isHotelScope={isHotelUser}
              hotelId={activeHotel?.id}
              onBack={() => setActiveTab('usuarios')}
              onSaveSuccess={() => setActiveTab('usuarios')}
            />
          )}
          {activeTab === 'tipos-usuarios' && (
            <ListagemTiposUsuarios 
              onBack={() => setActiveTab('usuarios')}
              onNavigateToNovoTipo={() => {
                setTipoUsuarioToEdit(null);
                setActiveTab('cadastro-tipo-usuario');
              }}
              onNavigateToEditTipo={(tipo) => {
                setTipoUsuarioToEdit(tipo);
                setActiveTab('cadastro-tipo-usuario');
              }}
            />
          )}
          {activeTab === 'cadastro-tipo-usuario' && (
            <FormTipoUsuario 
              tipoUsuarioToEdit={tipoUsuarioToEdit}
              onBack={() => {
                setTipoUsuarioToEdit(null);
                setActiveTab('tipos-usuarios');
              }}
              onSaveSuccess={() => {
                setTipoUsuarioToEdit(null);
                setActiveTab('tipos-usuarios');
              }}
            />
          )}
          {(
            ((activeTab === 'config' || activeTab === 'config-hotel' || activeTab === 'usuarios' || activeTab === 'cadastro-usuario') && isGerente) ||
            (activeTab === 'mapa' && !isHotelUser) ||
            (activeTab === 'lavanderia' && !canAccessLavanderia) ||
            ((activeTab === 'config-mercado-pago' || activeTab === 'config-infinitepay') && !isMasterAdmin && (!isHotelUser || isGerente)) ||
            ((activeTab === 'admin-dashboard' || activeTab === 'parceiros' || activeTab === 'cadastro-parceiro' || activeTab === 'planos' || activeTab === 'cadastro-plano' || activeTab === 'creditos-saas' || activeTab === 'admin-conexoes' || activeTab === 'disparador-google' || activeTab === 'radar-cliques' || activeTab === 'super-agente-vendedor' || activeTab === 'admin-financeiro' || activeTab === 'admin-config' || activeTab === 'logs-sistema') && !isMasterAdmin)
          ) && (
            <div className="p-8 flex items-center justify-center min-h-[50vh]">
              <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center mx-auto">
                  <span className="material-symbols-outlined text-3xl">lock</span>
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#0b1c30]">Acesso restrito</h2>
                  <p className="text-xs text-[#45464d] mt-1 leading-relaxed">
                    Seu perfil atual não possui permissão para visualizar este módulo.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab(isMasterAdmin ? 'admin-dashboard' : 'dashboard')}
                  className="px-5 py-2.5 bg-[#006c49] hover:bg-[#005236] text-white font-bold rounded-xl text-xs cursor-pointer transition-colors"
                >
                  Voltar ao Painel
                </button>
              </div>
            </div>
          )}
          {activeTab !== 'dashboard' && activeTab !== 'admin-dashboard' && activeTab !== 'admin-conexoes' && activeTab !== 'disparador-google' && activeTab !== 'radar-cliques' && activeTab !== 'super-agente-vendedor' && activeTab !== 'admin-notificacoes' && activeTab !== 'hotel-notificacoes' && activeTab !== 'admin-financeiro' && activeTab !== 'admin-config' && activeTab !== 'logs-sistema' && activeTab !== 'mapa' && activeTab !== 'governanca' && activeTab !== 'lavanderia' && activeTab !== 'cadastro-quarto' && activeTab !== 'destaques-quarto' && activeTab !== 'itens-quartos' && activeTab !== 'cadastro-item' && activeTab !== 'categorias-quartos' && activeTab !== 'cadastro-categoria' && activeTab !== 'hospedes' && activeTab !== 'cadastro-hospede' && activeTab !== 'cupons' && activeTab !== 'cadastro-cupom' && activeTab !== 'cadastro-hoteis' && activeTab !== 'cadastro-novo-hotel' && activeTab !== 'categorias-hoteis' && activeTab !== 'cadastro-categoria-hotel' && activeTab !== 'status-quartos' && activeTab !== 'produto' && activeTab !== 'produto-categorias' && activeTab !== 'produto-estoque' && activeTab !== 'pedidos-cardapio' && activeTab !== 'cadastro-movimentacao-estoque' && activeTab !== 'cadastro-produto' && activeTab !== 'cadastro-categoria-produto' && activeTab !== 'reservas' && activeTab !== 'cadastro-reserva' && activeTab !== 'tipos-quartos' && activeTab !== 'cadastro-tipo-quarto' && activeTab !== 'caixa' && activeTab !== 'controle-caixa' && activeTab !== 'contas-pagar' && activeTab !== 'categorias-contas-pagar' && activeTab !== 'cadastro-categoria-conta-pagar' && activeTab !== 'cadastro-conta-pagar' && activeTab !== 'contas-receber' && activeTab !== 'categorias-contas-receber' && activeTab !== 'cadastro-categoria-conta-receber' && activeTab !== 'cadastro-conta-receber' && activeTab !== 'conexao' && activeTab !== 'conexoes-whatsapp' && activeTab !== 'parceiros' && activeTab !== 'cadastro-parceiro' && activeTab !== 'config-mercado-pago' && activeTab !== 'config-infinitepay' && activeTab !== 'config' && activeTab !== 'config-hotel' && activeTab !== 'planos' && activeTab !== 'cadastro-plano' && activeTab !== 'creditos-saas' && activeTab !== 'relatorios' && activeTab !== 'tutoriais' && activeTab !== 'perfil' && activeTab !== 'minhaconta' && activeTab !== 'usuarios' && activeTab !== 'cadastro-usuario' && activeTab !== 'tipos-usuarios' && activeTab !== 'cadastro-tipo-usuario' && (
            <div className="p-8 text-center text-[#45464d]">
              <h2 className="text-xl font-bold text-[#0b1c30] mb-2">Tela em construção</h2>
              <p className="text-sm">Envie a imagem/especificação desta tela para darmos início ao desenvolvimento.</p>
            </div>
          )}
          </Suspense>
        </div>
      </main>

      {/* MOBILE STICKY BOTTOM NAVIGATION BAR */}
      <nav className="fixed bottom-0 left-0 right-0 w-full bg-white border-t border-[#c6c6cd]/40 px-2 py-2 flex justify-around items-center z-40 lg:hidden shadow-[0_-2px_8px_-2px_rgba(19,27,46,0.1)]">
        {isMasterAdmin ? (
          <>
            <button 
              onClick={() => setActiveTab('admin-dashboard')}
              className={
                "flex flex-col items-center gap-0.5 flex-1 transition-colors " +
                (activeTab === 'admin-dashboard' ? 'text-[#006c49] font-bold' : 'text-[#45464d] hover:text-[#0b1c30]')
              }
            >
              <span className={"material-symbols-outlined text-xl " + (activeTab === 'admin-dashboard' ? 'icon-fill' : '')}>admin_panel_settings</span>
              <span className="text-[10px]">Admin</span>
            </button>

            <button 
              onClick={() => setActiveTab('cadastro-hoteis')}
              className={
                "flex flex-col items-center gap-0.5 flex-1 transition-colors " +
                (activeTab === 'cadastro-hoteis' || activeTab === 'cadastro-novo-hotel' ? 'text-[#006c49] font-bold' : 'text-[#45464d] hover:text-[#0b1c30]')
              }
            >
              <span className={"material-symbols-outlined text-xl " + (activeTab === 'cadastro-hoteis' || activeTab === 'cadastro-novo-hotel' ? 'icon-fill' : '')}>domain</span>
              <span className="text-[10px]">Hotéis</span>
            </button>

            <button 
              onClick={() => setActiveTab('parceiros')}
              className={
                "flex flex-col items-center gap-0.5 flex-1 transition-colors " +
                (activeTab === 'parceiros' || activeTab === 'cadastro-parceiro' ? 'text-[#006c49] font-bold' : 'text-[#45464d] hover:text-[#0b1c30]')
              }
            >
              <span className={"material-symbols-outlined text-xl " + (activeTab === 'parceiros' || activeTab === 'cadastro-parceiro' ? 'icon-fill' : '')}>handshake</span>
              <span className="text-[10px]">Parceiros</span>
            </button>

            <button 
              onClick={() => setActiveTab('planos')}
              className={
                "flex flex-col items-center gap-0.5 flex-1 transition-colors " +
                (activeTab === 'planos' || activeTab === 'cadastro-plano' ? 'text-[#006c49] font-bold' : 'text-[#45464d] hover:text-[#0b1c30]')
              }
            >
              <span className={"material-symbols-outlined text-xl " + (activeTab === 'planos' || activeTab === 'cadastro-plano' ? 'icon-fill' : '')}>sell</span>
              <span className="text-[10px]">Planos</span>
            </button>

            <button 
              onClick={() => setActiveTab('usuarios')}
              className={
                "flex flex-col items-center gap-0.5 flex-1 transition-colors " +
                (activeTab === 'usuarios' || activeTab === 'cadastro-usuario' || activeTab === 'tipos-usuarios' ? 'text-[#006c49] font-bold' : 'text-[#45464d] hover:text-[#0b1c30]')
              }
            >
              <span className={"material-symbols-outlined text-xl " + (activeTab === 'usuarios' || activeTab === 'cadastro-usuario' || activeTab === 'tipos-usuarios' ? 'icon-fill' : '')}>manage_accounts</span>
              <span className="text-[10px]">Usuários</span>
            </button>
          </>
        ) : (
          <>
            <button 
              onClick={() => setActiveTab('dashboard')}
              className={
                "flex flex-col items-center gap-0.5 flex-1 transition-colors " +
                (activeTab === 'dashboard' ? 'text-[#006c49] font-bold' : 'text-[#45464d] hover:text-[#0b1c30]')
              }
            >
              <span className={"material-symbols-outlined text-2xl " + (activeTab === 'dashboard' ? 'icon-fill' : '')}>dashboard</span>
              <span className="text-[11px]">Dashboard</span>
            </button>

            <button 
              onClick={() => setActiveTab('mapa')}
              className={
                "flex flex-col items-center gap-0.5 flex-1 transition-colors " +
                (activeTab === 'mapa' ? 'text-[#006c49] font-bold' : 'text-[#45464d] hover:text-[#0b1c30]')
              }
            >
              <span className={"material-symbols-outlined text-2xl " + (activeTab === 'mapa' ? 'icon-fill' : '')}>grid_view</span>
              <span className="text-[11px]">Mapa</span>
            </button>

            <button 
              onClick={() => setActiveTab('reservas')}
              className={
                "flex flex-col items-center gap-0.5 flex-1 transition-colors " +
                (activeTab === 'reservas' ? 'text-[#006c49] font-bold' : 'text-[#45464d] hover:text-[#0b1c30]')
              }
            >
              <span className={"material-symbols-outlined text-2xl " + (activeTab === 'reservas' ? 'icon-fill' : '')}>calendar_month</span>
              <span className="text-[11px]">Reservas</span>
            </button>

            {!isRecepcao && (
              <button 
                onClick={() => setActiveTab('caixa')}
                className={
                  "flex flex-col items-center gap-0.5 flex-1 transition-colors " +
                  (activeTab === 'caixa' ? 'text-[#006c49] font-bold' : 'text-[#45464d] hover:text-[#0b1c30]')
                }
              >
                <span className={"material-symbols-outlined text-2xl " + (activeTab === 'caixa' ? 'icon-fill' : '')}>account_balance_wallet</span>
                <span className="text-[11px]">Financeiro</span>
              </button>
            )}
          </>
        )}
      </nav>

      {/* MODAL DE CONFIGURAÇÃO DE TEMPO DE INATIVIDADE */}
      <ConfiguracaoInatividadeModal
        isOpen={isInactivityConfigModalOpen}
        onClose={() => setIsInactivityConfigModalOpen(false)}
        initialEnabled={autoLogoutEnabled}
        initialDuration={autoLogoutDuration}
        onSave={handleSalvarConfiguracaoInatividade}
      />

      {/* MODAL ONBOARDING DE PERMISSÕES DO APP (NOTIFICAÇÕES E LOCALIZAÇÃO) */}
      <ModalPermissoesApp
        isOpen={isPermissionsModalOpen}
        onClose={() => setIsPermissionsModalOpen(false)}
      />

      {/* BANNER PROATIVO DE NOTIFICAÇÕES PUSH NATIVAS (PWA / APP / WEB) */}
      {!isMasterAdmin && !currentUserRole && !isUserAuthenticated && (
        <NativePushBanner hotelId={activeHotel?.id} hotelNome={activeHotel?.name} />
      )}

      {/* MODAL PROATIVO DE RESERVAS DO DIA & ALERTAS DE NO-SHOW (EXCLUSIVO PARA HOTEL, GERENTE E RECEPÇÃO) */}
      {!isMasterAdmin && (isPerfilHotel || isGerente || isRecepcao) && (
        <ModalReservasDoDia
          isOpen={isModalReservasDiaOpen}
          onClose={() => setIsModalReservasDiaOpen(false)}
          hotelId={activeHotel.id}
          onRealizarCheckout={() => {
            setIsModalReservasDiaOpen(false);
            setActiveTab('reservas');
          }}
        />
      )}

      {/* MODAL GLOBAL DE ALTERNÂNCIA DE AMBIENTES (MULTITELAS) */}
      <ModalAlternarAmbientes
        isOpen={isModalAmbientesOpen}
        onClose={() => setIsModalAmbientesOpen(false)}
        ambienteAtual={
          activeTab === 'portal-parceiro' ? 'parceiro'
          : activeTab === 'area-hospede' || activeTab === 'minhaconta' ? 'hospede'
          : activeTab === 'admin-dashboard' || activeTab === 'admin-hoteis' ? 'master'
          : activeTab === 'catalogo-hoteis' ? 'catalogo'
          : 'hotel'
        }
        onSelecionarAmbiente={handleAlternarAmbiente}
        isAdmin={isMasterAdmin}
        isParceiro={isParceiroUser}
        isHotel={isHotelUser}
        isHospede={isHospedeUser}
        temCadastroHospede={userCadastros.temHospede}
        temCadastroParceiro={userCadastros.temParceiro}
        temCadastroHotel={userCadastros.temHotel}
        userEmail={(() => { try { return localStorage.getItem('hotelnozap_user_email') || ''; } catch { return ''; } })()}
        userName={(() => { try { return localStorage.getItem('hotelnozap_user_name') || 'Usuário'; } catch { return 'Usuário'; } })()}
        hotelNome={hotelNomeFantasia}
        temHotelDemo={Boolean(partnerDemoInfo?.id)}
        hotelDemoNome={partnerDemoInfo?.name}
      />

      {/* MODAL DE ALERTA DE EXPIRAÇÃO DE PLANO (10 DIAS ANTES COM CTA) */}
      {!isMasterAdmin && isHotelUser && activeHotel && hotelCreditInfo && (
        <ModalAlertaExpiracaoPlano
          isOpen={isModalAlertaExpiracaoOpen}
          onClose={() => setIsModalAlertaExpiracaoOpen(false)}
          hotel={activeHotel}
          infoCredito={hotelCreditInfo}
          onPlanRenewed={async () => {
            try {
              const dbHoteis = await hoteisService.getHoteis();
              if (dbHoteis && dbHoteis.length > 0) {
                const matched = dbHoteis.find(h => h.id === activeHotel.id);
                if (matched) {
                  const freshActive: HotelAtivo = {
                    id: matched.id,
                    name: matched.name,
                    category: matched.category,
                    cityUf: matched.cityUf,
                    cnpj: matched.cnpj,
                    status: matched.status,
                    imageUrl: matched.imageUrl,
                    plan: matched.plan,
                    managerName: matched.managerName,
                    managerEmail: matched.managerEmail,
                    managerPhone: matched.managerPhone,
                    managerCpf: matched.managerCpf,
                    loginEmail: matched.loginEmail,
                    whatsapp: matched.whatsapp,
                    notes: (matched as any).notes || (matched as any).observacoes,
                    isImportedFromGoogle: (matched as any).isImportedFromGoogle
                  };
                  currentHotelService.setCurrentHotel(freshActive);
                  setActiveHotel(freshActive);
                }
              }
            } catch { /* ignore */ }
            setIsModalAlertaExpiracaoOpen(false);
          }}
        />
      )}

    </div>
  );
};

export default App;
