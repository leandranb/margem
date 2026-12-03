import { estadoInicial } from '../lib/fsrs'
import { supabase } from '../lib/supabase'
import type { Caderno, Cartao, CartaoNaFila, Cor, Etapa, Nota, Repo, Sessao, TipoCartao } from './types'

const CAMPOS_ETAPA = 'id, caderno_id, titulo, secao, ordem, feita'

interface LinhaCaderno {
  id: string
  nome: string
  cor: Cor
  resumo: string | null
  updated_at: string
  notas?: { count: number }[]
}
interface LinhaNota {
  id: string
  caderno_id: string
  sessao_id: string | null
  texto: string
  created_at: string
  updated_at: string
}
interface LinhaCartao {
  id: string
  caderno_id: string
  nota_id: string | null
  tipo: TipoCartao
  frente: string
  verso: string
  created_at: string
  due: string
  stability: number
  difficulty: number
  elapsed_days: number
  scheduled_days: number
  learning_steps: number
  reps: number
  lapses: number
  state: number
  last_review: string | null
  cadernos?: { nome: string; cor: Cor } | null
}
interface LinhaEtapa {
  id: string
  caderno_id: string
  titulo: string
  secao: string | null
  ordem: number
  feita: boolean
}
const etapa = (r: LinhaEtapa): Etapa => ({ id: r.id, cadernoId: r.caderno_id, titulo: r.titulo, secao: r.secao, ordem: r.ordem, feita: r.feita })

interface LinhaSessao {
  id: string
  etapa_id: string | null
  caderno_id: string | null
  intencao: string | null
  duracao_planejada: number | null
  iniciada_em: string
  encerrada_em: string | null
  recordar: string | null
}

const caderno = (r: LinhaCaderno): Caderno => ({
  id: r.id,
  nome: r.nome,
  cor: r.cor,
  resumo: r.resumo,
  atualizadoEm: r.updated_at,
  totalNotas: r.notas?.[0]?.count ?? 0,
})
const nota = (r: LinhaNota): Nota => ({
  id: r.id,
  cadernoId: r.caderno_id,
  sessaoId: r.sessao_id,
  texto: r.texto,
  criadaEm: r.created_at,
  atualizadaEm: r.updated_at,
})
const cartao = (r: LinhaCartao): Cartao => ({
  id: r.id,
  cadernoId: r.caderno_id,
  notaId: r.nota_id,
  tipo: r.tipo,
  frente: r.frente,
  verso: r.verso,
  criadoEm: r.created_at,
  due: r.due,
  stability: r.stability,
  difficulty: r.difficulty,
  elapsed_days: r.elapsed_days,
  scheduled_days: r.scheduled_days,
  learning_steps: r.learning_steps,
  reps: r.reps,
  lapses: r.lapses,
  state: r.state,
  last_review: r.last_review,
})
const sessao = (r: LinhaSessao): Sessao => ({
  id: r.id,
  etapaId: r.etapa_id,
  cadernoId: r.caderno_id,
  intencao: r.intencao,
  duracaoPlanejada: r.duracao_planejada,
  iniciadaEm: r.iniciada_em,
  encerradaEm: r.encerrada_em,
  recordar: r.recordar,
})

function ok<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data
}

const CAMPOS_CADERNO = 'id, nome, cor, resumo, updated_at, notas(count)'
const CAMPOS_NOTA = 'id, caderno_id, sessao_id, texto, created_at, updated_at'
const CAMPOS_CARTAO =
  'id, caderno_id, nota_id, tipo, frente, verso, created_at, due, stability, difficulty, elapsed_days, scheduled_days, learning_steps, reps, lapses, state, last_review'
const CAMPOS_SESSAO = 'id, etapa_id, caderno_id, intencao, duracao_planejada, iniciada_em, encerrada_em, recordar'
/** Sessões abertas há mais que isso são consideradas esquecidas. */
const SESSAO_MAX_HORAS = 12

