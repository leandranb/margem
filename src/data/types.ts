export type Cor = 'verde' | 'lilas' | 'azul' | 'ocre' | 'grafite'

export const CORES: Record<Cor, { hex: string; nome: string }> = {
  verde: { hex: '#047857', nome: 'Verde' },
  lilas: { hex: '#8b5cf6', nome: 'Lilás' },
  azul: { hex: '#0284c7', nome: 'Azul' },
  ocre: { hex: '#b45309', nome: 'Ocre' },
  grafite: { hex: '#57534e', nome: 'Grafite' },
}

export interface Caderno {
  id: string
  nome: string
  cor: Cor
  /** do que se trata o caderno, em 2–3 frases */
  resumo: string | null
  totalNotas: number
  atualizadoEm: string
}

export interface Nota {
  id: string
  cadernoId: string
  sessaoId: string | null
  texto: string
  criadaEm: string
  atualizadaEm: string
}

export interface PaginaNotas {
  notas: Nota[]
  total: number
}

export type TipoCartao = 'pergunta' | 'lacuna'
/** Marcador da lacuna dentro da frente de um cartão do tipo "lacuna". */
export const LACUNA = '[…]'

/** Estado do FSRS guardado junto do cartão (mesmos nomes do ts-fsrs). */
export interface EstadoFsrs {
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
}

export interface Cartao extends EstadoFsrs {
  id: string
  cadernoId: string
  notaId: string | null
  tipo: TipoCartao
  frente: string
  verso: string
  criadoEm: string
}

export interface CartaoNaFila extends Cartao {
  cadernoNome: string
  cadernoCor: Cor
}

export interface NovoCartao {
  cadernoId: string
  notaId: string | null
  tipo: TipoCartao
  frente: string
  verso: string
}

export interface RegistroRevisao {
  rating: number
  state: number
  due: string
  stability: number
  difficulty: number
  elapsed_days: number
  last_elapsed_days: number
  scheduled_days: number
  learning_steps: number
  review: string
}

export interface Etapa {
  id: string
  cadernoId: string
  titulo: string
  /** disciplina / seção dentro da trilha; null = sem seção */
  secao: string | null
  ordem: number
  feita: boolean
}

export interface NovaEtapa {
  titulo: string
  secao: string | null
}

export interface Sessao {
  id: string
  etapaId: string | null
  cadernoId: string | null
  intencao: string | null
  /** minutos; null = livre */
  duracaoPlanejada: number | null
  iniciadaEm: string
  encerradaEm: string | null
  /** texto do "recordar" do fechamento; null = fechamento não feito */
  recordar: string | null
}

/** Tudo que as telas precisam do armazenamento. Duas implementações: Supabase e fixtures (só em dev). */
export interface Repo {
  listarCadernos(): Promise<Caderno[]>
  buscarCaderno(id: string): Promise<Caderno | null>
  criarCaderno(nome: string, cor: Cor): Promise<Caderno>
  editarCaderno(id: string, dados: { nome?: string; cor?: Cor; resumo?: string | null }): Promise<void>
  apagarCaderno(id: string): Promise<void>

  listarNotas(cadernoId: string, offset: number, limite: number): Promise<PaginaNotas>
  listarNotasDaSessao(sessaoId: string): Promise<Nota[]>
  criarNota(cadernoId: string, texto: string, sessaoId?: string | null): Promise<Nota>
  editarNota(id: string, texto: string): Promise<void>
  apagarNota(id: string): Promise<void>

  listarCartoesDoCaderno(cadernoId: string): Promise<Cartao[]>
  listarCartoesDasNotas(notaIds: string[]): Promise<Cartao[]>
  criarCartao(novo: NovoCartao): Promise<Cartao>
  editarCartao(id: string, dados: { frente: string; verso: string }): Promise<void>
  apagarCartao(id: string): Promise<void>
  contarDevidos(): Promise<number>
  filaDeRevisao(limite: number): Promise<CartaoNaFila[]>
  registrarRevisao(cartaoId: string, novoEstado: EstadoFsrs, registro: RegistroRevisao): Promise<void>

  devidosPorCaderno(): Promise<{ cadernoId: string; nome: string; cor: Cor; n: number }[]>
  semana(desde: Date): Promise<{ sessoes: Pick<Sessao, 'iniciadaEm' | 'encerradaEm'>[]; cartoesNovos: number }>

  listarEtapas(cadernoId: string): Promise<Etapa[]>
  buscarEtapa(id: string): Promise<Etapa | null>
  criarEtapas(cadernoId: string, itens: NovaEtapa[]): Promise<void>
  /** grava a trilha editada: títulos, seções, ordem e feitas; apaga as removidas */
  salvarTrilha(cadernoId: string, etapas: Etapa[], apagar: string[]): Promise<void>
  marcarEtapa(id: string, feita: boolean): Promise<void>

  criarSessao(dados: { cadernoId: string; intencao: string | null; duracaoPlanejada: number | null; etapaId?: string | null }): Promise<Sessao>
  buscarSessao(id: string): Promise<Sessao | null>
  sessaoAberta(): Promise<Sessao | null>
  ultimaSessao(): Promise<Sessao | null>
  encerrarSessao(id: string): Promise<void>
  /** Apaga a sessão. Notas feitas nela continuam no caderno. */
  descartarSessao(id: string): Promise<void>
  salvarRecordar(id: string, texto: string): Promise<void>
}
