import { MODOS, type Modo } from './modos'
import { supabaseRepo } from './supabaseRepo'
import type { Repo } from './types'

/** Em dev, ?data=worst (etc.) troca o Supabase por dados de teste. Em produção, nunca. */
function lerModo(): Modo | null {
  if (!import.meta.env.DEV) return null
  const v = new URLSearchParams(window.location.search).get('data')
  return MODOS.some((m) => m.id === v) ? (v as Modo) : null
}

export const modoTeste = lerModo()

let escolhido: Repo = supabaseRepo
if (import.meta.env.DEV && modoTeste) {
  // import dinâmico: as fixtures nem entram no build de produção
  const [{ criarFixtureRepo }, { SEMENTES }] = await Promise.all([import('./fixtureRepo'), import('./fixtures')])
  escolhido = criarFixtureRepo(SEMENTES[modoTeste])
}
export const repo: Repo = escolhido