export const supabaseRepo: Repo = {
  // ── cadernos ──
  async listarCadernos() {
    const rows = ok(await supabase.from('cadernos').select(CAMPOS_CADERNO).order('updated_at', { ascending: false }))
    return (rows as LinhaCaderno[]).map(caderno)
  },
  async buscarCaderno(id) {
    const row = ok(await supabase.from('cadernos').select(CAMPOS_CADERNO).eq('id', id).maybeSingle())
    return row ? caderno(row as LinhaCaderno) : null
  },
  async criarCaderno(nome, cor) {
    const row = ok(await supabase.from('cadernos').insert({ nome: nome.trim(), cor }).select(CAMPOS_CADERNO).single())
    return caderno(row as LinhaCaderno)
  },
  async editarCaderno(id, dados) {
    ok(await supabase.from('cadernos').update({ ...dados, ...(dados.nome ? { nome: dados.nome.trim() } : {}), ...(dados.resumo !== undefined ? { resumo: dados.resumo?.trim() || null } : {}) }).eq('id', id))
  },
  async apagarCaderno(id) {
    ok(await supabase.from('cadernos').delete().eq('id', id))
  },

  // ── notas ──
  async listarNotas(cadernoId, offset, limite) {
    const res = await supabase
      .from('notas')
      .select(CAMPOS_NOTA, { count: 'exact' })
      .eq('caderno_id', cadernoId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limite - 1)
    const rows = ok(res) as LinhaNota[]
    return { notas: rows.map(nota), total: res.count ?? rows.length }
  },
  async listarNotasDaSessao(sessaoId) {
    const rows = ok(await supabase.from('notas').select(CAMPOS_NOTA).eq('sessao_id', sessaoId).order('created_at', { ascending: true }))
    return (rows as LinhaNota[]).map(nota)
  },
  async criarNota(cadernoId, texto, sessaoId = null) {
    const row = ok(
      await supabase.from('notas').insert({ caderno_id: cadernoId, sessao_id: sessaoId, texto: texto.trim() }).select(CAMPOS_NOTA).single(),
    )
    return nota(row as LinhaNota)
  },
  async editarNota(id, texto) {
    ok(await supabase.from('notas').update({ texto: texto.trim() }).eq('id', id))
  },
  async apagarNota(id) {
    ok(await supabase.from('notas').delete().eq('id', id))
  },

  // ── cartões ──
  async listarCartoesDoCaderno(cadernoId) {
    const rows = ok(await supabase.from('cartoes').select(CAMPOS_CARTAO).eq('caderno_id', cadernoId).order('created_at', { ascending: false }))
    return (rows as LinhaCartao[]).map(cartao)
  },
  async listarCartoesDasNotas(notaIds) {
    if (!notaIds.length) return []
    const rows = ok(await supabase.from('cartoes').select(CAMPOS_CARTAO).in('nota_id', notaIds))
    return (rows as LinhaCartao[]).map(cartao)
  },
  async criarCartao(novo) {
    const row = ok(
      await supabase
        .from('cartoes')
        .insert({
          caderno_id: novo.cadernoId,
          nota_id: novo.notaId,
          tipo: novo.tipo,
          frente: novo.frente.trim(),
          verso: novo.verso.trim(),
          ...estadoInicial(),
        })
        .select(CAMPOS_CARTAO)
        .single(),
    )
    return cartao(row as LinhaCartao)
  },
  async editarCartao(id, dados) {
    ok(await supabase.from('cartoes').update({ frente: dados.frente.trim(), verso: dados.verso.trim() }).eq('id', id))
  },
  async apagarCartao(id) {
    ok(await supabase.from('cartoes').delete().eq('id', id))
  },
  async contarDevidos() {
    const res = await supabase
      .from('cartoes')
      .select('id', { count: 'exact', head: true })
      .eq('suspenso', false)
      .lte('due', new Date().toISOString())
    if (res.error) throw new Error(res.error.message)
    return res.count ?? 0
  },
  async filaDeRevisao(limite) {
    const rows = ok(
      await supabase
        .from('cartoes')
        .select(`${CAMPOS_CARTAO}, cadernos(nome, cor)`)
        .eq('suspenso', false)
        .lte('due', new Date().toISOString())
        .order('due', { ascending: true })
        .limit(limite),
    )
    return (rows as unknown as LinhaCartao[]).map(
      (r): CartaoNaFila => ({ ...cartao(r), cadernoNome: r.cadernos?.nome ?? '', cadernoCor: r.cadernos?.cor ?? 'grafite' }),
    )
  },
  async registrarRevisao(cartaoId, novoEstado, registro) {
    ok(await supabase.from('cartoes').update(novoEstado).eq('id', cartaoId))
    ok(await supabase.from('revisoes').insert({ cartao_id: cartaoId, ...registro }))
  },

  async devidosPorCaderno() {
    const rows = ok(
      await supabase.from('cartoes').select('caderno_id, cadernos(nome, cor)').eq('suspenso', false).lte('due', new Date().toISOString()).limit(5000),
    ) as unknown as { caderno_id: string; cadernos: { nome: string; cor: Cor } | null }[]
    const mapa = new Map<string, { cadernoId: string; nome: string; cor: Cor; n: number }>()
    for (const r of rows) {
      const g = mapa.get(r.caderno_id) ?? { cadernoId: r.caderno_id, nome: r.cadernos?.nome ?? '', cor: r.cadernos?.cor ?? 'grafite', n: 0 }
      g.n++
      mapa.set(r.caderno_id, g)
    }
    return [...mapa.values()].sort((a, b) => b.n - a.n)
  },
  async semana(desde) {
    const iso = desde.toISOString()
    const [s, k] = await Promise.all([
      supabase.from('sessoes').select('iniciada_em, encerrada_em').gte('iniciada_em', iso),
      supabase.from('cartoes').select('id', { count: 'exact', head: true }).gte('created_at', iso),
    ])
    if (k.error) throw new Error(k.error.message)
    const rows = ok(s) as { iniciada_em: string; encerrada_em: string | null }[]
    return { sessoes: rows.map((r) => ({ iniciadaEm: r.iniciada_em, encerradaEm: r.encerrada_em })), cartoesNovos: k.count ?? 0 }
  },

  // ── trilha ──
  async listarEtapas(cadernoId) {
    const rows = ok(await supabase.from('etapas').select(CAMPOS_ETAPA).eq('caderno_id', cadernoId).order('ordem'))
    return (rows as LinhaEtapa[]).map(etapa)
  },
  async buscarEtapa(id) {
    const row = ok(await supabase.from('etapas').select(CAMPOS_ETAPA).eq('id', id).maybeSingle())
    return row ? etapa(row as LinhaEtapa) : null
  },
  async criarEtapas(cadernoId, itens) {
    if (!itens.length) return
    const ult = ok(await supabase.from('etapas').select('ordem').eq('caderno_id', cadernoId).order('ordem', { ascending: false }).limit(1)) as { ordem: number }[]
    const base = (ult[0]?.ordem ?? -1) + 1
    for (let i = 0; i < itens.length; i += 500) {
      ok(await supabase.from('etapas').insert(itens.slice(i, i + 500).map((e, k) => ({ caderno_id: cadernoId, titulo: e.titulo, secao: e.secao, ordem: base + i + k }))))
    }
  },
  async salvarTrilha(cadernoId, etapas, apagar) {
    if (apagar.length) ok(await supabase.from('etapas').delete().in('id', apagar))
    if (etapas.length) {
      ok(await supabase.from('etapas').upsert(etapas.map((e, i) => ({ id: e.id, caderno_id: cadernoId, titulo: e.titulo.trim(), secao: e.secao?.trim() || null, ordem: i, feita: e.feita }))))
    }
  },
  async marcarEtapa(id, feita) {
    ok(await supabase.from('etapas').update({ feita }).eq('id', id))
  },

  // ── sessões ──
  async criarSessao(d) {
    const row = ok(
      await supabase
        .from('sessoes')
        .insert({ caderno_id: d.cadernoId, etapa_id: d.etapaId ?? null, intencao: d.intencao?.trim() || null, duracao_planejada: d.duracaoPlanejada })
        .select(CAMPOS_SESSAO)
        .single(),
    )
    return sessao(row as LinhaSessao)
  },
  async buscarSessao(id) {
    const row = ok(await supabase.from('sessoes').select(CAMPOS_SESSAO).eq('id', id).maybeSingle())
    return row ? sessao(row as LinhaSessao) : null
  },
  async sessaoAberta() {
    const desde = new Date(Date.now() - SESSAO_MAX_HORAS * 3600000).toISOString()
    const row = ok(
      await supabase
        .from('sessoes')
        .select(CAMPOS_SESSAO)
        .is('encerrada_em', null)
        .gte('iniciada_em', desde)
        .order('iniciada_em', { ascending: false })
        .limit(1)
        .maybeSingle(),
    )
    return row ? sessao(row as LinhaSessao) : null
  },
  async ultimaSessao() {
    const row = ok(
      await supabase.from('sessoes').select(CAMPOS_SESSAO).not('intencao', 'is', null).order('iniciada_em', { ascending: false }).limit(1).maybeSingle(),
    )
    return row ? sessao(row as LinhaSessao) : null
  },
  async salvarRecordar(id, texto) {
    ok(await supabase.from('sessoes').update({ recordar: texto }).eq('id', id))
  },
  async encerrarSessao(id) {
    ok(await supabase.from('sessoes').update({ encerrada_em: new Date().toISOString() }).eq('id', id))
  },
  async descartarSessao(id) {
    ok(await supabase.from('sessoes').delete().eq('id', id))
  },
}
