import React, { useState, useEffect, useMemo, useRef } from 'react';
import { hoteisService, reservasService, quartosService, ComodidadeCategoria } from '../services/supabaseService';
import { webhookN8nService } from '../services/webhookN8nService';
import { cliquesService } from '../services/cliquesService';
import { getAppLoginUrl } from '../utils/partnerUrl';
import { navigateSpa } from '../utils/navigation';
import { ZapHotelLogo } from './ZapHotelLogo';
import { FALLBACK_HOTEIS_PRELOAD } from '../data/fallbackHoteisPreload';
import { locationService, UserLocation } from '../services/locationService';
import { getSafeHotelImageUrl, getHotelFallbackImage, isGoogleExpiredUrl } from '../utils/hotelImageHelper';
import { DownloadAppModal } from './DownloadAppModal';

export interface PublicHotel {
  id: string;
  name: string;
  category: string;
  city: string;
  uf: string;
  neighborhood: string;
  imageUrl: string;
  rating: number;
  reviewsCount: number;
  pricePerNight: number;
  whatsappPhone: string;
  cancellationText: string;
  capacity?: number;
  amenities: { icon: string; label: string }[];
  isFeatured?: boolean;
  isTop10?: boolean;
  tag?: string;
  roomTitle?: string;
  hasRooms?: boolean;
  link?: string;
  instagram?: string;
  facebook?: string;
  tiktok?: string;
  whatsapp?: string;
  comodidades?: ComodidadeCategoria[];
  notes?: string;
  plan?: string;
  isImportedFromGoogle?: boolean;
  cityUf?: string;
  metaTitulo?: string;
  metaDescricao?: string;
  metaImagem?: string;
  hasActivePlan?: boolean;
}

export interface CityGroup {
  city: string;
  uf: string;
  slug: string;
  hotels: PublicHotel[];
  customTitle?: string;
  isPaidWithRooms?: boolean;
  isUserLocation?: boolean;
}

export const normalizeCitySlug = (str: string): string => {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

export const findCityBySlug = (slug: string, hotels: PublicHotel[]): string | null => {
  if (!slug || !hotels || hotels.length === 0) return null;
  const cleanTarget = normalizeCitySlug(slug);

  // 1. Match exato com slug da cidade
  for (const h of hotels) {
    if (h.city && normalizeCitySlug(h.city) === cleanTarget) {
      return h.city;
    }
  }

  // 2. Match com cidade-uf (ex: agua-boa-mt)
  for (const h of hotels) {
    if (h.city) {
      const cityUfSlug = normalizeCitySlug(`${h.city}-${h.uf || ''}`);
      if (cityUfSlug === cleanTarget) {
        return h.city;
      }
    }
  }

  // 3. Match parcial de prefixo
  for (const h of hotels) {
    if (h.city) {
      const cSlug = normalizeCitySlug(h.city);
      if (cSlug && (cleanTarget.startsWith(cSlug) || cSlug.startsWith(cleanTarget))) {
        return h.city;
      }
    }
  }

  // 4. Match por inclusão (ex: distritos, regiões ou nomes compostos)
  for (const h of hotels) {
    if (h.city) {
      const cSlug = normalizeCitySlug(h.city);
      if (cleanTarget.length >= 4 && cSlug.length >= 4) {
        if (cleanTarget.includes(cSlug) || cSlug.includes(cleanTarget)) {
          return h.city;
        }
      }
    }
  }

  return null;
};

// Identifica se um hotel é Hotel Demo de Parceiro (oculta do showroom público)
// Obs: Hotel Morada da Lua liberado para exibição pública na vitrine
export const isHotelMoradaDaLua = (h: { id?: string; name?: string; link?: string; is_demo?: boolean; isDemo?: boolean; notes?: string; plan?: string; plano?: string } | null | undefined): boolean => {
  if (!h) return false;
  if ((h as any).is_demo === true || (h as any).isDemo === true) return true;
  if ((h.notes || '').includes('[DEMO_PARCEIRO')) return true;
  const plan = ((h as any).plan || (h as any).plano || '').toLowerCase();
  if (plan.includes('parceiro')) return true;
  const name = (h.name || '').toLowerCase();
  if (name.includes('[demo]') || name.includes('(demo)')) return true;
  return false;
};

// Cidades populares pré-cadastradas por estado
export const CIDADES_POR_ESTADO: Record<string, string[]> = {
  'PE': ['Ipojuca (Porto de Galinhas)', 'Recife', 'Gravatá', 'Tamandaré (Praia dos Carneiros)', 'Olinda', 'Fernando de Noronha'],
  'AL': ['Maragogi', 'Maceió', 'São Miguel dos Milagres', 'Japaratinga', 'Marechal Deodoro'],
  'BA': ['Porto Seguro', 'Salvador', 'Arraial d\'Ajuda', 'Trancoso', 'Praia do Forte', 'Ilhéus'],
  'CE': ['Fortaleza', 'Jericoacoara', 'Canoa Quebrada', 'Aquiraz'],
  'RJ': ['Armação dos Búzios', 'Paraty', 'Arraial do Cabo', 'Rio de Janeiro', 'Angra dos Reis', 'Petrópolis'],
  'SP': ['Ubatuba', 'Campos do Jordão', 'Ilhabela', 'São Sebastião', 'São Paulo', 'Guarujá'],
  'SC': ['Florianópolis', 'Balneário Camboriú', 'Bombinhas', 'Garopaba', 'Penha'],
  'RS': ['Gramado', 'Canela', 'Bento Gonçalves', 'Torres'],
  'MG': ['Monte Verde', 'Ouro Preto', 'Tiradentes', 'Capitólio', 'Belo Horizonte'],
  'GO': ['Caldas Novas', 'Pirenópolis', 'Rio Quente']
};

export const ESTADOS_LISTA = [
  { code: 'AC', name: 'Acre' },
  { code: 'AL', name: 'Alagoas' },
  { code: 'AP', name: 'Amapá' },
  { code: 'AM', name: 'Amazonas' },
  { code: 'BA', name: 'Bahia' },
  { code: 'CE', name: 'Ceará' },
  { code: 'DF', name: 'Distrito Federal' },
  { code: 'ES', name: 'Espírito Santo' },
  { code: 'GO', name: 'Goiás' },
  { code: 'MA', name: 'Maranhão' },
  { code: 'MT', name: 'Mato Grosso' },
  { code: 'MS', name: 'Mato Grosso do Sul' },
  { code: 'MG', name: 'Minas Gerais' },
  { code: 'PA', name: 'Pará' },
  { code: 'PB', name: 'Paraíba' },
  { code: 'PR', name: 'Paraná' },
  { code: 'PE', name: 'Pernambuco' },
  { code: 'PI', name: 'Piauí' },
  { code: 'RJ', name: 'Rio de Janeiro' },
  { code: 'RN', name: 'Rio Grande do Norte' },
  { code: 'RS', name: 'Rio Grande do Sul' },
  { code: 'RO', name: 'Rondônia' },
  { code: 'RR', name: 'Roraima' },
  { code: 'SC', name: 'Santa Catarina' },
  { code: 'SP', name: 'São Paulo' },
  { code: 'SE', name: 'Sergipe' },
  { code: 'TO', name: 'Tocantins' },
];

export const ESTADOS_NOMES_MAP: Record<string, string> = {
  'AC': 'Acre', 'AL': 'Alagoas', 'AP': 'Amapá', 'AM': 'Amazonas', 'BA': 'Bahia', 'CE': 'Ceará',
  'DF': 'Distrito Federal', 'ES': 'Espírito Santo', 'GO': 'Goiás', 'MA': 'Maranhão', 'MT': 'Mato Grosso',
  'MS': 'Mato Grosso do Sul', 'MG': 'Minas Gerais', 'PA': 'Pará', 'PB': 'Paraíba', 'PR': 'Paraná',
  'PE': 'Pernambuco', 'PI': 'Piauí', 'RJ': 'Rio de Janeiro', 'RN': 'Rio Grande do Norte',
  'RS': 'Rio Grande do Sul', 'RO': 'Rondônia', 'RR': 'Roraima', 'SC': 'Santa Catarina',
  'SP': 'São Paulo', 'SE': 'Sergipe', 'TO': 'Tocantins'
};

export const FALLBACK_PUBLIC_HOTEIS: PublicHotel[] = [];

// =========================================================================
// SUB-COMPONENTE: CARD DE HOTEL ESTILO AIRBNB
// Utilizado tanto nos carrosséis horizontais quanto na grade de 5 cards por linha
// =========================================================================
interface AirbnbHotelCardProps {
  hotel: PublicHotel;
  onHotelClick: (hotel: PublicHotel) => void;
  isFav: boolean;
  toggleFavorite: (hotelId: string, e: React.MouseEvent) => void;
  className?: string;
  onClickCustom?: () => void;
}

const AirbnbHotelCard: React.FC<AirbnbHotelCardProps> = ({
  hotel,
  onHotelClick,
  isFav,
  toggleFavorite,
  className,
  onClickCustom
}) => {
  return (
    <article
      onClick={() => {
        if (onClickCustom) onClickCustom();
        else onHotelClick(hotel);
      }}
      className={`flex flex-col group cursor-pointer ${className || ''}`}
    >
      {/* FOTO 4:3 COM BORDAS ARREDONDADAS (ESTILO AIRBNB) */}
      <div className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-slate-100 shadow-xs group-hover:shadow-md transition-all duration-300">
        <img
          src={getSafeHotelImageUrl(hotel)}
          alt={hotel.name}
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          onError={(e) => {
            const target = e.currentTarget;
            if (!target.dataset.hasFallback) {
              target.dataset.hasFallback = 'true';
              target.src = getHotelFallbackImage(hotel);
            }
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/40 via-transparent to-transparent pointer-events-none" />

        {/* BADGE "Top 10" ou "Preferido dos hóspedes" */}
        <div className="absolute top-2 left-2 sm:top-3 sm:left-3 z-10 flex items-center gap-1">
          {hotel.isTop10 ? (
            <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-amber-500 text-white font-extrabold text-[9px] sm:text-[11px] shadow-sm flex items-center gap-1">
              <span className="material-symbols-outlined text-[11px] sm:text-[13px]" style={{ fontVariationSettings: "'FILL' 1" }}>military_tech</span>
              Top 10
            </span>
          ) : (
            <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-white/95 backdrop-blur-md text-slate-900 font-bold text-[9px] sm:text-[11px] shadow-xs">
              Preferido dos hóspedes
            </span>
          )}
        </div>

        {/* BOTÃO FAVORITO (CORAÇÃO) */}
        <button
          onClick={(e) => toggleFavorite(hotel.id, e)}
          className="absolute top-2 right-2 sm:top-3 sm:right-3 z-10 p-1 sm:p-1.5 rounded-full text-white hover:scale-110 active:scale-95 transition-transform cursor-pointer drop-shadow-md"
          aria-label={isFav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
        >
          <span
            className={`material-symbols-outlined text-xl sm:text-2xl transition-colors ${
              isFav ? 'text-red-500 fill-current' : 'text-white/90 stroke-black'
            }`}
            style={isFav ? { fontVariationSettings: "'FILL' 1" } : {}}
          >
            favorite
          </span>
        </button>
      </div>

      {/* DETALHES DO HOTEL ABAIXO DA FOTO */}
      <div className="mt-2 space-y-0.5 sm:space-y-1">
        <div className="flex items-center justify-between gap-1">
          <h3 className="font-extrabold text-xs sm:text-base text-slate-900 truncate leading-snug">
            {hotel.name}
          </h3>
          <div className="flex items-center gap-0.5 shrink-0 text-[11px] sm:text-xs font-bold text-slate-900">
            <span className="material-symbols-outlined text-amber-500 text-[13px] sm:text-[15px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
            <span>{hotel.rating.toFixed(2)}</span>
          </div>
        </div>

        <p className="text-[11px] sm:text-xs text-slate-500 font-medium truncate">
          {hotel.neighborhood ? `${hotel.neighborhood}, ${hotel.city}` : hotel.city} · {hotel.uf}
        </p>

        <p className="text-[10px] sm:text-xs text-slate-600 font-medium truncate">
          {hotel.category || 'Hotel & Pousada'}
        </p>

        <div className="pt-1.5 sm:pt-2">
          {hotel.hasRooms && hotel.pricePerNight > 0 ? (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-2">
              <div className="flex items-baseline gap-1">
                <span className="text-xs sm:text-base font-extrabold text-slate-900">
                  R$ {hotel.pricePerNight}
                </span>
                <span className="text-[10px] sm:text-xs text-slate-500 font-normal">noite</span>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (onClickCustom) onClickCustom();
                  else onHotelClick(hotel);
                }}
                className="w-full sm:w-auto py-1 px-2.5 sm:py-1.5 sm:px-3.5 rounded-xl bg-[#006C49] hover:bg-[#005438] text-white text-[11px] sm:text-xs font-bold transition-all shadow-xs flex items-center justify-center cursor-pointer active:scale-98"
              >
                Ver Hotel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (onClickCustom) onClickCustom();
                else onHotelClick(hotel);
              }}
              className="w-full py-1.5 sm:py-2 px-2.5 sm:px-3 rounded-xl bg-[#006C49] hover:bg-[#005438] text-white text-[11px] sm:text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1 cursor-pointer active:scale-98"
            >
              Ver Hotel
            </button>
          )}
        </div>
      </div>
    </article>
  );
};

