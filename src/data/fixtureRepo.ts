import { estadoInicial } from '../lib/fsrs'
import type { Semente } from './fixtures'
import type { Caderno, Cartao, Etapa, Nota, Repo, Sessao } from './types'

/** Repo em memória para testar telas com dados extremos. Mudanças somem ao recarregar. */
export function criarFixtureRepo(semente: Semente): Repo {
  const cadernos = semente.cadernos.map((c) => ({ ...c }))
  const notas: Nota[] = semente.notas.map((n) => ({ ...n }))
  const cartoes: Cartao[] = semente.cartoes.map((k) => ({ ...k }))
  const sessoes: Sessao[] = semente.sessoes.map((s) => ({ ...s }))
  const etapas: Etapa[] = (semente.etapas ?? []).map((e) => ({ ...e }))
  const espera = () => new Promise((r) => setTimeout(r, 120))
  const uid = () => Math.random().toString(36).slice(2)
  const agoraIso = () => new Date().toISOString()
  const comTotal = (c: (typeof cadernos)[number]): Caderno => ({
    ...c,
    totalNotas: notas.filter((n) => n.cadernoId === c.id).length,
  })
  const tocar = (id: string) => {
    const c = cadernos.find((x) => x.id === id)
    if (c) c.atualizadoEm = agoraIso()
  }
  const devidos = () => cartoes.filter((k) => k.due <= agoraIso()).sort((a, b) => a.due.localeCompare(b.due))

  return {
    async listarCadernos() {
      await espera()
      return [...cadernos].sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm)).map(comTotal)
    },
    async buscarCaderno(id) {
      await espera()
      const c = cadernos.find((x) => x.id === id)
      return c ? comTotal(c) : null
    },
    async criarCaderno(nome, cor) {
      await espera()
      const c = { id: uid(), nome: nome.trim(), cor, resumo: null as string | null, atualizadoEm: agoraIso() }
      cadernos.push(c)
      return comTotal(c)
    },
    async editarCaderno(id, dados) {
      await espera()
      const c = cadernos.find((x) => x.id === id)
      if (c) Object.assign(c, dados, dados.nome ? { nome: dados.nome.trim() } : {}, { atualizadoEm: agoraIso() })
    },
    async apagarCaderno(id) {
      await espera()
      cadernos.splice(cadernos.findIndex((x) => x.id === id), 1)
      for (let i = notas.length - 1; i >= 0; i--) if (notas[i].cadernoId === id) notas.splice(i, 1)
      for (let i = cartoes.length - 1; i >= 0; i--) if (cartoes[i].cadernoId === id) cartoes.splice(i, 1)
    },

    async listarNotas(cadernoId, offset, limite) {
      await espera()
      const todas = notas.filter((n) => n.cadernoId === cadernoId).sort((a, b) => b.criadaEm.localeCompare(a.criadaEm))
      return { notas: todas.slice(offset, offset + limite), total: todas.length }
    },
    async listarNotasDaSessao(sessaoId) {
      await espera()
      return notas.filter((n) => n.sessaoId === sessaoId).sort((a, b) => a.criadaEm.localeCompare(b.criadaEm))
    },
    async criarNota(cadernoId, texto, sessaoId = null) {
      await espera()
      const agora = agoraIso()
      const n: Nota = { id: uid(), cadernoId, sessaoId, texto: texto.trim(), criadaEm: agora, atualizadaEm: agora }
      notas.push(n)
      tocar(cadernoId)
      return n
    },
    async editarNota(id, texto) {
      await espera()
      const n = notas.find((x) => x.id === id)
      if (n) {
        n.texto = texto.trim()
        n.atualizadaEm = agoraIso()
        tocar(n.cadernoId)
      }
    },
    async apagarNota(id) {
      await espera()
      const i = notas.findIndex((x) => x.id === id)
      if (i >= 0) {
        tocar(notas[i].cadernoId)
        notas.splice(i, 1)
        for (const k of cartoes) if (k.notaId === id) k.notaId = null
      }
    },

    async listarCartoesDoCaderno(cadernoId) {
      await espera()
      return cartoes.filter((k) => k.cadernoId === cadernoId).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
    },
    async listarCartoesDasNotas(notaIds) {
      await espera()
      const set = new Set(notaIds)
      return cartoes.filter((k) => k.notaId && set.has(k.notaId))
    },
    async criarCartao(novo) {
      await espera()
      const k: Cartao = { ...estadoInicial(), ...novo, frente: novo.frente.trim(), verso: novo.verso.trim(), id: uid(), criadoEm: agoraIso() }
      cartoes.push(k)
      return k
    },
    async editarCartao(id, dados) {
      await espera()
      const k = cartoes.find((x) => x.id === id)
      if (k) Object.assign(k, { frente: dados.frente.trim(), verso: dados.verso.trim() })
    },
    async apagarCartao(id) {
      await espera()
      cartoes.splice(cartoes.findIndex((x) => x.id === id), 1)
    },
    async contarDevidos() {
      await espera()
      return devidos().length
    },
    async filaDeRevisao(limite) {
      await espera()
      return devidos()
        .slice(0, limite)
        .map((k) => {
          const c = cadernos.find((x) => x.id === k.cadernoId)
          return { ...k, cadernoNome: c?.nome ?? '', cadernoCor: c?.cor ?? 'grafite' }
        })
    },
    async registrarRevisao(cartaoId, novoEstado) {
      await espera()
      const k = cartoes.find((x) => x.id === cartaoId)
      if (k) Object.assign(k, novoEstado)
    },

    async devidosPorCaderno() {
      await espera()
      const mapa = new Map<string, { cadernoId: string; nome: string; cor: Caderno['cor']; n: number }>()
      for (const k of devidos()) {
        const c = cadernos.find((x) => x.id === k.cadernoId)
        const g = mapa.get(k.cadernoId) ?? { cadernoId: k.cadernoId, nome: c?.nome ?? '', cor: c?.cor ?? 'grafite', n: 0 }
        g.n++
        mapa.set(k.cadernoId, g)
      }
      return [...mapa.values()].sort((a, b) => b.n - a.n)
    },
    async semana(desde) {
      await espera()
      const iso = desde.toISOString()
      return {
        sessoes: sessoes.filter((s) => s.iniciadaEm >= iso).map((s) => ({ iniciadaEm: s.iniciadaEm, encerradaEm: s.encerradaEm })),
        cartoesNovos: cartoes.filter((k) => k.criadoEm >= iso).length,
      }
    },
    async listarEtapas(cadernoId) {
      await espera()
      return etapas.filter((e) => e.cadernoId === cadernoId).sort((a, b) => a.ordem - b.ordem)
    },
    async buscarEtapa(id) {
      await espera()
      return etapas.find((e) => e.id === id) ?? null
    },
    async criarEtapas(cadernoId, itens) {
      await espera()
      const base = Math.max(-1, ...etapas.filter((e) => e.cadernoId === cadernoId).map((e) => e.ordem)) + 1
      itens.forEach((e, i) => etapas.push({ id: uid(), cadernoId, titulo: e.titulo, secao: e.secao, ordem: base + i, feita: false }))
    },
    async salvarTrilha(cadernoId, novas, apagar) {
      await espera()
      for (let i = etapas.length - 1; i >= 0; i--) if (apagar.includes(etapas[i].id) || (etapas[i].cadernoId === cadernoId && novas.some((n) => n.id === etapas[i].id))) etapas.splice(i, 1)
      novas.forEach((e, i) => etapas.push({ ...e, cadernoId, titulo: e.titulo.trim(), secao: e.secao?.trim() || null, ordem: i }))
    },
    async marcarEtapa(id, feita) {
      await espera()
      const e = etapas.find((x) => x.id === id)
      if (e) e.feita = feita
    },
    async criarSessao(d) {
      await espera()
      const s: Sessao = { id: uid(), etapaId: d.etapaId ?? null, cadernoId: d.cadernoId, intencao: d.intencao?.trim() || null, duracaoPlanejada: d.duracaoPlanejada, iniciadaEm: agoraIso(), encerradaEm: null, recordar: null }
      sessoes.push(s)
      return s
    },
    async buscarSessao(id) {
      await espera()
      return sessoes.find((s) => s.id === id) ?? null
    },
    async sessaoAberta() {
      await espera()
      const desde = new Date(Date.now() - 12 * 3600000).toISOString()
      return sessoes.filter((s) => !s.encerradaEm && s.iniciadaEm >= desde).sort((a, b) => b.iniciadaEm.localeCompare(a.iniciadaEm))[0] ?? null
    },
    async ultimaSessao() {
      await espera()
      return sessoes.filter((s) => s.intencao).sort((a, b) => b.iniciadaEm.localeCompare(a.iniciadaEm))[0] ?? null
    },
    async salvarRecordar(id, texto) {
      await espera()
      const s = sessoes.find((x) => x.id === id)
      if (s) s.recordar = texto
    },
    async encerrarSessao(id) {
      await espera()
      const s = sessoes.find((x) => x.id === id)
      if (s) s.encerradaEm = agoraIso()
    },
    async descartarSessao(id) {
      await espera()
      const i = sessoes.findIndex((x) => x.id === id)
      if (i >= 0) sessoes.splice(i, 1)
      for (const n of notas) if (n.sessaoId === id) n.sessaoId = null
    },
  }
}
