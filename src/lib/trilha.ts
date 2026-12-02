import { LIMITE } from '../config'

/** Texto que a pessoa copia e leva pro Claude junto com o cronograma. */
export const PEDIDO_TRILHA = `Transforme o cronograma abaixo numa trilha de estudos.

Responda só com um bloco de código JSON, neste formato:
{"modulos":[{"nome":"Nome curto do módulo","etapas":["Etapa 1","Etapa 2"]}]}

Regras:
- Um módulo por disciplina ou bloco do cronograma, na ordem do curso.
- Nome do módulo com até 60 caracteres.
- Cada etapa do tamanho de uma sessão de 25 a 50 minutos: uma aula, um capítulo, um exercício. Até 140 caracteres.
- Comece cada etapa pelo tipo: "Aula ·", "Leitura ·", "Exercício ·", "Revisão ·".
- Se o cronograma tiver datas, coloque no fim da etapa entre parênteses, ex.: (12/fev).
- Se um módulo não tiver detalhes, mande "etapas": [].

Cronograma:
[cole aqui, anexe o PDF ou mande uma foto]`

export interface ModuloLido {
  nome: string
  etapas: string[]
}

export type Leitura =
  | { ok: true; modulos: ModuloLido[]; avisos: string[] }
  | { ok: false; erro: string; dica: string }

const MAX_MODULOS = 100
const MAX_ETAPAS = 500

function encurtar(t: string, max: number) {
  const s = t.replace(/\s+/g, ' ').trim()
  return s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`
}

/** Normaliza pra comparar nomes: sem acento, minúsculo, espaços simples. */
export function chave(t: string) {
  return t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/** Lê a resposta colada. Aceita texto em volta e cerca de código. */
export function lerResposta(texto: string): Leitura {
  const t = texto.trim()
  if (!t) return { ok: false, erro: 'Nada colado ainda.', dica: 'Cole o bloco de código que o Claude devolveu.' }
  const cerca = t.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const corpo = cerca ? cerca[1] : t
  const ini = corpo.indexOf('{')
  const fim = corpo.lastIndexOf('}')
  if (ini < 0 || fim <= ini) {
    return {
      ok: false,
      erro: 'Isso parece o cronograma, não a resposta.',
      dica: 'Mande esse texto pro Claude junto com o pedido e cole aqui o bloco de código que ele devolver.',
    }
  }
  let dados: unknown
  try {
    dados = JSON.parse(corpo.slice(ini, fim + 1))
  } catch {
    return {
      ok: false,
      erro: 'A resposta veio cortada ou com algum erro de formato.',
      dica: 'Confira se colou o bloco inteiro, até a última chave. Se continuar, peça de novo ao Claude.',
    }
  }
  const lista = (dados as { modulos?: unknown })?.modulos
  if (!Array.isArray(lista) || lista.length === 0) {
    return { ok: false, erro: 'Não encontrei nenhum módulo na resposta.', dica: 'Peça de novo ao Claude usando o pedido do passo 1.' }
  }

  const avisos: string[] = []
  let encurtados = 0
  let repetidas = 0
  const modulos: ModuloLido[] = []
  for (const m of lista.slice(0, MAX_MODULOS)) {
    const nomeBruto = typeof (m as ModuloLido)?.nome === 'string' ? (m as ModuloLido).nome : ''
    if (!nomeBruto.trim()) continue
    if (nomeBruto.trim().length > LIMITE.nomeCaderno) encurtados++
    const vistas = new Set<string>()
    const etapas: string[] = []
    for (const e of Array.isArray((m as ModuloLido).etapas) ? (m as ModuloLido).etapas : []) {
      if (typeof e !== 'string' || !e.trim()) continue
      if (e.trim().length > LIMITE.intencao) encurtados++
      const et = encurtar(e, LIMITE.intencao)
      if (vistas.has(chave(et))) {
        repetidas++
        continue
      }
      vistas.add(chave(et))
      etapas.push(et)
      if (etapas.length >= MAX_ETAPAS) break
    }
    modulos.push({ nome: encurtar(nomeBruto, LIMITE.nomeCaderno), etapas })
  }
  if (!modulos.length) return { ok: false, erro: 'Os módulos vieram sem nome.', dica: 'Peça de novo ao Claude usando o pedido do passo 1.' }
  if (lista.length > MAX_MODULOS) avisos.push(`Só os primeiros ${MAX_MODULOS} módulos foram lidos.`)
  if (encurtados) avisos.push(`${encurtados} ${encurtados === 1 ? 'nome longo foi encurtado' : 'nomes longos foram encurtados'}.`)
  if (repetidas) avisos.push(`${repetidas} ${repetidas === 1 ? 'etapa repetida foi ignorada' : 'etapas repetidas foram ignoradas'}.`)
  if (cerca && (t.indexOf('```') > 0 || t.lastIndexOf('```') + 3 < t.length)) avisos.push('Ignorei o texto fora do bloco de código.')
  return { ok: true, modulos, avisos }
}