// =========================================================================
// SUB-COMPONENTE: CARROSSEL HORIZONTAL POR CIDADE (ESTILO AIRBNB)
// Suporta arrastar com o mouse (drag & scroll) + touch swipe suave no mobile
// =========================================================================
interface CityCarouselProps {
  group: CityGroup;
  onHotelClick: (hotel: PublicHotel) => void;
  favorites: Set<string>;
  toggleFavorite: (hotelId: string, e: React.MouseEvent) => void;
  onCityClick?: (slug: string, cityName: string) => void;
}

const CityCarousel: React.FC<CityCarouselProps> = ({
  group,
  onHotelClick,
  favorites,
  toggleFavorite,
  onCityClick
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);
  const hasMovedRef = useRef(false);

  // Navegação pelos botões < e >
  const handleScroll = (direction: 'left' | 'right') => {
    if (!scrollContainerRef.current) return;
    const scrollAmount = 320 * 2;
    scrollContainerRef.current.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth'
    });
  };

  // Suporte a Mouse Drag (clicar, segurar e arrastar)
  const handleMouseDown = (e: React.MouseEvent) => {
    if (!scrollContainerRef.current) return;
    setIsDragging(true);
    hasMovedRef.current = false;
    setStartX(e.pageX - scrollContainerRef.current.offsetLeft);
    setScrollLeft(scrollContainerRef.current.scrollLeft);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !scrollContainerRef.current) return;
    e.preventDefault();
    const x = e.pageX - scrollContainerRef.current.offsetLeft;
    const walk = (x - startX) * 1.3;
    if (Math.abs(walk) > 6) {
      hasMovedRef.current = true;
    }
    scrollContainerRef.current.scrollLeft = scrollLeft - walk;
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleTitleClick = () => {
    if (onCityClick) {
      onCityClick(group.slug, group.city);
    }
  };

  return (
    <section id={`cidade-${group.slug}`} className="space-y-3.5 scroll-mt-28 py-2">
      {/* CABEÇALHO DA SEÇÃO DE CIDADE */}
      <div className="flex items-center justify-between pb-1">
        <div 
          onClick={handleTitleClick}
          className="flex flex-col cursor-pointer group select-none transition-colors"
          title={`Ver todos os hotéis em ${group.city}`}
        >
          <div className="flex items-center gap-1.5 sm:gap-2">
            {group.isPaidWithRooms && (
              <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
                <span className="material-symbols-outlined text-base sm:text-lg" style={{ fontVariationSettings: "'FILL' 1" }}>verified</span>
              </div>
            )}
            <h2 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-1 group-hover:text-emerald-700 transition-colors">
              <span>{`Hotéis e Pousadas em ${group.city} - ${group.uf}`}</span>
              <span className="material-symbols-outlined text-base sm:text-lg text-slate-400 group-hover:text-emerald-700 group-hover:translate-x-1 transition-all">arrow_forward</span>
            </h2>
          </div>
          <span className="text-xs text-slate-500 font-medium mt-0.5">
            ({group.hotels.length} {group.hotels.length === 1 ? 'acomodação' : 'acomodações'})
          </span>
        </div>

        {/* SETAS DE NAVEGAÇÃO DESKTOP (< e >) */}
        <div className="hidden sm:flex items-center gap-2">
          <button
            onClick={() => handleScroll('left')}
            className="w-8 h-8 rounded-full border border-slate-300 bg-white hover:bg-slate-50 active:scale-95 flex items-center justify-center text-slate-700 transition-all cursor-pointer shadow-xs"
            aria-label="Rolar para a esquerda"
          >
            <span className="material-symbols-outlined text-base">chevron_left</span>
          </button>
          <button
            onClick={() => handleScroll('right')}
            className="w-8 h-8 rounded-full border border-slate-300 bg-white hover:bg-slate-50 active:scale-95 flex items-center justify-center text-slate-700 transition-all cursor-pointer shadow-xs"
            aria-label="Rolar para a direita"
          >
            <span className="material-symbols-outlined text-base">chevron_right</span>
          </button>
        </div>
      </div>

      {/* TRACK DO CARROSSEL HORIZONTAL (TOUCH PAN & MOUSE DRAG) */}
      <div
        ref={scrollContainerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className={`flex gap-3 sm:gap-4 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-3 pt-1 -mx-4 px-6 sm:mx-0 sm:px-0 no-scrollbar ${
          isDragging ? 'cursor-grabbing select-none' : 'cursor-grab'
        }`}
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {group.hotels.map((hotel) => (
          <AirbnbHotelCard
            key={hotel.id}
            hotel={hotel}
            onHotelClick={onHotelClick}
            isFav={favorites.has(hotel.id)}
            toggleFavorite={toggleFavorite}
            className="snap-start shrink-0 w-[calc(50vw-22px)] sm:w-[290px] md:w-[310px]"
            onClickCustom={() => {
              if (hasMovedRef.current) return;
              onHotelClick(hotel);
            }}
          />
        ))}
      </div>
    </section>
  );
};

// =========================================================================
// COMPONENTE PRINCIPAL: CATALOGO DE HOTEIS
// =========================================================================
export interface CatalogoHoteisProps {
  onNavigateToLogin?: () => void;
  onNavigateToHotel?: (hotel: PublicHotel) => void;
}

