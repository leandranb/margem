// Dados de teste, usados só em desenvolvimento com ?data=demo|worst|empty|one|huge.
// "worst" = pior caso realista: é o teste de regressão de layout. Não apague.
import type { Caderno, Cor, Nota } from './types'

import type { Modo } from './modos'

const agora = Date.now()
const dias = (n: number) => new Date(agora - n * 86400000).toISOString()
const horas = (n: number) => new Date(agora - n * 3600000).toISOString()

export interface Semente {
  cadernos: Omit<Caderno, 'totalNotas'>[]
  notas: Nota[]
}

const n = (id: string, cadernoId: string, texto: string, criadaEm: string): Nota => ({
  id,
  cadernoId,
  texto,
  criadaEm,
  atualizadaEm: criadaEm,
})
const c = (id: string, nome: string, cor: Cor, atualizadoEm: string) => ({ id, nome, cor, atualizadoEm })

const demo: Semente = {
  cadernos: [c('pos', 'Pós UX · PUCRS', 'verde', horas(2)), c('dussel', 'Filosofia · Dussel', 'lilas', dias(3))],
  notas: [
    n('n1', 'pos', 'Visibilidade do status do sistema: a pessoa sempre sabe o que está acontecendo, com retorno em tempo razoável.', horas(2)),
    n('n2', 'pos', 'Correspondência com o mundo real: usar a linguagem e os conceitos de quem usa, não os do sistema.', horas(3)),
    n('n3', 'pos', 'Controle e liberdade: uma saída de emergência clara — desfazer e refazer.', dias(1)),
    n('n4', 'dussel', 'Ética da Libertação parte da vítima: quem é negado ou excluído pelo sistema vigente.', dias(3)),
  ],
}

const worst: Semente = {
  cadernos: [
    c('pos', 'Pós-graduação em User Experience Design · PUCRS Online 2026', 'verde', 'agora'),
    c('de', 'Benachrichtigungseinstellungenverwaltung', 'azul', dias(400)),
    c('vn', 'Đặng Thị Ngọc Hân — Tiếng Việt 👩🏽‍💻', 'ocre', dias(9)),
    c('vazio', 'J', 'grafite', dias(1)),
  ],
  notas: [
    n('w1', 'pos', 'https://www.nngroup.example.com/articles/ten-usability-heuristics-and-how-to-apply-them-in-2026-design-systems', new Date(agora - 20000).toISOString()),
    n('w2', 'pos', 'Erro x deslize x engano (Norman):\nDeslize = intenção certa, execução errada.\nEngano = intenção errada.\n<b>Importante</b> pra prova &amp; pro TCC — **não vira negrito**.', horas(5)),
    n('w3', 'pos', 'Trecho colado do PDF: as heurísticas são regras gerais e não diretrizes de usabilidade específicas; elas servem para identificar problemas durante uma avaliação, e cada problema encontrado deve ser descrito, associado a uma heurística violada e classificado por severidade considerando frequência, impacto e persistência, de modo que a equipe consiga priorizar o que corrigir primeiro sem depender só da opinião de quem avaliou. '.repeat(4).trim().slice(0, 2000), dias(2)),
    n('w4', 'pos', 'ok', dias(40)),
    n('w5', 'vn', 'Xin chào — Đặng Thị Ngọc Hân · Ólafur Darri Ólafsson · نور الهدى عبد الرحمن · 王秀英', dias(9)),
  ],
}

const empty: Semente = { cadernos: [], notas: [] }

const one: Semente = {
  cadernos: [c('pos', 'Pós UX', 'verde', horas(1))],
  notas: [n('o1', 'pos', 'Visibilidade do status do sistema.', horas(1))],
}

const huge: Semente = {
  cadernos: Array.from({ length: 1000 }, (_, i) =>
    c(`h${i}`, `Caderno ${i + 1}`, (['verde', 'lilas', 'azul', 'ocre', 'grafite'] as Cor[])[i % 5], dias(i)),
  ),
  notas: Array.from({ length: 1000 }, (_, i) => n(`hn${i}`, 'h0', `Nota ${1000 - i}: conteúdo da nota.`, horas(i))),
}

// "agora" vira data real (o worst testa o "agora há pouco")
worst.cadernos[0].atualizadoEm = new Date(agora - 20000).toISOString()

export const SEMENTES: Record<Modo, Semente> = { demo, worst, empty, one, huge }
