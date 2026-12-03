// Dados de teste, usados só em desenvolvimento com ?data=demo|worst|empty|one|huge.
// "worst" = pior caso realista: é o teste de regressão de layout. Não apague.
import { estadoInicial } from '../lib/fsrs'
import type { Caderno, Cartao, Cor, Etapa, Nota, Sessao, TipoCartao } from './types'

import type { Modo } from './modos'

const agora = Date.now()
const dias = (n: number) => new Date(agora - n * 86400000).toISOString()
const horas = (n: number) => new Date(agora - n * 3600000).toISOString()

export interface Semente {
  cadernos: Omit<Caderno, 'totalNotas'>[]
  notas: Nota[]
  cartoes: Cartao[]
  sessoes: Sessao[]
  etapas?: Etapa[]
}

const n = (id: string, cadernoId: string, texto: string, criadaEm: string): Nota => ({
  id,
  cadernoId,
  sessaoId: null,
  texto,
  criadaEm,
  atualizadaEm: criadaEm,
})
const c = (id: string, nome: string, cor: Cor, atualizadoEm: string, resumo: string | null = null) => ({ id, nome, cor, resumo, atualizadoEm })
/** Sessão encerrada há `diasAtras` dias, com `min` minutos. */
const sess = (id: string, cadernoId: string, intencao: string, duracaoPlanejada: number | null, diasAtras: number, min: number): Sessao => {
  const ini = agora - diasAtras * 86400000 - min * 60000
  return { id, etapaId: null, cadernoId, intencao, duracaoPlanejada, iniciadaEm: new Date(ini).toISOString(), encerradaEm: new Date(ini + min * 60000).toISOString(), recordar: '' }
}
/** Cartão vencido (due no passado), com histórico simulado. */
const k = (id: string, cadernoId: string, notaId: string | null, tipo: TipoCartao, frente: string, verso: string, reps = 0): Cartao => ({
  ...estadoInicial(new Date(agora - 86400000)),
  reps,
  state: reps ? 2 : 0,
  stability: reps ? 3 * reps : 0,
  difficulty: reps ? 5 : 0,
  last_review: reps ? dias(3) : null,
  id,
  cadernoId,
  notaId,
  tipo,
  frente,
  verso,
  criadoEm: dias(5),
})

const demo: Semente = {
  cadernos: [c('pos', 'Pós UX · PUCRS', 'verde', horas(2), 'Pós-graduação em User Experience Design: fundamentos de UX, pesquisa com usuários, arquitetura da informação e design de interação, com projeto final aplicado.'), c('dussel', 'Filosofia · Dussel', 'lilas', dias(3))],
  notas: [
    n('n1', 'pos', 'Visibilidade do status do sistema: a pessoa sempre sabe o que está acontecendo, com retorno em tempo razoável.', horas(2)),
    n('n2', 'pos', 'Correspondência com o mundo real: usar a linguagem e os conceitos de quem usa, não os do sistema.', horas(3)),
    n('n3', 'pos', 'Controle e liberdade: uma saída de emergência clara — desfazer e refazer.', dias(1)),
    n('n4', 'dussel', 'Ética da Libertação parte da vítima: quem é negado ou excluído pelo sistema vigente.', dias(3)),
  ],
  cartoes: [
    k('k1', 'pos', 'n1', 'pergunta', 'O que a heurística de visibilidade do status pede?', 'Que a pessoa sempre saiba o que está acontecendo, com retorno em tempo razoável.', 2),
    k('k2', 'pos', 'n3', 'lacuna', 'Controle e liberdade: uma […] clara — desfazer e refazer.', 'saída de emergência'),
    k('k3', 'dussel', 'n4', 'pergunta', 'Qual é o ponto de partida da ética da libertação, segundo Dussel?', 'A vítima: quem é negado ou excluído pelo sistema vigente.', 4),
  ],
  sessoes: [
    sess('s1', 'pos', 'Heurísticas de Nielsen — módulo 3', 50, 1, 25),
    sess('s2', 'dussel', 'Ética da Libertação, cap. 1', 50, 0.2, 60),
    sess('s3', 'pos', 'Leituras do módulo 2', 25, 2, 40),
  ],
}

