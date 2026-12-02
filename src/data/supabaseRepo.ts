import { supabase } from '../lib/supabase'
import type { Caderno, Cor, Nota, Repo } from './types'

interface LinhaCaderno {
  id: string
  nome: string
  cor: Cor
  updated_at: string
  notas?: { count: number }[]
}
interface LinhaNota {
  id: string
  caderno_id: string
  texto: string
  created_at: string
  updated_at: string
}

const caderno = (r: LinhaCaderno): Caderno => ({
  id: r.id,
  nome: r.nome,
  cor: r.cor,
  atualizadoEm: r.updated_at,
  totalNotas: r.notas?.[0]?.count ?? 0,
})
const nota = (r: LinhaNota): Nota => ({
  id: r.id,
  cadernoId: r.caderno_id,
  texto: r.texto,
  criadaEm: r.created_at,
  atualizadaEm: r.updated_at,
})

function ok<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data
}

const CAMPOS_CADERNO = 'id, nome, cor, updated_at, notas(count)'

export const supabaseRepo: Repo = {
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
    ok(await supabase.from('cadernos').update({ ...dados, ...(dados.nome ? { nome: dados.nome.trim() } : {}) }).eq('id', id))
  },
  async apagarCaderno(id) {
    ok(await supabase.from('cadernos').delete().eq('id', id))
  },
  async listarNotas(cadernoId, offset, limite) {
    const res = await supabase
      .from('notas')
      .select('id, caderno_id, texto, created_at, updated_at', { count: 'exact' })
      .eq('caderno_id', cadernoId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limite - 1)
    const rows = ok(res) as LinhaNota[]
    return { notas: rows.map(nota), total: res.count ?? rows.length }
  },
  async criarNota(cadernoId, texto) {
    const row = ok(
      await supabase
        .from('notas')
        .insert({ caderno_id: cadernoId, texto: texto.trim() })
        .select('id, caderno_id, texto, created_at, updated_at')
        .single(),
    )
    return nota(row as LinhaNota)
  },
  async editarNota(id, texto) {
    ok(await supabase.from('notas').update({ texto: texto.trim() }).eq('id', id))
  },
  async apagarNota(id) {
    ok(await supabase.from('notas').delete().eq('id', id))
  },
}
