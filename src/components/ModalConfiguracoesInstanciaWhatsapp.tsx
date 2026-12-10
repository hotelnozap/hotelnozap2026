import React, { useEffect, useState } from 'react';
import {
  evolutionApiService,
  EvolutionInstanceSettings
} from '../services/evolutionApiService';

interface ModalConfiguracoesInstanciaWhatsappProps {
  isOpen: boolean;
  onClose: () => void;
  instanceName: string;
  displayName?: string;
  initialSettings?: Partial<EvolutionInstanceSettings>;
  onSaved?: (instanceName: string, settings: EvolutionInstanceSettings) => void;
}

interface SettingOption {
  key: keyof Pick<
    EvolutionInstanceSettings,
    'rejectCall' | 'groupsIgnore' | 'alwaysOnline' | 'readMessages' | 'syncFullHistory' | 'readStatus'
  >;
  title: string;
  description: string;
}

const SETTING_OPTIONS: SettingOption[] = [
  {
    key: 'rejectCall',
    title: 'Rejeitar Chamadas',
    description: 'Rejeitar todas as chamadas recebidas'
  },
  {
    key: 'groupsIgnore',
    title: 'Ignorar Grupos',
    description: 'Ignorar todas as mensagens de grupos'
  },
  {
    key: 'alwaysOnline',
    title: 'Sempre Online',
    description: 'Manter o WhatsApp sempre online'
  },
  {
    key: 'readMessages',
    title: 'Ler Mensagens',
    description: 'Marcar todas as mensagens como lidas'
  },
  {
    key: 'syncFullHistory',
    title: 'Sincronizar Histórico Completo',
    description: 'Sincronizar todo o histórico de conversas ao escanear o QR Code'
  },
  {
    key: 'readStatus',
    title: 'Ler Status',
    description: 'Marcar todos os status como lidos'
  }
];

const DEFAULT_SETTINGS: EvolutionInstanceSettings = {
  rejectCall: false,
  groupsIgnore: true,
  alwaysOnline: true,
  readMessages: false,
  syncFullHistory: false,
  readStatus: false,
  msgCall: ''
};

export const ModalConfiguracoesInstanciaWhatsapp: React.FC<ModalConfiguracoesInstanciaWhatsappProps> = ({
  isOpen,
  onClose,
  instanceName,
  displayName,
  initialSettings,
  onSaved
}) => {
  const [settings, setSettings] = useState<EvolutionInstanceSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !instanceName) return;

    let active = true;
    setErrorMsg(null);
    setSettings({
      ...DEFAULT_SETTINGS,
      ...initialSettings
    });
    setLoading(true);

    evolutionApiService
      .getInstanceSettings(instanceName)
      .then((res) => {
        if (!active) return;
        if (res.success && res.settings) {
          setSettings(res.settings);
        } else if (!initialSettings && res.error) {
          setErrorMsg(res.error);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, instanceName]);

  if (!isOpen) return null;

  const handleToggle = (key: SettingOption['key']) => {
    setSettings((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSave = async () => {
    if (!instanceName || saving) return;
    setSaving(true);
    setErrorMsg(null);

    const res = await evolutionApiService.updateInstanceSettings(instanceName, settings);
    setSaving(false);

    if (res.success) {
      onSaved?.(instanceName, settings);
      onClose();
    } else {
      setErrorMsg(res.error || 'Não foi possível salvar as configurações da instância.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Cabeçalho */}
        <div className="px-6 py-4 bg-[#003400] text-white flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-xl text-emerald-300">tune</span>
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black tracking-tight truncate">
                Configurações da Instância
              </h3>
              <p className="text-[11px] text-emerald-200/90 font-medium truncate">
                {displayName ? `${displayName} (${instanceName})` : instanceName}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-white/80 hover:text-white transition cursor-pointer"
            title="Fechar"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        {/* Corpo */}
        <div className="p-5 sm:p-6 space-y-3 max-h-[70vh] overflow-y-auto">
          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
              <span className="w-3.5 h-3.5 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
              <span>Carregando configurações atuais da instância...</span>
            </div>
          )}

          {errorMsg && (
            <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5 flex items-center gap-2">
              <span className="material-symbols-outlined text-base shrink-0">error</span>
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white">
            {SETTING_OPTIONS.map((opt) => {
              const checked = Boolean(settings[opt.key]);
              return (
                <div
                  key={opt.key}
                  onClick={() => handleToggle(opt.key)}
                  className="flex items-center justify-between gap-4 px-4 py-3.5 hover:bg-slate-50/80 transition cursor-pointer select-none"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-800">{opt.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{opt.description}</p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    aria-label={opt.title}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggle(opt.key);
                    }}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                      checked ? 'bg-emerald-600' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                        checked ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Rodapé */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-bold transition cursor-pointer disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || loading}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#003400] hover:bg-[#002500] text-white text-xs font-bold shadow-xs transition cursor-pointer disabled:opacity-50"
          >
            {saving ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Salvando...</span>
              </>
            ) : (
              <>
                <span className="material-symbols-outlined text-base">save</span>
                <span>Salvar Configurações</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ModalConfiguracoesInstanciaWhatsapp;
