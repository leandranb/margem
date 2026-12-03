import { LIMITE } from '../config'

/** Texto que a pessoa copia e leva pro Claude junto com o cronograma. */
export const PEDIDO_TRILHA = `Organize o cronograma abaixo numa trilha de estudos, agrupada por disciplina.

Responda só com um bloco de código JSON, neste formato:
{"resumo":"Do que se trata o curso, em 2 ou 3 frases.",
 "modulos":[
  {"nome":"Pesquisa com Usuários","resumo":"Do que trata a disciplina, em 1 ou 2 frases.","etapas":[
    "Aula · Entrevistas em profundidade (parte 1)",
    "Aula · Entrevistas em profundidade (parte 2)",
    "Leitura · Portigal, cap. 2",
    "Exercício · Roteiro de entrevista"
  ]}
]}

Regras:
- "resumo" geral: do que se trata o curso ou cronograma, em 2 ou 3 frases simples, até 500 caracteres.
- Cada módulo é uma disciplina (matéria) do curso. O nome é o nome da matéria, até 60 caracteres. Nunca "Aula 1", nunca o nome de professor.
- As aulas, leituras e exercícios ficam DENTRO da disciplina a que pertencem, na ordem do curso.
- Título da etapa: tipo + assunto ("Aula ·", "Leitura ·", "Exercício ·", "Revisão ·"). Até 100 caracteres.
- Não ponha nome de professor nem o nome da disciplina no título da etapa; não comece com "Aula 01 -".
- Aula dividida em vídeos: "(parte 2)" no fim. Duração e datas, se houver, no fim entre parênteses: (40 min), (12/fev).
- Disciplina sem detalhes: "etapas": [].

Cronograma:
[cole aqui, anexe o PDF ou mande uma foto]`

export interface ModuloLido {
  nome: string
  resumo: string | null
  etapas: string[]
}

export type Leitura =
  | { ok: true; resumo: string | null; modulos: ModuloLido[]; avisos: string[] }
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
  const raiz = dados as { modulos?: unknown; disciplinas?: unknown }
  const lista = Array.isArray(dados) ? dados : (raiz?.modulos ?? raiz?.disciplinas)
  if (!Array.isArray(lista) || lista.length === 0) {
    return { ok: false, erro: 'Não encontrei nenhum módulo na resposta.', dica: 'Peça de novo ao Claude usando o pedido do passo 1.' }
  }

  const avisos: string[] = []
  let encurtados = 0
  let repetidas = 0
  const modulos: ModuloLido[] = []
  for (const m of lista.slice(0, MAX_MODULOS)) {
    const mm = m as { nome?: unknown; disciplina?: unknown; titulo?: unknown; resumo?: unknown; etapas?: unknown; aulas?: unknown }
    const nomeBruto = [mm?.nome, mm?.disciplina, mm?.titulo].find((x): x is string => typeof x === 'string') ?? ''
    if (!nomeBruto.trim()) continue
    if (nomeBruto.trim().length > LIMITE.nomeCaderno) encurtados++
    const vistas = new Set<string>()
    const etapas: string[] = []
    const brutas = Array.isArray(mm?.etapas) ? mm.etapas : Array.isArray(mm?.aulas) ? mm.aulas : []
    for (const item of brutas) {
      // aceita "texto" ou {titulo, tipo, data}
      const o = item as { titulo?: unknown; nome?: unknown; tipo?: unknown; data?: unknown }
      const base = typeof item === 'string' ? item : typeof o?.titulo === 'string' ? o.titulo : typeof o?.nome === 'string' ? o.nome : ''
      const e = typeof item === 'string' ? item : `${typeof o?.tipo === 'string' && !base.includes('·') ? `${o.tipo} · ` : ''}${base}${typeof o?.data === 'string' ? ` (${o.data})` : ''}`
      if (!base.trim()) continue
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
    modulos.push({ nome: encurtar(nomeBruto, LIMITE.nomeCaderno), resumo: typeof mm.resumo === 'string' && mm.resumo.trim() ? encurtar(mm.resumo, LIMITE.resumo) : null, etapas })
  }
  if (!modulos.length) return { ok: false, erro: 'Os módulos vieram sem nome.', dica: 'Peça de novo ao Claude usando o pedido do passo 1.' }
  if (lista.length > MAX_MODULOS) avisos.push(`Só os primeiros ${MAX_MODULOS} módulos foram lidos.`)
  if (encurtados) avisos.push(`${encurtados} ${encurtados === 1 ? 'nome longo foi encurtado' : 'nomes longos foram encurtados'}.`)
  if (repetidas) avisos.push(`${repetidas} ${repetidas === 1 ? 'etapa repetida foi ignorada' : 'etapas repetidas foram ignoradas'}.`)
  if (modulos.length === 1 && modulos[0].etapas.length > 30) {
    avisos.push('Veio tudo num módulo só. Se o curso tem disciplinas, peça de novo ao Claude com o pedido atualizado pra agrupar por matéria.')
  }
  if (cerca && (t.indexOf('```') > 0 || t.lastIndexOf('```') + 3 < t.length)) avisos.push('Ignorei o texto fora do bloco de código.')
  const resumoGeral = (raiz as { resumo?: unknown })?.resumo
  return { ok: true, resumo: typeof resumoGeral === 'string' && resumoGeral.trim() ? encurtar(resumoGeral, LIMITE.resumo) : null, modulos, avisos }
}