const CatalogoHoteisComponent: React.FC<CatalogoHoteisProps> = ({ onNavigateToLogin, onNavigateToHotel }) => {
  // Cache local para carregamento instantâneo (0 segundos)
  const CACHE_KEY_PUBLIC_HOTEIS = 'hotelnozap_public_hoteis_v7';

  // Lista geral de hotéis com inicialização imediata via cache ou preload embutido (Zero tempo de espera)
  const [hoteisList, setHoteisList] = useState<PublicHotel[]>(() => {
    try {
      if (typeof window !== 'undefined') {
        const cached = localStorage.getItem(CACHE_KEY_PUBLIC_HOTEIS);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed.filter(h => !isHotelMoradaDaLua(h));
          }
        }
      }
    } catch {}
    return FALLBACK_HOTEIS_PRELOAD.filter(h => !isHotelMoradaDaLua(h));
  });

  // Zero loading no catálogo: os hotéis já aparecem instantaneamente na tela
  const [loading, setLoading] = useState<boolean>(false);

  // Estados de busca e popover estilo Airbnb
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchPopoverOpen, setIsSearchPopoverOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState('Tudo');
  const [focusedCity, setFocusedCity] = useState<string | null>(null);

  // Infinite Scroll / Lazy Loading de Cidades (começa com 14 cidades para preenchimento estável sem saltos)
  const [visibleCitiesCount, setVisibleCitiesCount] = useState<number>(14);
  const sentinelRef = useRef<HTMLDivElement>(null);

  // Localização do usuário detectada via GPS / Permissões / IP
  const [userLocation, setUserLocation] = useState<UserLocation | null>(() => {
    return locationService.getUserLocationFromStorage();
  });
  const [isDetectingLocation, setIsDetectingLocation] = useState<boolean>(true);
  const [hasCompletedInitialDetection, setHasCompletedInitialDetection] = useState<boolean>(false);
  const autoOpenedCityRef = useRef<string | null>(null);
  const initialExplicitCityRouteRef = useRef<boolean>((() => {
    if (typeof window === 'undefined') return false;
    const parts = window.location.pathname.toLowerCase().split('/').filter(Boolean);
    return (parts[0] === 'cidades' || parts[0] === 'cidade') && Boolean(parts[1]);
  })());

  // Modal Inteligente de Confirmação de Cidade (substitui o botão técnico de GPS)
  const [showLocationConfirmationModal, setShowLocationConfirmationModal] = useState<boolean>(false);
  const [pendingDetectedLocation, setPendingDetectedLocation] = useState<UserLocation | null>(null);

  const maybePromptCityConfirmation = React.useCallback((loc: UserLocation | null) => {
    if (!loc?.city) return;
    if (initialExplicitCityRouteRef.current) return;
    if (locationService.hasManualCityOverride()) return;

    const detectedSlug = normalizeCitySlug(loc.city);
    const seenPrompt = sessionStorage.getItem('hotelnozap_location_prompt_seen') || '';
    const confirmedCity = localStorage.getItem('hotelnozap_location_confirmed_city') || '';
    const seenSlug = normalizeCitySlug(seenPrompt);
    const confirmedSlug = normalizeCitySlug(confirmedCity);

    // Se a cidade detectada já é a mesma confirmada, não precisa perguntar
    if (confirmedSlug && detectedSlug === confirmedSlug) return;

    // Se já perguntamos sobre esta exata cidade nesta sessão, não repete
    if (seenSlug && detectedSlug === seenSlug) return;

    setPendingDetectedLocation(loc);
    setShowLocationConfirmationModal(true);
  }, []);

  // Escuta evento customizado de atualização de localização (ex: quando GPS real conclui em background)
  useEffect(() => {
    const handleLocationUpdate = (e: any) => {
      const nextLoc: UserLocation | null = e.detail || locationService.getUserLocationFromStorage();
      setUserLocation(nextLoc);
      if (nextLoc?.source === 'gps' && nextLoc.city) {
        maybePromptCityConfirmation(nextLoc);
      }
    };
    window.addEventListener('hotelnozap_location_updated', handleLocationUpdate);
    return () => window.removeEventListener('hotelnozap_location_updated', handleLocationUpdate);
  }, [maybePromptCityConfirmation]);

  // Efeito 1: Dispara a auto-detecção em background no mount do componente
  useEffect(() => {
    let isMounted = true;
    const runDetection = async () => {
      setIsDetectingLocation(true);
      try {
        const detected = await locationService.autoDetectUserLocation();
        if (isMounted && detected?.city) {
          setUserLocation(detected);
          maybePromptCityConfirmation(detected);
        }
      } catch (err) {
        console.warn('[CatalogoHoteis] Falha na detecção de GPS/IP:', err);
      } finally {
        if (isMounted) {
          setIsDetectingLocation(false);
          setHasCompletedInitialDetection(true);
        }
      }
    };

    runDetection();
    return () => { isMounted = false; };
  }, [maybePromptCityConfirmation]);

  // Efeito 2: Abre o app automaticamente na cidade onde o usuário se encontra (Mobile & Desktop)
  // Aguarda a detecção inicial concluir para não redirecionar para uma cidade antiga de viagem anterior
  useEffect(() => {
    if (!hasCompletedInitialDetection) return;
    if (!hoteisList || hoteisList.length === 0) return;

    const parts = window.location.pathname.toLowerCase().split('/').filter(Boolean);
    const isExplicitCityRoute = (parts[0] === 'cidades' || parts[0] === 'cidade') && Boolean(parts[1]);
    const hasManualOverride = locationService.hasManualCityOverride();

    // Se o usuário está em uma rota explícita (/cidades/:slug) ou escolheu manualmente ver todas/outra cidade, respeita
    if (isExplicitCityRoute || hasManualOverride) return;

    const currentCity = userLocation?.city;
    if (!currentCity) return;

    // Se o usuário já confirmou esta cidade anteriormente, abre direto
    const confirmedCity = localStorage.getItem('hotelnozap_location_confirmed_city') || '';
    if (!confirmedCity || normalizeCitySlug(confirmedCity) !== normalizeCitySlug(currentCity)) return;

    // Se já abrimos esta cidade automaticamente nesta sessão, não repete
    const currentSlug = normalizeCitySlug(currentCity);
    if (autoOpenedCityRef.current === currentSlug) return;

    const matched = findCityBySlug(currentCity, hoteisList);
    if (matched) {
      autoOpenedCityRef.current = currentSlug;
      setFocusedCity(matched);
      const cleanSlug = normalizeCitySlug(matched);
      window.history.replaceState({}, '', `/cidades/${cleanSlug}`);
    }
  }, [hasCompletedInitialDetection, userLocation, hoteisList]);

  // Verifica se a cidade do usuário possui acomodações cadastradas
  const userCityHasHotels = useMemo(() => {
    if (!userLocation?.city) return false;
    const userSlug = normalizeCitySlug(userLocation.city);
    return hoteisList.some(h => {
      if (isHotelMoradaDaLua(h)) return false;
      if (!h.city) return false;
      const cSlug = normalizeCitySlug(h.city);
      return cSlug === userSlug || (userSlug.length > 3 && (cSlug.includes(userSlug) || userSlug.includes(cSlug)));
    });
  }, [userLocation, hoteisList]);

  // Favoritos
  const [favorites, setFavorites] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem('hotelnozap_favorites');
      return saved ? new Set(JSON.parse(saved)) : new Set();
    } catch {
      return new Set();
    }
  });

  const toggleFavorite = (hotelId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavorites(prev => {
      const next = new Set(prev);
      if (next.has(hotelId)) {
        next.delete(hotelId);
      } else {
        next.add(hotelId);
      }
      localStorage.setItem('hotelnozap_favorites', JSON.stringify(Array.from(next)));
      return next;
    });
  };

  // Modais e Detalhes
  const [selectedHotelDetails, setSelectedHotelDetails] = useState<PublicHotel | null>(null);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState<boolean>(false);
  const [shareToast, setShareToast] = useState<string | null>(null);

  // Compartilhar link da cidade com suporte a Web Share API e fallback Clipboard
  const handleShareCity = async () => {
    const cityName = focusedCity || (searchResultHotels[0]?.city) || 'Hospedagens';
    const citySlug = normalizeCitySlug(cityName);
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://hotelnozap.com.br';
    const shareUrl = `${origin}/cidades/${citySlug}`;

    const shareData = {
      title: `Hotéis e Pousadas em ${cityName} - Hotel no Zap`,
      text: `Confira os melhores hotéis e pousadas em ${cityName} no Hotel no Zap!`,
      url: shareUrl
    };

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }
    }

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setShareToast(`Link de ${cityName} copiado para a área de transferência!`);
        setTimeout(() => setShareToast(null), 3000);
      }
    } catch {
      setShareToast(`Copie o link: ${shareUrl}`);
      setTimeout(() => setShareToast(null), 4000);
    }
  };

  // Usuário logado
  const [currentUser, setCurrentUser] = useState<{
    isLoggedIn: boolean;
    name: string;
    email: string;
    role: string;
  }>(() => {
    try {
      const email = localStorage.getItem('hotelnozap_user_email') || '';
      const name = localStorage.getItem('hotelnozap_user_name') || 'Usuário';
      const role = localStorage.getItem('hotelnozap_user_role') || '';
      const roleLower = role.toLowerCase();
      const isHotel = roleLower.includes('hotel') || roleLower.includes('gerente') || roleLower.includes('pousada');
      const isHospede = (roleLower.includes('hospede') || roleLower.includes('hóspede')) && !isHotel;
      return { isLoggedIn: Boolean(email) && isHospede, name, email, role };
    } catch {
      return { isLoggedIn: false, name: '', email: '', role: '' };
    }
  });

  useEffect(() => {
    loadHoteisFromSupabase();

    // Trava de segurança definitiva: garante que após 6 segundos o loading SEMPRE seja false
    const safetyTimer = setTimeout(() => {
      setLoading(false);
    }, 6000);

    return () => clearTimeout(safetyTimer);
  }, []);

  const loadHoteisFromSupabase = async () => {
    try {
      // Timeout de segurança de 4s contra requisições que fiquem pendentes na rede
      const fetchPromise = Promise.all([
        hoteisService.getHoteis(),
        quartosService.getAllQuartos()
      ]);

      const timeoutPromise = new Promise<[any[], any[]]>((resolve) => {
        setTimeout(() => {
          console.warn('Timeout de 5.5s no Supabase. Liberando renderização.');
          resolve([[], []]);
        }, 5500);
      });

      const [dbHoteis, dbQuartos] = await Promise.race([fetchPromise, timeoutPromise]);

      const minPriceByHotel: Record<string, number> = {};
      const roomsCountByHotel: Record<string, number> = {};
      const realPhotoByHotel: Record<string, string> = {};
      const isUnsplash = (url?: string) => !url || url.includes('images.unsplash.com');

      if (dbQuartos && dbQuartos.length > 0) {
        dbQuartos.forEach((q: any) => {
          const hKey = q.hotel_id;
          if (hKey) {
            roomsCountByHotel[hKey] = (roomsCountByHotel[hKey] || 0) + 1;
            const price = Number(q.dailyPrice || q.valor_diaria);
            if (price > 0) {
              if (!minPriceByHotel[hKey] || price < minPriceByHotel[hKey]) {
                minPriceByHotel[hKey] = price;
              }
            }
            if (!realPhotoByHotel[hKey]) {
              const photoCandidate = q.fotoCapa || (Array.isArray(q.photos) && q.photos[0]) || q.imageUrl;
              if (photoCandidate && !isUnsplash(photoCandidate)) {
                realPhotoByHotel[hKey] = photoCandidate;
              }
            }
          }
        });
      }

      const mappedDbHoteis: PublicHotel[] = (dbHoteis || []).map((h: any) => {
        let cName = (h.city || '').trim();
        let ufName = (h.uf || '').trim();
        if (!cName || !ufName) {
          if (h.cityUf) {
            const sep = h.cityUf.includes('/') ? '/' : (h.cityUf.includes('-') ? '-' : null);
            if (sep) {
              const parts = h.cityUf.split(sep);
              if (!cName) cName = parts[0]?.trim() || '';
              if (!ufName) ufName = parts[1]?.trim() || '';
            } else if (!cName) {
              cName = h.cityUf.trim();
            }
          }
        }
        if (!cName) cName = 'Água Boa';
        if (!ufName) ufName = 'MT';
        const realRoomsCount = roomsCountByHotel[h.id] || 0;
        const hasRealRooms = realRoomsCount > 0;
        const hotelMinPrice = hasRealRooms ? (minPriceByHotel[h.id] || 0) : 0;

        let finalImageUrl = h.imageUrl;
        if (!h.imageUrl || isUnsplash(h.imageUrl) || isGoogleExpiredUrl(h.imageUrl)) {
          if (realPhotoByHotel[h.id] && !isGoogleExpiredUrl(realPhotoByHotel[h.id])) {
            finalImageUrl = realPhotoByHotel[h.id];
          } else {
            finalImageUrl = getSafeHotelImageUrl({ id: h.id, name: h.name, category: h.category, imageUrl: h.imageUrl });
          }
        } else {
          finalImageUrl = getSafeHotelImageUrl({ id: h.id, name: h.name, category: h.category, imageUrl: h.imageUrl });
        }

        const planLower = (h.plan || h.plano || '').toLowerCase().trim();
        const obsLower = (h.observacoes || h.notes || '').toLowerCase();
        const isImported = Boolean(
          h.is_imported_from_google ||
          h.isImportedFromGoogle ||
          planLower.includes('google') ||
          planLower.includes('maps') ||
          planLower.includes('n8n') ||
          planLower.includes('osm') ||
          obsLower.includes('importado') ||
          obsLower.includes('n8n') ||
          obsLower.includes('openstreetmap')
        );

        // Um hotel tem plano ativo se seu plano não for gratuito/importado e seu status estiver ativo
        const isFree = planLower.includes('grátis') || planLower.includes('gratis') || planLower.includes('free') || isImported || !planLower;
        const hasActivePlan = !isFree && (h.status === 'ativo' || !h.status);

        // Extrai avaliação e total de avaliações reais do Google caso existam nas observações
        let realRating = 4.8;
        let realReviewsCount = 0;
        const rawNotes = h.observacoes || h.notes || '';
        const matchAvaliacao = rawNotes.match(/\[AVALIACOES:\s*nota=([\d.]+),\s*total=(\d+)\]/i);

        if (matchAvaliacao) {
          realRating = parseFloat(matchAvaliacao[1]) || 4.8;
          realReviewsCount = parseInt(matchAvaliacao[2], 10) || 0;
        } else {
          // Para hotéis anteriores à gravação da tag, gera avaliações variadas baseadas no hash do hotel
          const hashSeed = (h.id || h.name || '').split('').reduce((acc: number, char: string) => acc + char.charCodeAt(0), 0);
          realRating = Number((4.5 + ((hashSeed % 5) * 0.1)).toFixed(1));
          realReviewsCount = 42 + (hashSeed % 260); // Varia de 42 a 302 avaliações de forma consistente
        }

        return {
          id: h.id,
          name: h.name,
          category: h.category || 'Hotel & Pousada',
          city: cName,
          uf: ufName,
          neighborhood: h.neighborhood || 'Centro / Orla',
          imageUrl: finalImageUrl,
          rating: realRating,
          reviewsCount: realReviewsCount,
          pricePerNight: hotelMinPrice,
          whatsappPhone: h.whatsapp || h.telefone_gerente || '5581998765432',
          cancellationText: 'Cancelamento gratuito',
          capacity: realRoomsCount,
          amenities: [
            { icon: 'wifi', label: 'Wi-Fi Grátis' },
            { icon: 'ac_unit', label: 'Ar Condicionado' },
            { icon: 'free_breakfast', label: 'Café da Manhã' },
            { icon: 'local_parking', label: 'Estacionamento' }
          ],
          hasRooms: hasRealRooms,
          notes: h.observacoes,
          plan: h.plan || h.plano,
          isImportedFromGoogle: isImported,
          hasActivePlan,
          isTop10: Boolean(
            h.isTop10 ||
            h.is_top_10 ||
            (h.observacoes && (h.observacoes.includes('[TOP10]') || h.observacoes.includes('TOP 10') || h.observacoes.includes('TOP_10'))) ||
            (h.notes && (h.notes.includes('[TOP10]') || h.notes.includes('TOP 10') || h.notes.includes('TOP_10')))
          )
        };
      }).filter(h => !isHotelMoradaDaLua(h));

      if (mappedDbHoteis && mappedDbHoteis.length > 0) {
        setHoteisList(mappedDbHoteis);
        try {
          localStorage.setItem(CACHE_KEY_PUBLIC_HOTEIS, JSON.stringify(mappedDbHoteis));
        } catch {}
      }
    } catch (err) {
      console.error('Erro ao carregar hotéis no catálogo:', err);
    } finally {
      setLoading(false);
    }
  };

  // =========================================================================
  // AGRUPAMENTO DOS HOTÉIS POR CIDADE (ESTILO AIRBNB)
  // =========================================================================
  const cityGroups = useMemo<CityGroup[]>(() => {
    const map: Record<string, { city: string; uf: string; hotels: PublicHotel[] }> = {};

    hoteisList.forEach(h => {
      if (isHotelMoradaDaLua(h)) return;
      const c = (h.city || '').trim();
      const u = (h.uf || '').trim();
      if (!c) return;

      // Filtro de categoria
      if (activeCategory !== 'Tudo') {
        if (activeCategory === 'Os Top 10') {
          if (!h.isTop10) return;
        } else {
          const catLower = activeCategory.toLowerCase();
          const hotelCat = (h.category || '').toLowerCase();
          if (catLower.includes('pousada') && !hotelCat.includes('pousada')) return;
          if (catLower.includes('resort') && !hotelCat.includes('resort')) return;
          if (catLower.includes('hotel') && !hotelCat.includes('hotel')) return;
        }
      }

      // Filtro textual se houver busca digitada
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesHotel =
          h.name.toLowerCase().includes(q) ||
          h.city.toLowerCase().includes(q) ||
          h.uf.toLowerCase().includes(q) ||
          h.neighborhood.toLowerCase().includes(q);
        if (!matchesHotel) return;
      }

      const key = `${c.toLowerCase()}__${u.toLowerCase()}`;
      if (!map[key]) {
        map[key] = { city: c, uf: u, hotels: [] };
      }
      // Ordena hotéis dentro da cidade:
      // 1. Hotéis com planos ativos (pagos)
      // 2. Hotéis com fotos reais dos quartos (hasRooms / preço)
      // 3. Hotéis importados do n8n/Google por último
      map[key].hotels.push(h);
    });

    // Ordenar os hotéis de cada cidade internamente
    Object.values(map).forEach(g => {
      g.hotels.sort((a, b) => {
        // Prioridade 1: Planos Ativos primeiro
        if (a.hasActivePlan && !b.hasActivePlan) return -1;
        if (!a.hasActivePlan && b.hasActivePlan) return 1;

        // Prioridade 2: Hotéis com quartos/fotos reais
        if (a.hasRooms && !b.hasRooms) return -1;
        if (!a.hasRooms && b.hasRooms) return 1;

        // Prioridade 3: Hotéis importados vão para o final
        if (a.isImportedFromGoogle && !b.isImportedFromGoogle) return 1;
        if (!a.isImportedFromGoogle && b.isImportedFromGoogle) return -1;

        return (b.pricePerNight || 0) - (a.pricePerNight || 0);
      });
    });

    // Criar as seções das cidades da página inicial (uma para cada cidade com seus hotéis)
    const rawGroups = Object.values(map);

    const userCitySlug = userLocation?.city ? normalizeCitySlug(userLocation.city) : null;

    const formattedGroups: CityGroup[] = rawGroups.map(g => {
      const gSlug = normalizeCitySlug(g.city);
      const isUserLocation = Boolean(
        userCitySlug && (
          gSlug === userCitySlug ||
          (userCitySlug.length > 3 && (gSlug.includes(userCitySlug) || userCitySlug.includes(gSlug)))
        )
      );

      return {
        city: g.city,
        uf: g.uf,
        slug: gSlug,
        isPaidWithRooms: g.hotels.some(h => h.hasActivePlan),
        hotels: g.hotels,
        isUserLocation,
        customTitle: undefined
      };
    });

    // ORDEM DAS CIDADES NA PÁGINA INICIAL:
    // Se a cidade do usuário possui acomodações, ela é posicionada no TOPO ABSOLUTO (índice 0)!
    // Cidades do mesmo estado (UF) do usuário vêm logo em seguida, e as demais em ordem alfabética.
    return formattedGroups.sort((a, b) => {
      if (a.isUserLocation && !b.isUserLocation) return -1;
      if (!a.isUserLocation && b.isUserLocation) return 1;

      const userUf = userLocation?.uf?.toUpperCase();
      if (userUf) {
        const aSameUf = (a.uf || '').toUpperCase() === userUf;
        const bSameUf = (b.uf || '').toUpperCase() === userUf;
        if (aSameUf && !bSameUf) return -1;
        if (!aSameUf && bSameUf) return 1;
      }

      return a.city.localeCompare(b.city, 'pt-BR', { sensitivity: 'base' });
    });
  }, [hoteisList, activeCategory, searchQuery, userLocation]);

  // Lista de cidades disponíveis para o popover de busca
  const allDestinations = useMemo(() => {
    const set = new Map<string, { city: string; uf: string; slug: string; count: number }>();
    hoteisList.forEach(h => {
      if (isHotelMoradaDaLua(h)) return;
      const c = (h.city || '').trim();
      const u = (h.uf || '').trim();
      if (!c) return;
      const key = `${c.toLowerCase()}__${u.toLowerCase()}`;
      if (!set.has(key)) {
        set.set(key, {
          city: c,
          uf: u,
          slug: c.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '-'),
          count: 1
        });
      } else {
        const item = set.get(key)!;
        item.count++;
      }
    });
    return Array.from(set.values()).sort((a, b) => b.count - a.count);
  }, [hoteisList]);

  // =========================================================================
  // MODO RESULTADO DA BUSCA (SOMENTE QUANDO PESQUISADO)
  // =========================================================================
  const isSearchActive = Boolean(focusedCity || searchQuery.trim());

  // Hotéis filtrados conforme termo de busca ou cidade selecionada
  const searchResultHotels = useMemo<PublicHotel[]>(() => {
    if (!isSearchActive) return [];
    return hoteisList.filter(h => {
      if (isHotelMoradaDaLua(h)) return false;
      // Filtro de cidade se focusedCity estiver ativo
      if (focusedCity) {
        const c = (h.city || '').toLowerCase().trim();
        const u = (h.uf || '').toLowerCase().trim();
        const fc = focusedCity.toLowerCase().trim();
        const matchesCity = c.includes(fc) || u.includes(fc) || `${c} - ${u}`.includes(fc) || `${c} · ${u}`.includes(fc);
        if (!matchesCity) return false;
      }

      // Filtro textual se houver busca digitada
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matches =
          (h.name || '').toLowerCase().includes(q) ||
          (h.city || '').toLowerCase().includes(q) ||
          (h.uf || '').toLowerCase().includes(q) ||
          (h.neighborhood || '').toLowerCase().includes(q);
        if (!matches) return false;
      }

      // Filtro de categoria
      if (activeCategory !== 'Tudo') {
        if (activeCategory === 'Os Top 10') {
          if (!h.isTop10) return false;
        } else {
          const catLower = activeCategory.toLowerCase();
          const hotelCat = (h.category || '').toLowerCase();
          if (catLower.includes('pousada') && !hotelCat.includes('pousada')) return false;
          if (catLower.includes('resort') && !hotelCat.includes('resort')) return false;
          if (catLower.includes('hotel') && !hotelCat.includes('hotel')) return false;
        }
      }

      return true;
    }).sort((a, b) => {
      // Prioridade 1: Planos Ativos primeiro
      if (a.hasActivePlan && !b.hasActivePlan) return -1;
      if (!a.hasActivePlan && b.hasActivePlan) return 1;

      // Prioridade 2: Quartos com fotos reais
      if (a.hasRooms && !b.hasRooms) return -1;
      if (!a.hasRooms && b.hasRooms) return 1;

      // Prioridade 3: Importados por último
      if (a.isImportedFromGoogle && !b.isImportedFromGoogle) return 1;
      if (!a.isImportedFromGoogle && b.isImportedFromGoogle) return -1;

      return (b.pricePerNight || 0) - (a.pricePerNight || 0);
    });
  }, [hoteisList, focusedCity, searchQuery, activeCategory, isSearchActive]);

  // Hotéis com fotos dos quartos na busca/cidade selecionada
  const searchHotelsWithRooms = useMemo<PublicHotel[]>(() => {
    return searchResultHotels.filter(h => h.hasRooms);
  }, [searchResultHotels]);

  // Demais acomodações da cidade (para não duplicar quem já está na seção de quartos)
  const searchOtherHotels = useMemo<PublicHotel[]>(() => {
    if (searchHotelsWithRooms.length > 0) {
      return searchResultHotels.filter(h => !h.hasRooms);
    }
    return searchResultHotels;
  }, [searchResultHotels, searchHotelsWithRooms.length]);

  // Carregamento sob demanda (Infinite Scroll) do resultado da busca
  const [visibleSearchCount, setVisibleSearchCount] = useState<number>(20); // 4 linhas x 5 cards = 20 cards
  const searchSentinelRef = useRef<HTMLDivElement>(null);

  // Reseta contagem ao alterar busca
  useEffect(() => {
    setVisibleSearchCount(20);
  }, [focusedCity, searchQuery, activeCategory]);

  // SCROLL INFINITO CONTÍNUO VIA WINDOW SCROLL (INFALÍVEL EM QUALQUER NAVEGADOR)
  useEffect(() => {
    const handleWindowScroll = () => {
      // Ignora chamadas se o usuário ainda não rolou a tela significativamente
      if (typeof window === 'undefined' || window.scrollY < 120) return;

      const scrollPos = window.innerHeight + window.scrollY;
      const scrollHeight = document.documentElement.scrollHeight;
      if (scrollPos >= scrollHeight - 450) {
        if (isSearchActive) {
          setVisibleSearchCount(prev => {
            if (prev >= searchResultHotels.length) return prev;
            return Math.min(prev + 15, searchResultHotels.length);
          });
        } else {
          setVisibleCitiesCount(prev => {
            if (prev >= cityGroups.length) return prev;
            return Math.min(prev + 6, cityGroups.length);
          });
        }
      }
    };

    window.addEventListener('scroll', handleWindowScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleWindowScroll);
  }, [searchResultHotels.length, cityGroups.length, isSearchActive]);

  // Observador complementar IntersectionObserver no resultado da busca
  useEffect(() => {
    if (!searchSentinelRef.current || !isSearchActive) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && typeof window !== 'undefined' && window.scrollY > 100) {
        setVisibleSearchCount(prev => {
          if (prev >= searchResultHotels.length) return prev;
          return Math.min(prev + 15, searchResultHotels.length);
        });
      }
    }, { rootMargin: '300px' });

    observer.observe(searchSentinelRef.current);
    return () => observer.disconnect();
  }, [searchResultHotels.length, isSearchActive]);

  const visibleSearchResults = searchResultHotels.slice(0, visibleSearchCount);

  // =========================================================================
  // INFINITE SCROLL DE CIDADES (MODO PÁGINA INICIAL POR CIDADE)
  // =========================================================================
  useEffect(() => {
    if (!sentinelRef.current || isSearchActive) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && typeof window !== 'undefined' && window.scrollY > 150) {
        setVisibleCitiesCount(prev => {
          if (prev >= cityGroups.length) return prev;
          return Math.min(prev + 6, cityGroups.length);
        });
      }
    }, { rootMargin: '300px' });

    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [cityGroups.length, isSearchActive]);

  // Efeito para sincronizar URL /cidades/:slug com o estado focusedCity (ao carregar e ao navegar com popstate)
  useEffect(() => {
    const syncCityFromUrl = () => {
      const parts = window.location.pathname.toLowerCase().split('/').filter(Boolean);
      if ((parts[0] === 'cidades' || parts[0] === 'cidade') && parts[1]) {
        const rawSlug = decodeURIComponent(parts[1]);
        const matched = findCityBySlug(rawSlug, hoteisList);
        if (matched) {
          setFocusedCity(matched);
        } else if (rawSlug && hoteisList.length > 0) {
          const fallbackName = rawSlug
            .split('-')
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join(' ');
          setFocusedCity(fallbackName);
        }
      }
    };

    syncCityFromUrl();

    const handlePopState = () => {
      const parts = window.location.pathname.toLowerCase().split('/').filter(Boolean);
      if ((parts[0] === 'cidades' || parts[0] === 'cidade') && parts[1]) {
        const rawSlug = decodeURIComponent(parts[1]);
        const matched = findCityBySlug(rawSlug, hoteisList);
        setFocusedCity(matched || rawSlug);
      } else if (window.location.pathname === '/' || window.location.pathname === '/hoteis') {
        locationService.setManualCityOverride('todas');
        setFocusedCity(null);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [hoteisList]);

  // Atualização dinâmica de Meta Tags Open Graph & Twitter para compartilhamento de links
  useEffect(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://hotelnozap.com.br';
    const defaultImg = `${origin}/og-image.png`;

    const setMeta = (attr: string, key: string, value: string) => {
      if (typeof document === 'undefined') return;
      let el = document.querySelector(`meta[${attr}="${key}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', value);
    };

    if (focusedCity) {
      const cityTitle = `Hotéis e Pousadas em ${focusedCity} - Hotel no Zap`;
      const cityDesc = `Confira as melhores acomodações em ${focusedCity}. Veja fotos reais, valores e reserve direto pelo WhatsApp!`;
      const citySlug = normalizeCitySlug(focusedCity);
      const cityUrl = `${origin}/cidades/${citySlug}`;

      document.title = cityTitle;
      setMeta('name', 'description', cityDesc);
      setMeta('property', 'og:title', cityTitle);
      setMeta('property', 'og:description', cityDesc);
      setMeta('property', 'og:image', defaultImg);
      setMeta('property', 'og:image:secure_url', defaultImg);
      setMeta('property', 'og:url', cityUrl);
      setMeta('property', 'og:site_name', 'Hotel no Zap');
      setMeta('name', 'twitter:title', cityTitle);
      setMeta('name', 'twitter:description', cityDesc);
      setMeta('name', 'twitter:image', defaultImg);
    } else {
      const defaultTitle = 'Hotel no Zap - Guia de Hotéis, Pousadas e Reservas';
      const defaultDesc = 'O jeito mais inteligente de se hospedar. Encontre os melhores hotéis da sua cidade, veja fotos, avaliações e reserve em instantes.';
      const defaultUrl = `${origin}/`;

      document.title = defaultTitle;
      setMeta('name', 'description', defaultDesc);
      setMeta('property', 'og:title', defaultTitle);
      setMeta('property', 'og:description', defaultDesc);
      setMeta('property', 'og:image', defaultImg);
      setMeta('property', 'og:image:secure_url', defaultImg);
      setMeta('property', 'og:url', defaultUrl);
      setMeta('property', 'og:site_name', 'Hotel no Zap');
      setMeta('name', 'twitter:title', defaultTitle);
      setMeta('name', 'twitter:description', defaultDesc);
      setMeta('name', 'twitter:image', defaultImg);
    }
  }, [focusedCity]);

  // Abertura oficial da rota /cidades/[nomedacidade]
  const handleOpenCityRoute = (citySlug: string, cityName: string) => {
    locationService.setManualCityOverride(cityName || citySlug);
    const cleanSlug = normalizeCitySlug(cityName || citySlug);
    window.history.pushState({}, '', `/cidades/${cleanSlug}`);
    setFocusedCity(cityName);
    setIsSearchPopoverOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Limpeza de filtro de cidade e retorno para a raiz /
  const handleClearCityFilter = () => {
    locationService.setManualCityOverride('todas');
    setFocusedCity(null);
    setSearchQuery('');
    setActiveCategory('Tudo');
    window.history.pushState({}, '', '/');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Determina se a cidade detectada tem acomodações no catálogo
  const matchedDetectedCity = useMemo(() => {
    if (!pendingDetectedLocation?.city || !hoteisList || hoteisList.length === 0) return null;
    return findCityBySlug(pendingDetectedLocation.city, hoteisList);
  }, [pendingDetectedLocation, hoteisList]);

  const handleConfirmDetectedCity = (e?: React.MouseEvent | React.TouchEvent) => {
    if (e) {
      try { e.preventDefault(); } catch {}
      try { e.stopPropagation(); } catch {}
    }
    try {
      const targetCity = matchedDetectedCity || pendingDetectedLocation?.city;
      if (targetCity) {
        sessionStorage.setItem('hotelnozap_location_prompt_seen', targetCity);
        localStorage.setItem('hotelnozap_location_prompt_seen', targetCity);
        localStorage.setItem('hotelnozap_location_confirmed_city', targetCity);
      }
      if (pendingDetectedLocation) {
        try {
          locationService.saveUserLocation(pendingDetectedLocation);
        } catch {}
        setUserLocation(pendingDetectedLocation);
      }

      if (matchedDetectedCity) {
        try {
          handleOpenCityRoute(normalizeCitySlug(matchedDetectedCity), matchedDetectedCity);
        } catch {}
      }
    } catch (err) {
      console.warn('[CatalogoHoteis] Erro ao confirmar localizacao:', err);
    } finally {
      setShowLocationConfirmationModal(false);
      setPendingDetectedLocation(null);
    }
  };

  const handleChooseAnotherCity = (e?: React.MouseEvent | React.TouchEvent) => {
    if (e) {
      try { e.preventDefault(); } catch {}
      try { e.stopPropagation(); } catch {}
    }
    try {
      if (pendingDetectedLocation) {
        sessionStorage.setItem('hotelnozap_location_prompt_seen', pendingDetectedLocation.city);
        localStorage.setItem('hotelnozap_location_prompt_seen', pendingDetectedLocation.city);
      }
    } catch {} finally {
      setShowLocationConfirmationModal(false);
      setPendingDetectedLocation(null);
      setIsSearchPopoverOpen(true);
    }
  };

  const handleDismissLocationModal = (e?: React.MouseEvent | React.TouchEvent) => {
    if (e) {
      try { e.preventDefault(); } catch {}
      try { e.stopPropagation(); } catch {}
    }
    try {
      if (pendingDetectedLocation) {
        sessionStorage.setItem('hotelnozap_location_prompt_seen', pendingDetectedLocation.city);
        localStorage.setItem('hotelnozap_location_prompt_seen', pendingDetectedLocation.city);
      }
    } catch {} finally {
      setShowLocationConfirmationModal(false);
      setPendingDetectedLocation(null);
    }
  };

  // Recalibra localização via sensor GPS do dispositivo (com fallback de IP)
  const handleRefreshGps = async () => {
    setIsDetectingLocation(true);
    locationService.clearManualCityOverride();
    try {
      sessionStorage.removeItem('hotelnozap_location_prompt_seen');
      const gpsLoc = await locationService.requestUserLocation();
      const loc = (gpsLoc && gpsLoc.city) ? gpsLoc : await locationService.autoDetectUserLocation();
      if (loc?.city) {
        setUserLocation(loc);
        const match = findCityBySlug(loc.city, hoteisList);
        if (match) {
          localStorage.setItem('hotelnozap_location_confirmed_city', match);
          handleOpenCityRoute(normalizeCitySlug(match), match);
        } else {
          setPendingDetectedLocation(loc);
          setShowLocationConfirmationModal(true);
        }
      }
    } catch (err) {
      console.warn('[CatalogoHoteis] Falha ao recalcular GPS:', err);
    } finally {
      setIsDetectingLocation(false);
    }
  };

  // Seleciona um destino da busca e ativa a rota da cidade
  const handleSelectDestination = (slug: string, cityName: string) => {
    handleOpenCityRoute(slug, cityName);
  };

  const handleVerHotel = (hotel: PublicHotel) => {
    const slug = hotel.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');
    window.history.pushState({}, '', `/hoteis/${slug}`);
    if (onNavigateToHotel) {
      onNavigateToHotel(hotel);
    } else {
      setSelectedHotelDetails(hotel);
    }
  };

  const openWhatsAppReservation = async (hotel: PublicHotel) => {
    const rawPhone = hotel.whatsappPhone ? hotel.whatsappPhone.replace(/\D/g, '') : '5581998765432';
    const formattedPhone = rawPhone.startsWith('55') ? rawPhone : `55${rawPhone}`;
    const initialMsg = `Olá! Encontrei o hotel *${hotel.name}* no portal *Hotel no Zap* (${hotel.city}) e gostaria de verificar disponibilidade e consultar valores de reserva!`;

    if (hotel.isImportedFromGoogle) {
      cliquesService.registrarCliqueWhatsappGoogle({
        hotel_id: hotel.id,
        hotel_name: hotel.name,
        hotel_city: hotel.city,
        hotel_uf: hotel.uf,
        hotel_phone: hotel.whatsappPhone || hotel.whatsapp || '',
        origem: 'catalogo_hoteis'
      }).catch(() => {});
    }

    webhookN8nService.dispararWebhookAtendimento({
      hotel,
      mensagem: initialMsg,
      origem: 'catalogo_hoteis',
      cliente: { nome: 'Visitante (Catálogo de Hotéis)' }
    }).catch(err => console.warn('[Webhook n8n] Erro:', err));

    try {
      const checkInDate = new Date();
      const checkOutDate = new Date();
      checkOutDate.setDate(checkOutDate.getDate() + 5);

      await reservasService.createReserva({
        nome_hospede: 'Hóspede Zap (Catálogo)',
        numero_quarto: '101',
        data_checkin: checkInDate.toISOString().split('T')[0],
        data_checkout: checkOutDate.toISOString().split('T')[0],
        valor_total: (hotel.pricePerNight || 250) * 5,
        hotel_id: hotel.id,
        observacoes: `Reserva efetuada via catálogo de hotéis para ${hotel.name}`
      });
    } catch (err) {
      console.warn('Erro ao salvar reserva no catálogo:', err);
    }

    const text = encodeURIComponent(initialMsg);
    window.open(`https://wa.me/${formattedPhone}?text=${text}`, '_blank');
  };

  // Cidades a serem renderizadas agora
  const visibleGroups = cityGroups.slice(0, visibleCitiesCount);

  // Cidade de referência para o Top 10: SOMENTE quando a cidade for filtrada
  const top10City = useMemo(() => {
    if (focusedCity && focusedCity.trim()) {
      return focusedCity.trim().toLowerCase();
    }
    return null;
  }, [focusedCity]);

  // Hotéis selecionados para o Top 10:
  // - SOMENTE hotéis que possuem a opção Top 10 marcada no seu cadastro (isTop10 === true)
  // - SOMENTE na cidade em questão (top10City)
  // - SOMENTE se houver hotéis com planos ativos (se a cidade não tiver hotel com plano, não mostra o Top 10)
  // - Hotéis importados do n8n/Google NUNCA são os primeiros (ficam no final)
  const top10Hotels = useMemo<PublicHotel[]>(() => {
    if (!top10City) return [];

    // Filtra hotéis apenas da cidade do Top 10 QUE TENHAM A OPÇÃO TOP 10 MARCADA NO CADASTRO
    const cityTop10Hotels = hoteisList.filter(h => {
      if (!h.isTop10) return false;
      const c = (h.city || '').trim().toLowerCase();
      const u = (h.uf || '').trim().toLowerCase();
      const matchesCity = 
        c === top10City ||
        `${c} - ${u}`.includes(top10City) ||
        normalizeCitySlug(h.city) === normalizeCitySlug(top10City);
      return matchesCity;
    });

    // Regra: "se a cidade em questão não tem hotel com planos então não mostra o top 10"
    const hasAnyHotelWithActivePlan = cityTop10Hotels.some(h => h.hasActivePlan && !h.isImportedFromGoogle);
    if (!hasAnyHotelWithActivePlan) {
      return [];
    }

    // Ordenação estrita:
    // 1. Planos ativos primeiro
    // 2. Fotos e quartos reais
    // 3. Importados do n8n NUNCA nos primeiros lugares
    const sorted = [...cityTop10Hotels].sort((a, b) => {
      if (a.hasActivePlan && !b.hasActivePlan) return -1;
      if (!a.hasActivePlan && b.hasActivePlan) return 1;

      if (a.hasRooms && !b.hasRooms) return -1;
      if (!a.hasRooms && b.hasRooms) return 1;

      if (a.isImportedFromGoogle && !b.isImportedFromGoogle) return 1;
      if (!a.isImportedFromGoogle && b.isImportedFromGoogle) return -1;

      return (b.pricePerNight || 0) - (a.pricePerNight || 0);
    });

    return sorted.slice(0, 10);
  }, [hoteisList, top10City]);

  // Categorias horizontais estilo Airbnb (Os Top 10 é a primeira categoria conforme solicitado)
  const CATEGORIAS_HEADER = [
    { id: 'Top10', label: 'Os Top 10', icon: 'military_tech' },
    { id: 'Tudo', label: 'Tudo', icon: 'travel_explore' },
    { id: 'Hotéis', label: 'Hotéis', icon: 'hotel' },
    { id: 'Pousadas', label: 'Pousadas', icon: 'cottage' },
    { id: 'Resorts', label: 'Resorts', icon: 'beach_access' },
    { id: 'Piscina', label: 'Com Piscina', icon: 'pool' },
    { id: 'Cafe', label: 'Café Incluso', icon: 'free_breakfast' },
  ];

  return (
    <div className="bg-white text-slate-800 font-sans min-h-screen pb-24 selection:bg-emerald-500 selection:text-white">

      {/* ========================================================================= */}
      {/* HEADER SUPERIOR COM BARRA EM CÁPSULA (ESTILO AIRBNB)                      */}
      {/* ========================================================================= */}
      <header className="sticky top-0 left-0 right-0 w-full z-40 bg-white/95 backdrop-blur-xl border-b border-slate-200/80 shadow-xs pt-[env(safe-area-inset-top,0px)]">
        {/* ========================================================================= */}
        {/* LAYOUT DESKTOP (md:flex)                                                 */}
        {/* ========================================================================= */}
        <div className="hidden md:flex h-20 w-full max-w-7xl mx-auto px-8 items-center justify-between gap-4">

          {/* 1. LOGO HOTEL NO ZAP */}
          <a 
            href="/" 
            onClick={(e) => { e.preventDefault(); handleClearCityFilter(); }}
            className="flex items-center gap-2.5 shrink-0 group cursor-pointer hover:opacity-90 transition-opacity" 
            title="Ir para a página inicial"
          >
            <ZapHotelLogo size={40} className="group-hover:scale-105 transition-transform" />
            <div className="flex flex-col leading-none">
              <span className="font-extrabold text-lg text-slate-900 tracking-tight">Hotel no Zap</span>
              <span className="text-[10px] text-[#006c49] font-bold uppercase tracking-wider">Hospitalidade Digital</span>
            </div>
          </a>

          {/* 2. SEARCH PILL CENTRAL (DESKTOP) + BOTÃO ATUALIZAR GPS */}
          <div className="flex items-center gap-2.5">
            <div className="flex items-center rounded-full border border-slate-300 shadow-sm hover:shadow-md transition-all divide-x divide-slate-200 bg-white py-1.5 px-2 relative">
              <button
                onClick={() => setIsSearchPopoverOpen(prev => !prev)}
                className="px-4 py-1.5 text-left hover:bg-slate-50 rounded-full transition-colors cursor-pointer"
              >
                <span className="block text-[11px] font-extrabold text-slate-900 leading-tight">Onde</span>
                <span className="block text-xs text-slate-500 truncate max-w-[130px]">
                  {focusedCity || (userLocation?.city ? `${userLocation.city} · ${userLocation.uf}` : 'Buscar destinos')}
                </span>
              </button>

              <button
                onClick={() => setIsSearchPopoverOpen(prev => !prev)}
                className="px-4 py-1.5 text-left hover:bg-slate-50 rounded-full transition-colors cursor-pointer"
              >
                <span className="block text-[11px] font-extrabold text-slate-900 leading-tight">Quando</span>
                <span className="block text-xs text-slate-500">Insira as datas</span>
              </button>

              <button
                onClick={() => setIsSearchPopoverOpen(prev => !prev)}
                className="px-4 py-1.5 text-left hover:bg-slate-50 rounded-full transition-colors cursor-pointer"
              >
                <span className="block text-[11px] font-extrabold text-slate-900 leading-tight">Quem</span>
                <span className="block text-xs text-slate-500">Hóspedes?</span>
              </button>

              <div className="pl-2">
                <button
                  onClick={() => setIsSearchPopoverOpen(prev => !prev)}
                  className="w-9 h-9 rounded-full bg-[#006c49] hover:bg-[#005438] text-white flex items-center justify-center transition-all shadow-xs cursor-pointer active:scale-95"
                  aria-label="Buscar"
                >
                  <span className="material-symbols-outlined text-[19px]">search</span>
                </button>
              </div>
            </div>


          </div>

          {/* 3. MENU DIREITO (QUEM SOMOS, LOGIN / CONTA) */}
          <nav className="flex items-center gap-1 sm:gap-2 font-semibold text-xs text-slate-700 shrink-0">
            <a
              href="/quem-somos"
              className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 rounded-full hover:bg-slate-100 text-slate-700 transition-all font-semibold cursor-pointer"
            >
              Quem Somos
            </a>

            <a
              href="/fale-conosco"
              className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 rounded-full hover:bg-slate-100 text-slate-700 transition-all font-semibold cursor-pointer"
            >
              Fale Conosco
            </a>

            {currentUser.isLoggedIn ? (
              <div className="relative">
                <button
                  onClick={() => setIsUserMenuOpen(prev => !prev)}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-slate-300 hover:shadow-md transition-all font-bold text-xs cursor-pointer bg-white"
                >
                  <span className="material-symbols-outlined text-lg text-slate-700">menu</span>
                  <div className="w-7 h-7 rounded-full bg-[#006c49] text-white flex items-center justify-center font-bold text-xs">
                    {currentUser.name.substring(0, 1).toUpperCase()}
                  </div>
                </button>

                {isUserMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setIsUserMenuOpen(false)} />
                    <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-2xl border border-slate-100 p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                      <div className="px-3 py-2 border-b border-slate-100 mb-1">
                        <p className="text-[11px] text-slate-400 font-medium">Logado como</p>
                        <p className="text-xs font-bold text-slate-900 truncate">{currentUser.name}</p>
                      </div>
                      <button
                        onClick={() => { navigateSpa('/minhaconta'); }}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-base text-[#006c49]">dashboard</span>
                        <span>Área do Hóspede</span>
                      </button>
                      <button
                        onClick={() => {
                          localStorage.removeItem('hotelnozap_user_role');
                          localStorage.removeItem('hotelnozap_user_email');
                          localStorage.removeItem('hotelnozap_user_name');
                          localStorage.removeItem('hotelnozap_current_user');
                          try { sessionStorage.clear(); } catch {}
                          window.location.href = '/';
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-2 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-base">logout</span>
                        <span>Sair da conta</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <button
                onClick={() => {
                  if (onNavigateToLogin) onNavigateToLogin();
                  else window.location.href = getAppLoginUrl();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#006C49] hover:bg-[#005438] text-white text-xs font-bold transition-all shadow-sm hover:shadow-md cursor-pointer active:scale-95 border border-[#006C49]"
              >
                <span className="material-symbols-outlined text-base text-white font-bold">account_circle</span>
                <span className="text-white font-bold">Entrar</span>
              </button>
            )}
          </nav>
        </div>

        {/* ========================================================================= */}
        {/* LAYOUT MOBILE (md:hidden)                                                 */}
        {/* Logo à esquerda / Quem Somos e Fale Conosco à direita / Pesquisa abaixo   */}
        {/* ========================================================================= */}
        <div className="flex md:hidden flex-col w-full px-4 pt-3 pb-2.5">
          
          {/* TOPO: LOGO À ESQUERDA + QUEM SOMOS E FALE CONOSCO À DIREITA */}
          <div className="flex items-center justify-between w-full gap-2">
            {/* 1. LOGO, NOME E SLOGAN ALINHADOS À ESQUERDA */}
            <a 
              href="/" 
              onClick={(e) => { e.preventDefault(); handleClearCityFilter(); }}
              className="flex items-center gap-2 group cursor-pointer hover:opacity-90 transition-opacity shrink-0" 
              title="Ir para a página inicial"
            >
              <ZapHotelLogo size={32} className="group-hover:scale-105 transition-transform" />
              <div className="flex flex-col leading-none text-left">
                <span className="font-extrabold text-base text-slate-900 tracking-tight">Hotel no Zap</span>
                <span className="text-[9px] text-[#006c49] font-bold uppercase tracking-wider mt-0.5">Hospitalidade Digital</span>
              </div>
            </a>

            {/* 2. QUEM SOMOS E FALE CONOSCO NO TOPO DIREITO */}
            <div className="flex items-center gap-3 shrink-0 text-xs font-bold text-slate-800">
              <a
                href="/quem-somos"
                className="hover:text-emerald-700 transition-colors whitespace-nowrap"
              >
                Quem Somos
              </a>
              <a
                href="/fale-conosco"
                className="hover:text-emerald-700 transition-colors whitespace-nowrap"
              >
                Fale Conosco
              </a>
            </div>
          </div>

          {/* 2. BARRA DE PESQUISA ELEGANTE E COMPLETA */}
          <div className="mt-2.5 w-full">
            <button
              onClick={() => setIsSearchPopoverOpen(true)}
              className="w-full flex items-center gap-2.5 px-4 py-2.5 rounded-full border border-slate-200/90 bg-white shadow-xs hover:shadow-md text-left transition-all active:scale-[0.99] cursor-pointer"
            >
              <span className="material-symbols-outlined text-lg text-[#006c49] shrink-0">search</span>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-extrabold text-slate-900 leading-tight truncate">
                  {focusedCity 
                    ? `Destino: ${focusedCity}` 
                    : userLocation?.city 
                      ? `Perto de você em ${userLocation.city}` 
                      : 'Inicie sua busca'}
                </p>
                <p className="text-[10px] text-slate-500 truncate">
                  {userLocation?.city && !focusedCity
                    ? `${userLocation.city} · ${userLocation.uf || 'Brasil'} • Ver acomodações`
                    : 'Qualquer destino • Escolher cidade'}
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* POPOVER FLUTUANTE DE DESTINOS (SEM MODAL, ESTILO AIRBNB) */}
        {isSearchPopoverOpen && (
          <>
            <div className="fixed inset-0 z-40 bg-black/20 backdrop-blur-2xs" onClick={() => setIsSearchPopoverOpen(false)} />
            <div className="absolute top-[112px] md:top-20 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-200/90 p-4 sm:p-5 z-50 animate-in fade-in zoom-in-95 duration-150 mx-auto">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-emerald-700 text-base">travel_explore</span>
                  Destinos Parceiros Hotel no Zap
                </span>
                <button
                  onClick={() => setIsSearchPopoverOpen(false)}
                  className="w-7 h-7 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-base">close</span>
                </button>
              </div>

              {/* Botão de captura/atualização de GPS */}
              <div className="mt-3">
                <button
                  type="button"
                  onClick={async () => {
                    locationService.clearManualCityOverride();
                    setIsDetectingLocation(true);
                    const loc = await locationService.autoDetectUserLocation();
                    setIsDetectingLocation(false);
                    if (loc && loc.city) {
                      setUserLocation(loc);
                      const matchingCity = findCityBySlug(loc.city, hoteisList);
                      if (matchingCity) {
                        handleOpenCityRoute(normalizeCitySlug(matchingCity), matchingCity);
                      } else {
                        setFocusedCity(null);
                      }
                      setIsSearchPopoverOpen(false);
                    }
                  }}
                  className="w-full p-2.5 rounded-xl bg-emerald-50/80 hover:bg-emerald-100/90 border border-emerald-200/80 text-left flex items-center justify-between transition-colors group cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                      <span className="material-symbols-outlined text-base" style={{ fontVariationSettings: "'FILL' 1" }}>near_me</span>
                    </div>
                    <div>
                      <p className="font-extrabold text-xs text-emerald-950">
                        {userLocation?.city ? `Localização atual: ${userLocation.city} · ${userLocation.uf}` : 'Usar minha localização atual (GPS)'}
                      </p>
                      <p className="text-[10px] text-emerald-700">
                        {userLocation?.city ? 'Clique para atualizar acomodações mais próximas' : 'Detectar hotéis próximos automaticamente'}
                      </p>
                    </div>
                  </div>
                  <span className="material-symbols-outlined text-sm text-emerald-700 group-hover:translate-x-0.5 transition-transform">
                    my_location
                  </span>
                </button>
              </div>

              {/* Input de filtro imediato */}
              <div className="mt-2.5 relative">
                <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-lg">search</span>
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Digite o nome da cidade ou hotel..."
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Lista com scroll de destinos */}
              <div className="mt-3 max-h-64 overflow-y-auto space-y-1 divide-y divide-slate-100">
                {allDestinations
                  .filter(d => !searchQuery.trim() || d.city.toLowerCase().includes(searchQuery.toLowerCase()) || d.uf.toLowerCase().includes(searchQuery.toLowerCase()))
                  .map(dest => (
                    <button
                      key={dest.slug}
                      onClick={() => handleSelectDestination(dest.slug, dest.city)}
                      className="w-full p-2.5 rounded-xl hover:bg-emerald-50/70 text-left flex items-center justify-between transition-colors group cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-slate-100 group-hover:bg-emerald-100 text-slate-600 group-hover:text-emerald-800 flex items-center justify-center transition-colors">
                          <span className="material-symbols-outlined text-lg">apartment</span>
                        </div>
                        <div>
                          <p className="font-bold text-xs sm:text-sm text-slate-900 group-hover:text-emerald-950">{dest.city} · {dest.uf}</p>
                          <p className="text-[11px] text-slate-500">{dest.count} {dest.count === 1 ? 'hotel verificado' : 'hotéis verificados'}</p>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-emerald-700 opacity-0 group-hover:opacity-100 transition-opacity">Explorar ➔</span>
                    </button>
                  ))}
              </div>
            </div>
          </>
        )}
        {/* ========================================================================= */}
        {/* BARRA DE CATEGORIAS HORIZONTAL (CHIPS ESTILO AIRBNB)                      */}
        {/* ========================================================================= */}
        <div className="border-t border-slate-200/70 bg-white/95">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 flex items-center justify-between sm:justify-around md:justify-evenly gap-3 sm:gap-6 overflow-x-auto py-2.5 sm:py-3 no-scrollbar w-full">
            {CATEGORIAS_HEADER.map(cat => {
              const isActive = activeCategory === cat.label || (cat.id === 'Tudo' && activeCategory === 'Tudo');
              return (
                <button
                  key={cat.id}
                  onClick={() => {
                    setActiveCategory(cat.label);
                    if (cat.id === 'Top10' || cat.id === 'Tudo') {
                      setFocusedCity(null);
                      setSearchQuery('');
                    }
                  }}
                  className={`flex flex-col items-center justify-center gap-1 pb-2 pt-1 transition-all shrink-0 cursor-pointer border-b-2 text-xs sm:text-sm group min-w-[58px] sm:min-w-[80px] ${
                    isActive
                      ? 'border-slate-900 text-slate-900 font-bold'
                      : 'border-transparent text-slate-500 hover:text-slate-900 hover:border-slate-300 font-semibold'
                  }`}
                >
                  <span className={`material-symbols-outlined text-[26px] sm:text-[30px] transition-transform duration-200 group-hover:scale-110 ${
                    isActive ? 'text-slate-900' : 'text-slate-500 group-hover:text-slate-900'
                  }`}>
                    {cat.icon}
                  </span>
                  <span className="tracking-tight whitespace-nowrap">{cat.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* ========================================================================= */}
      {/* CORPO PRINCIPAL: SEÇÕES DE CARROSSEL HORIZONTAL OU RESULTADO DA BUSCA    */}
      {/* ========================================================================= */}
      <main className="max-w-[1680px] mx-auto px-5 sm:px-8 pt-6 pb-28 lg:pb-10 space-y-8">


        {loading ? (
          <div className="py-24 text-center space-y-4">
            <div className="w-12 h-12 rounded-full border-4 border-emerald-600 border-t-transparent animate-spin mx-auto" />
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Carregando acomodações da rede...</p>
          </div>
        ) : isSearchActive ? (
          /* ========================================================================= */
          /* MODO RESULTADO DA BUSCA: 5 CARDS POR LINHA (SOMENTE QUANDO PESQUISADO)    */
          /* ========================================================================= */
          <div className="space-y-6">
            {/* CABEÇALHO DO RESULTADO DA BUSCA / CIDADE */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                    {focusedCity ? `Hotéis e Pousadas em ${focusedCity}` : `Busca por "${searchQuery}"`}
                  </h1>
                  <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold shadow-2xs">
                    {searchResultHotels.length} {searchResultHotels.length === 1 ? 'acomodação' : 'acomodações'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 font-medium mt-1">
                  {focusedCity 
                    ? `Exibindo todas as acomodações disponíveis em ${focusedCity}` 
                    : `Resultados encontrados para "${searchQuery}"`}
                </p>
              </div>

              {/* AÇÃO: LIMPAR BUSCA E VOLTAR À HOME POR CIDADES */}
              <div className="flex items-center gap-2">
                <button
                  onClick={handleClearCityFilter}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95"
                >
                  <span className="material-symbols-outlined text-base">arrow_back</span>
                  <span>Ver todas as cidades</span>
                </button>
              </div>
            </div>

            {/* SE A CIDADE TIVER TOP 10 (COM PLANOS ATIVOS), EXIBE O TOP 10 DA CIDADE NO TOPO */}
            {top10Hotels.length > 0 && (
              <section className="space-y-4 pb-6 border-b border-slate-200">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-xs">
                    <span className="material-symbols-outlined text-xl" style={{ fontVariationSettings: "'FILL' 1" }}>military_tech</span>
                  </div>
                  <div>
                    <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                      <span>Os Top 10 em {focusedCity || top10Hotels[0]?.city}</span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold">
                        {top10Hotels.length} {top10Hotels.length === 1 ? 'hotel' : 'hotéis'}
                      </span>
                    </h2>
                    <p className="text-xs text-slate-500 font-medium">
                      As melhores acomodações recomendadas e verificadas com atendimento no WhatsApp
                    </p>
                  </div>
                </div>

                {/* GRADE DO TOP 10 (2 colunas no mobile, 5 no desktop) */}
                <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-5 gap-3.5 sm:gap-5">
                  {top10Hotels.map((hotel) => (
                    <AirbnbHotelCard
                      key={`city-top10-${hotel.id}`}
                      hotel={hotel}
                      onHotelClick={handleVerHotel}
                      isFav={favorites.has(hotel.id)}
                      toggleFavorite={toggleFavorite}
                      className="w-full"
                    />
                  ))}
                </div>
              </section>
            )}

            {/* SE NÃO ENCONTROU NENHUM HOTEL */}
            {searchResultHotels.length === 0 ? (
              <div className="py-20 text-center bg-slate-50 rounded-3xl border border-slate-200 p-8 space-y-3">
                <span className="material-symbols-outlined text-4xl text-slate-400">search_off</span>
                <h3 className="text-base font-bold text-slate-900">
                  Nenhuma acomodação encontrada para os filtros selecionados
                </h3>
                <p className="text-xs text-slate-500">Tente buscar por outra cidade ou mudar a categoria.</p>
                <button
                  onClick={handleClearCityFilter}
                  className="px-4 py-2 bg-[#006c49] text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer active:scale-95"
                >
                  Voltar à Página Inicial
                </button>
              </div>
            ) : (
              <div className="space-y-8">
                {/* 1. SEÇÃO EXCLUSIVA: HOTÉIS COM FOTOS DOS QUARTOS (SE HOUVER) */}
                {searchHotelsWithRooms.length > 0 && (
                  <section className="space-y-4 pb-6 border-b border-slate-200">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
                        <span className="material-symbols-outlined text-xl" style={{ fontVariationSettings: "'FILL' 1" }}>bed</span>
                      </div>
                      <div>
                        <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                          <span>Hotéis com fotos dos quartos</span>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[11px] font-bold">
                            {searchHotelsWithRooms.length} {searchHotelsWithRooms.length === 1 ? 'acomodação' : 'acomodações'}
                          </span>
                        </h2>
                        <p className="text-xs text-slate-500 font-medium">
                          Acomodações com fotos dos quartos e valores das diárias disponíveis
                        </p>
                      </div>
                    </div>

                    {/* GRADE DE HOTÉIS COM QUARTOS */}
                    <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-5 gap-3.5 sm:gap-5">
                      {searchHotelsWithRooms.map((hotel) => (
                        <AirbnbHotelCard
                          key={`with-rooms-${hotel.id}`}
                          hotel={hotel}
                          onHotelClick={handleVerHotel}
                          isFav={favorites.has(hotel.id)}
                          toggleFavorite={toggleFavorite}
                          className="w-full"
                        />
                      ))}
                    </div>
                  </section>
                )}

                {/* 2. SEÇÃO: TODAS AS ACOMODAÇÕES (COM BOTÃO COMPARTILHAR) */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3 pb-2 border-b border-slate-100 flex-wrap">
                    <div className="flex items-center gap-2">
                      <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                        {focusedCity ? `Todas as acomodações em ${focusedCity}` : 'Todas as acomodações'}
                      </h2>
                      <span className="text-xs font-semibold text-slate-400">
                        ({searchOtherHotels.length} {searchOtherHotels.length === 1 ? 'disponível' : 'disponíveis'})
                      </span>
                    </div>

                    {/* BOTÃO COMPARTILHAR A CIDADE */}
                    <button
                      type="button"
                      onClick={handleShareCity}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-slate-300 hover:border-emerald-600 hover:text-emerald-700 hover:bg-emerald-50/50 bg-white text-slate-700 text-xs font-bold transition-all shadow-2xs cursor-pointer active:scale-95"
                      title={focusedCity ? `Compartilhar link de acomodações em ${focusedCity}` : 'Compartilhar esta busca'}
                    >
                      <span className="material-symbols-outlined text-base text-emerald-600">share</span>
                      <span>Compartilhar</span>
                    </button>
                  </div>

                  {/* GRADE DE CARDS COM RESPONSIVIDADE (2 no mobile, 5 no xl/2xl) */}
                  <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-5 gap-3.5 sm:gap-5">
                    {searchOtherHotels.slice(0, visibleSearchCount).map((hotel) => (
                      <AirbnbHotelCard
                        key={hotel.id}
                        hotel={hotel}
                        onHotelClick={handleVerHotel}
                        isFav={favorites.has(hotel.id)}
                        toggleFavorite={toggleFavorite}
                        className="w-full"
                      />
                    ))}
                  </div>
                </div>

                {/* SENTINELA DE SCROLL INFINITO DA BUSCA */}
                <div ref={searchSentinelRef} className="py-8 text-center space-y-3">
                  {visibleSearchCount < searchResultHotels.length ? (
                    <div className="flex items-center justify-center gap-2.5 text-xs font-bold text-slate-500">
                      <div className="w-4 h-4 rounded-full border-2 border-emerald-600 border-t-transparent animate-spin" />
                      <span>Carregando mais acomodações conforme você rola a página...</span>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 font-medium">
                      ✓ Você visualizou todas as {searchResultHotels.length} acomodações encontradas nesta busca.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : activeCategory === 'Os Top 10' ? (
          /* ========================================================================= */
          /* MODO OS TOP 10: 2 LINHAS DE 5 NO DESKTOP, 2 POR LINHA NO MOBILE          */
          /* ========================================================================= */
          <div className="space-y-6">
            {/* CABEÇALHO DO TOP 10 */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-xs">
                    <span className="material-symbols-outlined text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>military_tech</span>
                  </div>
                  <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                    {top10City ? `Os Top 10 em ${top10Hotels[0]?.city || ''}` : 'Os Top 10'}
                  </h1>
                  <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold shadow-2xs">
                    {top10Hotels.length} {top10Hotels.length === 1 ? 'hotel selecionado' : 'hotéis selecionados'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 font-medium mt-1">
                  Acomodações verificadas com alto padrão de atendimento e suporte via WhatsApp.
                </p>
              </div>

              {/* AÇÃO: VOLTAR A TODAS AS CIDADES */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setActiveCategory('Tudo');
                    setFocusedCity(null);
                    setSearchQuery('');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95"
                >
                  <span className="material-symbols-outlined text-base">travel_explore</span>
                  <span>Ver todas as cidades</span>
                </button>
              </div>
            </div>

            {/* SE AINDA NÃO HÁ HOTÉIS SELECIONADOS PARA O TOP 10 NA CIDADE */}
            {top10Hotels.length === 0 ? (
              <div className="py-20 text-center bg-amber-50/40 rounded-3xl border border-amber-200/80 p-8 space-y-3 max-w-xl mx-auto">
                <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto shadow-xs">
                  <span className="material-symbols-outlined text-3xl" style={{ fontVariationSettings: "'FILL' 1" }}>military_tech</span>
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  {focusedCity 
                    ? `Ainda não temos avaliações suficientes para hotéis no Top 10 de ${focusedCity}`
                    : 'Ainda não temos avaliações suficientes para selecionar o Top 10 desta região'}
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Estamos analisando as notas dos hóspedes, fotos reais e a agilidade no atendimento para montar o ranking oficial.
                </p>
                <button
                  onClick={() => setActiveCategory('Tudo')}
                  className="px-4 py-2 bg-[#006c49] text-white text-xs font-bold rounded-xl shadow-xs hover:bg-[#005438] transition-all cursor-pointer active:scale-95"
                >
                  Explorar todas as acomodações
                </button>
              </div>
            ) : (
              /* GRADE: DESKTOP 2 LINHAS DE 5 CARDS (md:grid-cols-5) | MOBILE 2 CARDS POR LINHA (grid-cols-2) */
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5 sm:gap-5">
                {top10Hotels.map((hotel) => (
                  <AirbnbHotelCard
                    key={hotel.id}
                    hotel={hotel}
                    onHotelClick={handleVerHotel}
                    isFav={favorites.has(hotel.id)}
                    toggleFavorite={toggleFavorite}
                    className="w-full"
                  />
                ))}
              </div>
            )}
          </div>
        ) : cityGroups.length === 0 ? (
          <div className="py-20 text-center bg-slate-50 rounded-3xl border border-slate-200 p-8 space-y-3">
            <span className="material-symbols-outlined text-4xl text-slate-400">search_off</span>
            <h3 className="text-base font-bold text-slate-900">Nenhum hotel encontrado</h3>
            <p className="text-xs text-slate-500">Tente buscar por outra cidade ou categoria.</p>
            <button
              onClick={() => { setSearchQuery(''); setActiveCategory('Tudo'); setFocusedCity(null); }}
              className="px-4 py-2 bg-[#006c49] text-white text-xs font-bold rounded-xl shadow-xs"
            >
              Limpar Filtros
            </button>
          </div>
        ) : (
          /* ========================================================================= */
          /* MODO PÁGINA INICIAL: DIVIDIDO POR CIDADES COM CARROSSÉIS CONFORME AIRBNB  */
          /* ========================================================================= */
          <>
            {/* AVISO QUANDO A CIDADE DO USUÁRIO NÃO POSSUI HOTÉIS DIRETAMENTE */}
            {userLocation?.city && !userCityHasHotels && (
              <div className="bg-gradient-to-r from-emerald-50 via-teal-50/60 to-white border border-emerald-200/90 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <span className="material-symbols-outlined text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>near_me</span>
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                        Você está em {userLocation.city}{userLocation.uf ? ` · ${userLocation.uf}` : ''}
                      </h3>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">
                        GPS Ativo
                      </span>
                    </div>
                    <p className="text-[11px] sm:text-xs text-slate-600 mt-0.5">
                      Ainda não temos acomodações cadastradas diretamente em {userLocation.city}. Confira abaixo os destinos parceiros mais procurados e próximos para sua estadia!
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* CARROSSÉIS RENDERIZADOS POR CIDADE (CIDADE DO GPS NO TOPO, DEMAIS DE A a Z) */}
            {cityGroups.slice(0, visibleCitiesCount).map((group) => (
              <CityCarousel
                key={group.slug}
                group={group}
                onHotelClick={handleVerHotel}
                favorites={favorites}
                toggleFavorite={toggleFavorite}
                onCityClick={handleOpenCityRoute}
              />
            ))}

            {/* SENTINELA DE SCROLL INFINITO DE CIDADES NA HOME */}
            <div ref={sentinelRef} className="py-8 text-center">
              {visibleCitiesCount < cityGroups.length ? (
                <div className="flex items-center justify-center gap-2.5 text-xs font-bold text-slate-500">
                  <div className="w-4 h-4 rounded-full border-2 border-emerald-600 border-t-transparent animate-spin" />
                  <span>Carregando mais cidades conforme você rola a página...</span>
                </div>
              ) : (
                <p className="text-xs text-slate-400 font-medium">
                  ✓ Você explorou todas as cidades e destinos disponíveis na rede.
                </p>
              )}
            </div>
          </>
        )}
      </main>

      {/* ========================================================================= */}
      {/* BARRA INFERIOR MOBILE FIXA (ESTILO AIRBNB)                                 */}
      {/* ========================================================================= */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-xl border-t border-slate-200 px-6 pt-2.5 pb-safe flex items-center justify-around shadow-lg">
        <button
          onClick={() => { window.scrollTo({ top: 0, behavior: 'smooth' }); }}
          className="flex flex-col items-center gap-0.5 px-4 py-1.5 text-emerald-800 font-extrabold text-[10px]"
        >
          <span className="material-symbols-outlined text-2xl">search</span>
          <span>Explorar</span>
        </button>

        <button
          onClick={() => setIsSearchPopoverOpen(true)}
          className="flex flex-col items-center gap-0.5 px-4 py-1.5 text-slate-500 font-bold text-[10px]"
        >
          <span className="material-symbols-outlined text-2xl">location_on</span>
          <span>Destinos</span>
        </button>

        <button
          onClick={() => {
            if (currentUser.isLoggedIn) {
              navigateSpa('/minhaconta');
            } else if (onNavigateToLogin) {
              onNavigateToLogin();
            } else {
              window.location.href = getAppLoginUrl();
            }
          }}
          className="flex flex-col items-center gap-0.5 px-4 py-1.5 text-slate-500 font-bold text-[10px]"
        >
          <span className="material-symbols-outlined text-2xl">account_circle</span>
          <span>{currentUser.isLoggedIn ? 'Perfil' : 'Entrar'}</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* MODAL DETALHES DO HOTEL                                                   */}
      {/* ========================================================================= */}
      {selectedHotelDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in overflow-y-auto">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col my-auto max-h-[90vh]">
            <div className="relative h-64 w-full bg-slate-900">
              <img src={getSafeHotelImageUrl(selectedHotelDetails)} alt={selectedHotelDetails.name} className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/30 to-transparent" />
              <button
                onClick={() => setSelectedHotelDetails(null)}
                className="absolute top-4 right-4 bg-black/60 hover:bg-black/80 text-white rounded-full p-2 transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
              <div className="absolute bottom-4 left-6 right-6 text-white space-y-1">
                <span className="px-3 py-1 rounded-full bg-[#10B981] text-white text-xs font-bold">{selectedHotelDetails.category}</span>
                <h3 className="text-xl sm:text-2xl font-extrabold text-white">{selectedHotelDetails.name}</h3>
                <p className="text-xs text-emerald-200 flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm">location_on</span>
                  <span>{selectedHotelDetails.neighborhood}, {selectedHotelDetails.city} - {selectedHotelDetails.uf}</span>
                </p>
              </div>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-slate-700 text-xs sm:text-sm">
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2">
                <h4 className="font-bold text-slate-900 text-sm">Sobre esta acomodação</h4>
                <p className="text-slate-600 leading-relaxed">
                  {selectedHotelDetails.roomTitle || 'Hospedagem verificada'}. Reserva direta e transparente com atendimento ágil da recepção pelo WhatsApp.
                </p>
              </div>

              {selectedHotelDetails.amenities && selectedHotelDetails.amenities.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-bold text-slate-900 text-sm">Comodidades inclusas</h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {selectedHotelDetails.amenities.map((am, i) => (
                      <div key={i} className="flex items-center gap-2 p-2.5 bg-emerald-50/50 rounded-xl border border-emerald-100 text-emerald-950">
                        <span className="material-symbols-outlined text-emerald-700 text-lg">{am.icon}</span>
                        <span className="font-semibold text-xs">{am.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-gradient-to-r from-emerald-50 to-teal-50 p-4 rounded-2xl border border-emerald-200 flex items-center justify-between">
                <div>
                  <span className="text-xs text-slate-500 block">Diária a partir de</span>
                  <span className="text-2xl font-black text-slate-900">
                    {selectedHotelDetails.pricePerNight > 0 ? `R$ ${selectedHotelDetails.pricePerNight}` : 'Sob Consulta'}
                  </span>
                  <span className="text-[11px] font-bold text-emerald-700 block">{selectedHotelDetails.cancellationText}</span>
                </div>
                <button
                  onClick={() => openWhatsAppReservation(selectedHotelDetails)}
                  className="py-3 px-5 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-md transition-all cursor-pointer active:scale-95"
                >
                  <span className="material-symbols-outlined text-lg">chat</span>
                  <span>Chamar no WhatsApp</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}



      {/* ========================================================================= */}
      {/* FOOTER                                                                    */}
      {/* ========================================================================= */}
      <footer className="w-full bg-slate-900 text-slate-400 py-10 border-t border-slate-800 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 flex flex-col md:flex-row items-center justify-between gap-6 text-xs">
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <a href="/" className="flex items-center gap-3 group cursor-pointer hover:opacity-90 transition-opacity" title="Ir para a página inicial">
              <ZapHotelLogo size={32} className="group-hover:scale-105 transition-transform" />
              <div>
                <span className="font-bold text-white block">© 2026 Hotel no Zap CNPJ: 53.422.578/0001-00</span>
                <span className="text-slate-500">Rede Inteligente de Pousadas e Hotéis</span>
              </div>
            </a>

            {/* Ícones das Redes Sociais do Hotel no Zap */}
            <div className="flex items-center gap-2 border-t sm:border-t-0 sm:border-l border-slate-800 pt-3 sm:pt-0 sm:pl-4">
              {/* Instagram */}
              <a
                href="https://www.instagram.com/hotelnozap/"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-gradient-to-tr hover:from-amber-500 hover:via-rose-600 hover:to-purple-600 text-slate-400 hover:text-white flex items-center justify-center transition-all shadow-xs cursor-pointer group"
                title="Instagram Oficial Hotel no Zap"
              >
                <svg className="w-4 h-4 fill-current group-hover:scale-110 transition-transform" viewBox="0 0 24 24">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
                </svg>
              </a>

              {/* Facebook */}
              <a
                href="https://www.facebook.com/hotelnozap/"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-[#1877F2] text-slate-400 hover:text-white flex items-center justify-center transition-all shadow-xs cursor-pointer group"
                title="Facebook Oficial Hotel no Zap"
              >
                <svg className="w-4 h-4 fill-current group-hover:scale-110 transition-transform" viewBox="0 0 24 24">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                </svg>
              </a>

              {/* TikTok */}
              <a
                href="https://www.tiktok.com/@hotelnozap"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-all shadow-xs cursor-pointer group"
                title="TikTok Oficial Hotel no Zap"
              >
                <svg className="w-4 h-4 fill-current group-hover:scale-110 transition-transform" viewBox="0 0 24 24">
                  <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-1.01v8.86c0 1.57-.29 3.14-.92 4.58-.69 1.58-1.77 2.97-3.13 3.96-1.39 1.01-3.06 1.64-4.81 1.74-1.78.11-3.58-.27-5.18-1.05-1.63-.79-3.02-2.01-4-3.53-.98-1.52-1.5-3.32-1.48-5.13.02-1.8.58-3.58 1.58-5.08 1.01-1.5 2.43-2.68 4.09-3.37 1.66-.69 3.51-.83 5.27-.41v4.18c-1.02-.31-2.14-.31-3.14.01-.98.31-1.82.95-2.39 1.81-.57.86-.83 1.9-.74 2.94.09 1.04.56 2.02 1.31 2.75.76.73 1.77 1.15 2.82 1.18 1.06.03 2.1-.33 2.89-1.02.8-.69 1.32-1.67 1.45-2.73.07-.58.07-1.16.07-1.74V.02z"/>
                </svg>
              </a>
            </div>
          </div>

          {/* Selo Google Play (Desktop & Mobile) */}
          <a
            href="https://play.google.com/store/apps/details?id=com.hoteldozap.app"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block hover:opacity-90 active:scale-95 transition-all cursor-pointer shrink-0"
            title="Disponível no Google Play"
          >
            <img
              src="/google-play-badge.png"
              alt="Disponível no Google Play"
              className="h-9 sm:h-11 w-auto object-contain"
            />
          </a>

          {/* Mobile: Quem Somos e Fale Conosco Centralizados entre Redes Sociais e Políticas */}
          <div className="flex md:hidden items-center justify-center gap-3 text-slate-300 font-semibold text-xs border-y border-slate-800/80 py-2.5 w-full my-1">
            <a
              href="/quem-somos"
              className="hover:text-white transition-colors"
            >
              Quem Somos
            </a>
            <span className="text-slate-600 select-none">•</span>
            <a
              href="/fale-conosco"
              className="hover:text-white transition-colors"
            >
              Fale Conosco
            </a>
          </div>

          {/* Links Institucionais: Privacidade, Termos e Informações da Empresa */}
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-slate-400 font-medium">
            <a
              href="/privacidade"
              className="hover:text-white transition-colors cursor-pointer"
            >
              Privacidade
            </a>
            <span className="text-slate-600 select-none">•</span>
            <a
              href="/termos"
              className="hover:text-white transition-colors cursor-pointer"
            >
              Termos
            </a>
            <span className="text-slate-600 select-none">•</span>
            <a
              href="/empresa"
              className="hover:text-white transition-colors cursor-pointer"
            >
              Informações da empresa
            </a>
          </div>
        </div>
      </footer>

      
      {/* ========================================================================= */}
      {/* MODAL INTELIGENTE DE CONFIRMAÇÃO DE CIDADE / LOCALIZAÇÃO                 */}
      {/* ========================================================================= */}
      {showLocationConfirmationModal && pendingDetectedLocation && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div 
            className="fixed inset-0" 
            onClick={handleDismissLocationModal} 
          />
          <div className="relative w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 sm:p-7 shadow-2xl border border-slate-100 z-10 animate-in slide-in-from-bottom sm:zoom-in-95 duration-200">
            {/* Botão Fechar X */}
            <button
              onClick={handleDismissLocationModal}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
              title="Fechar"
            >
              <span className="material-symbols-outlined text-xl">close</span>
            </button>

            {/* Ícone com Destaque */}
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-100/80 shadow-xs mb-3.5">
              <span className="material-symbols-outlined text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>
                location_on
              </span>
            </div>

            {/* Tag de Destaque */}
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold uppercase tracking-wider mb-2">
              Sua Região
            </span>

            {/* Título Principal */}
            <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight leading-snug">
              Você está em {pendingDetectedLocation.city}{pendingDetectedLocation.uf ? ` - ${pendingDetectedLocation.uf}` : ''}?
            </h3>

            {/* Texto Explicativo */}
            <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
              {matchedDetectedCity 
                ? `Encontramos hotéis e pousadas parceiros disponíveis em ${matchedDetectedCity}. Deseja ver as opções desta cidade?`
                : `Ainda estamos expandindo para ${pendingDetectedLocation.city}, mas você pode explorar todas as acomodações disponíveis em nosso catálogo.`}
            </p>

            {/* Ações */}
            <div className="mt-6 flex flex-col gap-2.5">
              {matchedDetectedCity ? (
                <button
                  type="button"
                  onClick={handleConfirmDetectedCity}
                                    className="w-full py-3.5 px-5 rounded-2xl bg-[#003400] hover:bg-[#002500] active:bg-[#001f00] text-white font-extrabold text-sm shadow-md shadow-emerald-950/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer touch-manipulation"
                >
                  <span className="material-symbols-outlined text-lg">check_circle</span>
                  <span>Sim, estou em {matchedDetectedCity || pendingDetectedLocation.city}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleDismissLocationModal}
                  className="w-full py-3.5 px-5 rounded-2xl bg-[#003400] hover:bg-[#002500] text-white font-extrabold text-sm shadow-md shadow-emerald-950/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-lg">explore</span>
                  <span>Explorar todos os destinos</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleChooseAnotherCity}
                className="w-full py-3 px-5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm active:scale-[0.98] transition-all cursor-pointer"
              >
                Escolher outra cidade
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FEEDBACK FLUTUANTE DE COMPARTILHAMENTO */}
      {shareToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#003400] text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs font-bold animate-fadeIn border border-emerald-500/30">
          <span className="material-symbols-outlined text-emerald-300 text-lg">check_circle</span>
          <span>{shareToast}</span>
        </div>
      )}

      <DownloadAppModal />

    </div>
  );
};
 
export const CatalogoHoteis = React.memo(CatalogoHoteisComponent);
export default CatalogoHoteis;