const worst: Semente = {
  cadernos: [
    c('pos', 'Pós-graduação em User Experience Design · PUCRS Online 2026', 'verde', 'agora', 'Curso de 18 meses com 24 disciplinas. '.repeat(14).trim()),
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
  cartoes: [
    k('wk1', 'pos', 'w3', 'pergunta', 'Segundo o texto colado do PDF, como cada problema encontrado numa avaliação heurística deve ser descrito, associado e priorizado pela equipe, e por que isso não deveria depender só da opinião de quem avaliou, considerando também frequência, impacto e persistência de cada problema ao longo de diferentes ciclos de pesquisa?', 'Descrito, associado a uma heurística violada e classificado por severidade (frequência, impacto, persistência).\nFonte: https://www.nngroup.example.com/articles/ten-usability-heuristics-and-how-to-apply-them-in-2026-design-systems', 37),
    k('wk2', 'de', null, 'pergunta', 'Benachrichtigungseinstellungenverwaltung?', 'Gerenciamento das configurações de notificação.', 1),
    k('wk3', 'pos', 'w2', 'lacuna', 'Deslize = intenção […], execução errada.', 'certa'),
    k('wk4', 'vn', 'w5', 'pergunta', '<b>Xin chào</b> &amp; Đặng Thị Ngọc Hân 👩🏽‍💻?', '**Olá**'),
  ],
  sessoes: [
    sess('ws0', 'pos', 'Maratona de véspera', null, 1, 600),
    { id: 'ws1', etapaId: null, cadernoId: 'pos', intencao: 'Assistir https://cursos.example.com/pos-ux/modulo-03/aula-07-heuristicas-de-usabilidade-nielsen-1994-revisitadas e anotar tudo', duracaoPlanejada: 180, iniciadaEm: new Date(agora - 2 * 3600000 - 5 * 60000).toISOString(), encerradaEm: null, recordar: null },
  ],
}

const empty: Semente = { cadernos: [], notas: [], cartoes: [], sessoes: [] }

const one: Semente = {
  cadernos: [c('pos', 'Pós UX', 'verde', horas(1))],
  notas: [n('o1', 'pos', 'Visibilidade do status do sistema.', horas(1))],
  cartoes: [k('ok1', 'pos', 'o1', 'pergunta', 'O que é visibilidade do status?', 'Mostrar o que está acontecendo.')],
  sessoes: [],
}

const huge: Semente = {
  cadernos: Array.from({ length: 1000 }, (_, i) =>
    c(`h${i}`, `Caderno ${i + 1}`, (['verde', 'lilas', 'azul', 'ocre', 'grafite'] as Cor[])[i % 5], dias(i)),
  ),
  notas: Array.from({ length: 1000 }, (_, i) => n(`hn${i}`, 'h0', `Nota ${1000 - i}: conteúdo da nota.`, horas(i))),
  cartoes: Array.from({ length: 1000 }, (_, i) => k(`hk${i}`, 'h0', `hn${i}`, 'pergunta', `Pergunta ${i + 1}?`, `Resposta ${i + 1}.`, i % 5)),
  sessoes: [],
}

const et = (cadernoId: string, prefixo: string, grupos: [string | null, string[]][], feitas = 0): Etapa[] => {
  const out: Etapa[] = []
  for (const [secao, titulos] of grupos) for (const titulo of titulos) out.push({ id: `${prefixo}${out.length}`, cadernoId, titulo, secao, ordem: out.length, feita: out.length < feitas })
  return out
}
demo.etapas = et('pos', 'e', [
  ['Fundamentos de UX', ['Aula · O que é UX e por que importa', 'Aula · Heurísticas de Nielsen', 'Leitura · Norman, cap. 1']],
  ['Pesquisa com Usuários', ['Aula · Entrevistas em profundidade (parte 1)', 'Aula · Entrevistas em profundidade (parte 2)', 'Exercício · roteiro de entrevista']],
  ['Arquitetura da Informação', ['Aula · Card sorting', 'Leitura · Rosenfeld, cap. 2']],
], 3)
worst.etapas = et('pos', 'we', [
  ['Pós-graduação em User Experience Design — Disciplina Optativa de Métodos Avançados de Pesquisa', ['Aula · Aula 01 - Daniel Goleman parte 2 (40min)', 'Assistir https://cursos.example.com/pos-ux/modulo-03/aula-07-heuristicas-de-usabilidade-nielsen-1994-revisitadas e fazer o exercício da semana 3 antes da live']],
  [null, ['Benachrichtigungseinstellungenverwaltungsleitfaden', 'ok']],
  ['J', ['Aula · Đặng Thị Ngọc Hân 👩🏽‍💻']],
], 1)
huge.etapas = et('h0', 'he', Array.from({ length: 30 }, (_, d) => [`Disciplina ${d + 1}`, Array.from({ length: 10 }, (_, i) => `Aula · tema ${d + 1}.${i + 1}`)] as [string, string[]]), 40)

// notas ligadas a sessões, pra testar o fechamento
for (const x of demo.notas) if (x.cadernoId === 'pos') x.sessaoId = 's1'
demo.sessoes[0].recordar = null
for (const x of worst.notas) if (x.cadernoId === 'pos') x.sessaoId = 'ws1'

// "agora" vira data real (o worst testa o "agora há pouco")
worst.cadernos[0].atualizadoEm = new Date(agora - 20000).toISOString()

export const SEMENTES: Record<Modo, Semente> = { demo, worst, empty, one, huge }
