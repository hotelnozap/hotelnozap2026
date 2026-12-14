import React, { useEffect, useState } from 'react';
import { isAppInstalled } from '../services/nativePushService';

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.hoteldozap.app';
const MODAL_DELAY_MS = 5000;

function isBlockedAppleDevice(): boolean {
  if (typeof navigator === 'undefined') return false;

  const ua = navigator.userAgent || '';
  const platform = navigator.platform || '';
  const uaDataPlatform = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform || '';

  const isIOS = /iPhone|iPad|iPod/i.test(ua) || /iPhone|iPad|iPod/i.test(platform);
  const isIPadOS = platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  const isMac =
    /Macintosh|Mac OS X|MacPPC|MacIntel/i.test(ua) ||
    /Mac/i.test(platform) ||
    /macOS|iOS/i.test(uaDataPlatform);

  return isIOS || isIPadOS || isMac;
}

function isMainHotelNoZapHomepage(): boolean {
  if (typeof window === 'undefined') return false;

  const host = window.location.hostname.toLowerCase();
  const path = window.location.pathname;
  const isMainDomain = host === 'hotelnozap.com.br' || host === 'www.hotelnozap.com.br';
  const isRootPage = path === '/' || path === '';

  return isMainDomain && isRootPage;
}

function shouldShowDownloadAppModal(): boolean {
  if (!isMainHotelNoZapHomepage()) return false;
  if (isBlockedAppleDevice()) return false;
  if (isAppInstalled()) return false;
  return true;
}

export const DownloadAppModal: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!shouldShowDownloadAppModal()) return;

    const timer = window.setTimeout(() => {
      if (shouldShowDownloadAppModal()) {
        setIsOpen(true);
      }
    }, MODAL_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/65 backdrop-blur-sm p-4 animate-in fade-in duration-300"
      role="dialog"
      aria-modal="true"
      aria-labelledby="download-app-modal-title"
      onClick={() => setIsOpen(false)}
    >
      <div
        className="relative w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl border border-emerald-100 animate-in zoom-in-95 duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          aria-label="Fechar"
          className="absolute top-3.5 right-3.5 z-10 w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-xl">close</span>
        </button>

        <div className="bg-gradient-to-br from-[#003400] via-emerald-800 to-emerald-600 px-6 pt-7 pb-6 text-center text-white">
          <div className="mx-auto mb-3 w-16 h-16 rounded-2xl bg-white p-1.5 shadow-lg shadow-black/25 flex items-center justify-center">
            <img
              src="/icon-192.png"
              alt="Hotel no Zap"
              className="w-full h-full object-contain rounded-xl"
            />
          </div>
          <span className="inline-block text-[11px] font-bold uppercase tracking-widest text-emerald-200 mb-1">
            Aplicativo Oficial
          </span>
          <h2 id="download-app-modal-title" className="text-xl font-black tracking-tight">
            Hotel no Zap no seu celular
          </h2>
        </div>

        <div className="px-6 py-6 text-center space-y-5">
          <p className="text-slate-700 text-sm sm:text-base font-medium leading-relaxed">
            Clique aqui para baixar o app Hotel no Zap para reservar mais rápido e receber ofertas exclusivas!!!
          </p>

          <a
            href={PLAY_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setIsOpen(false)}
            className="group flex flex-col items-center gap-3 w-full rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white px-5 py-4 shadow-lg shadow-emerald-600/25 transition-all cursor-pointer"
          >
            <img
              src="/google-play-badge.png"
              alt="Disponível no Google Play"
              className="h-12 w-auto object-contain group-hover:scale-105 transition-transform"
            />
            <span className="inline-flex items-center gap-1.5 text-sm font-extrabold tracking-wide uppercase">
              Baixar na Play Store
              <span className="material-symbols-outlined text-lg">arrow_forward</span>
            </span>
          </a>

          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="text-xs font-semibold text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
          >
            Continuar no navegador
          </button>
        </div>
      </div>
    </div>
  );
};
