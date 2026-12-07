-- ================================================================
-- Migration: Garantir tabela e permissões para cliques_whatsapp_google
-- Data: 2026-12-07
-- Modo: 100% Idempotente e Seguro
-- ================================================================

CREATE TABLE IF NOT EXISTS public.cliques_whatsapp_google (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    hotel_id TEXT,
    hotel_name TEXT NOT NULL,
    hotel_city TEXT,
    hotel_uf TEXT,
    hotel_phone TEXT,
    origem TEXT DEFAULT 'pagina_hotel_google',
    referrer TEXT,
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices para performance do Radar de Cliques
CREATE INDEX IF NOT EXISTS idx_cliques_whatsapp_google_created_at
    ON public.cliques_whatsapp_google (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_cliques_whatsapp_google_hotel_name
    ON public.cliques_whatsapp_google (hotel_name);

-- Permissões de tabela para roles públicas e autenticadas do Supabase
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.cliques_whatsapp_google TO anon, authenticated;
GRANT ALL ON TABLE public.cliques_whatsapp_google TO service_role;

-- Habilitar RLS com políticas idempotentes
ALTER TABLE public.cliques_whatsapp_google ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir insercao publica de cliques whatsapp" ON public.cliques_whatsapp_google;
CREATE POLICY "Permitir insercao publica de cliques whatsapp"
    ON public.cliques_whatsapp_google
    FOR INSERT
    TO anon, authenticated
    WITH CHECK (true);

DROP POLICY IF EXISTS "Permitir leitura de cliques whatsapp no radar" ON public.cliques_whatsapp_google;
CREATE POLICY "Permitir leitura de cliques whatsapp no radar"
    ON public.cliques_whatsapp_google
    FOR SELECT
    TO anon, authenticated
    USING (true);

DROP POLICY IF EXISTS "Service role acesso total cliques_whatsapp_google" ON public.cliques_whatsapp_google;
CREATE POLICY "Service role acesso total cliques_whatsapp_google"
    ON public.cliques_whatsapp_google
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);
