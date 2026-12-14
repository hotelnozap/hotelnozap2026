/**
 * src/services/paymentGatewayService.ts
 * Gerenciador centralizado do Gateway de Checkout Padrão (Mercado Pago).
 */

import { hotelConfigService, HotelConfigData } from './supabaseService';
import { systemLogsService } from './systemLogsService';
import { supabase } from '../lib/supabase';

export type GatewayPadrao = 'mercadopago';

export interface GatewayOption {
  id: GatewayPadrao;
  nome: string;
  descricao: string;
  taxaPix: string;
  badge: string;
  icon: string;
  cor: string;
}

export const GATEWAY_OPTIONS: GatewayOption[] = [
  {
    id: 'mercadopago',
    nome: 'Mercado Pago',
    descricao: 'Gateway oficial com Pix, Cartão de Crédito e Saldo na Conta Mercado Pago.',
    taxaPix: '0,99% a 1,99% por Pix',
    badge: 'Oficial',
    icon: 'payments',
    cor: 'sky'
  }
];

export const paymentGatewayService = {
  getDefaultGateway(_hotelId?: string): GatewayPadrao {
    return 'mercadopago';
  },

  async setDefaultGateway(
    gateway: GatewayPadrao, 
    hotelId?: string, 
    hotelNome?: string
  ): Promise<boolean> {
    try {
      const storageKey = hotelId 
        ? `hotelnozap_gateway_padrao_${hotelId}` 
        : 'hotelnozap_gateway_padrao_master';

      localStorage.setItem(storageKey, gateway);

      // Sincroniza configuração de hotel se houver
      if (hotelId) {
        try {
          const existingConfig = await hotelConfigService.getConfig(hotelId);
          await hotelConfigService.saveConfig({
            ...(existingConfig || {}),
            checkoutPadrao: gateway
          } as HotelConfigData, hotelId);
        } catch (e) {
          console.warn('Aviso ao salvar checkout padrão no Supabase hotel:', e);
        }
      }

      // Sincroniza em parametros_sistema se for escopo master ou global
      try {
        await supabase
          .from('parametros_sistema')
          .update({
            gateway_padrao: gateway,
            gateway_provider: gateway,
            updated_at: new Date().toISOString()
          })
          .eq('id', 1);
      } catch (e) {
        console.warn('Aviso ao atualizar parametros_sistema no Supabase:', e);
      }

      // Atualiza também o cache local dos parâmetros do sistema
      try {
        const rawParams = localStorage.getItem('hotelnozap_parametros_sistema');
        const parsed = rawParams ? JSON.parse(rawParams) : {};
        parsed.gatewayProvider = gateway;
        parsed.gateway_padrao = gateway;
        localStorage.setItem('hotelnozap_parametros_sistema', JSON.stringify(parsed));
      } catch {}

      // Registra evento de auditoria no log do sistema
      const gatewayNome = 'Mercado Pago';
      await systemLogsService.addLog({
        level: 'success',
        module: 'financeiro',
        action: `Checkout Padrão Definido: ${gatewayNome}`,
        details: `O gateway principal de pagamentos foi alterado para ${gatewayNome}.`,
        hotelId,
        hotelName: hotelNome,
        metadata: {
          gatewayPadrao: gateway,
          escopo: hotelId ? 'hotel_individual' : 'master_saas'
        }
      });

      return true;
    } catch (err) {
      console.error('Erro ao definir gateway padrão:', err);
      return false;
    }
  }
};
