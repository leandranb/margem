// Chaves públicas do projeto Supabase. A "publishable" pode ficar no código:
// quem protege os dados é o RLS (supabase/schema.sql). Nunca coloque a secret/service_role aqui.
export const SUPABASE_URL = 'https://nsmiuthtwosynynavwib.supabase.co'
export const SUPABASE_KEY = 'sb_publishable_LbUETwtTkTLPqc1O6Wg56A_FBtdrhKy'

// Limites — os mesmos dos "check" do banco.
export const LIMITE = {
  nomeCaderno: 60,
  nota: 2000,
  intencao: 140,
  cartao: 2000,
  recordar: 4000,
  secao: 80,
  resumo: 600,
} as const
