import { useEffect, useState } from 'react'
import type { Sessao } from '../data/types'
import { apagar, gravar, ler } from './local'

interface Pausa {
  pausadaEm: number | null
  totalPausadoMs: number
}

/**
 * Relógio da sessão. O começo vem do banco (sobrevive a recarregar a página e trocar de aparelho);
 * as pausas ficam neste navegador.
 */
export function useRelogio(sessao: Sessao | null) {
  const chave = sessao ? `pausa:${sessao.id}` : ''
  const [pausa, setPausa] = useState<Pausa>(() => (chave ? ler<Pausa>(chave, { pausadaEm: null, totalPausadoMs: 0 }) : { pausadaEm: null, totalPausadoMs: 0 }))
  const [agora, setAgora] = useState(Date.now())

  useEffect(() => {
    if (chave) setPausa(ler<Pausa>(chave, { pausadaEm: null, totalPausadoMs: 0 }))
  }, [chave])

  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 1000)
    const voltar = () => setAgora(Date.now())
    document.addEventListener('visibilitychange', voltar)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', voltar)
    }
  }, [])

  if (!sessao) return null
  const fim = sessao.encerradaEm ? new Date(sessao.encerradaEm).getTime() : null
  const ref = fim ?? pausa.pausadaEm ?? agora
  const decorridoMs = Math.max(0, ref - new Date(sessao.iniciadaEm).getTime() - pausa.totalPausadoMs)
  const planejadoMs = sessao.duracaoPlanejada ? sessao.duracaoPlanejada * 60000 : null
  const restanteMs = planejadoMs !== null ? planejadoMs - decorridoMs : null

  const salvar = (p: Pausa) => {
    setPausa(p)
    gravar(chave, p)
  }
  return {
    decorridoMs,
    planejadoMs,
    restanteMs,
    pausado: pausa.pausadaEm !== null,
    passouDoTempo: restanteMs !== null && restanteMs < 0,
    progresso: planejadoMs ? Math.min(1, decorridoMs / planejadoMs) : null,
    alternarPausa: () =>
      pausa.pausadaEm === null
        ? salvar({ ...pausa, pausadaEm: Date.now() })
        : salvar({ pausadaEm: null, totalPausadoMs: pausa.totalPausadoMs + (Date.now() - pausa.pausadaEm) }),
    limpar: () => apagar(chave),
  }
}

/** 31:18 · 1:05:09 · +03:12 */
export function relogio(ms: number, sinal = false) {
  const neg = ms < 0
  const s = Math.floor(Math.abs(ms) / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, '0')
  const corpo = h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${String(m).padStart(2, '0')}:${ss}`
  return (sinal && neg ? '+' : '') + corpo
}
