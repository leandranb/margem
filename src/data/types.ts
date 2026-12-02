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
  totalNotas: number
  atualizadoEm: string
}

export interface Nota {
  id: string
  cadernoId: string
  texto: string
  criadaEm: string
  atualizadaEm: string
}

export interface PaginaNotas {
  notas: Nota[]
  total: number
}

/** Tudo que as telas precisam do armazenamento. Duas implementações: Supabase e fixtures (só em dev). */
export interface Repo {
  listarCadernos(): Promise<Caderno[]>
  buscarCaderno(id: string): Promise<Caderno | null>
  criarCaderno(nome: string, cor: Cor): Promise<Caderno>
  editarCaderno(id: string, dados: { nome?: string; cor?: Cor }): Promise<void>
  apagarCaderno(id: string): Promise<void>
  listarNotas(cadernoId: string, offset: number, limite: number): Promise<PaginaNotas>
  criarNota(cadernoId: string, texto: string): Promise<Nota>
  editarNota(id: string, texto: string): Promise<void>
  apagarNota(id: string): Promise<void>
}
