import { createEmptyCard, fsrs, generatorParameters, Rating, type Card, type Grade } from 'ts-fsrs'
import type { EstadoFsrs, RegistroRevisao } from '../data/types'

// Retenção desejada de 90%: o padrão recomendado. Fuzz espalha um pouco as datas
// pra cartões criados juntos não voltarem todos no mesmo dia.
const agendador = fsrs(generatorParameters({ request_retention: 0.9, enable_fuzz: true }))

export const NOTAS_REVISAO: { nota: Grade; rotulo: string; tecla: string }[] = [
  { nota: Rating.Again, rotulo: 'Esqueci', tecla: '1' },
  { nota: Rating.Hard, rotulo: 'Difícil', tecla: '2' },
  { nota: Rating.Good, rotulo: 'Lembrei', tecla: '3' },
  { nota: Rating.Easy, rotulo: 'Fácil', tecla: '4' },
]

export function estadoInicial(agora = new Date()): EstadoFsrs {
  return paraBanco(createEmptyCard(agora))
}

function paraCard(e: EstadoFsrs): Card {
  return {
    due: new Date(e.due),
    stability: e.stability,
    difficulty: e.difficulty,
    elapsed_days: e.elapsed_days,
    scheduled_days: e.scheduled_days,
    learning_steps: e.learning_steps,
    reps: e.reps,
    lapses: e.lapses,
    state: e.state,
    last_review: e.last_review ? new Date(e.last_review) : undefined,
  }
}

function paraBanco(c: Card): EstadoFsrs {
  return {
    due: c.due.toISOString(),
    stability: c.stability,
    difficulty: c.difficulty,
    elapsed_days: c.elapsed_days,
    scheduled_days: c.scheduled_days,
    learning_steps: c.learning_steps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state,
    last_review: c.last_review ? c.last_review.toISOString() : null,
  }
}

/** Quanto tempo até a próxima revisão, para cada uma das 4 respostas. */
export function previa(e: EstadoFsrs, agora = new Date()): Record<Grade, string> {
  const p = agendador.repeat(paraCard(e), agora)
  const out = {} as Record<Grade, string>
  for (const { nota } of NOTAS_REVISAO) out[nota] = intervalo(p[nota].card.due.getTime() - agora.getTime())
  return out
}

export function responder(e: EstadoFsrs, nota: Grade, agora = new Date()): { estado: EstadoFsrs; registro: RegistroRevisao } {
  const { card, log } = agendador.next(paraCard(e), agora, nota)
  return {
    estado: paraBanco(card),
    registro: {
      rating: log.rating,
      state: log.state,
      due: log.due.toISOString(),
      stability: log.stability,
      difficulty: log.difficulty,
      elapsed_days: log.elapsed_days,
      last_elapsed_days: log.last_elapsed_days,
      scheduled_days: log.scheduled_days,
      learning_steps: log.learning_steps,
      review: log.review.toISOString(),
    },
  }
}

const NF1 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })

/** "1 min", "10 min", "3 h", "2 dias", "1,5 mês", "1,3 ano" */
export function intervalo(ms: number) {
  const min = Math.max(1, Math.round(ms / 60000))
  if (min < 60) return `${min} min`
  const h = min / 60
  if (h < 24) return `${Math.round(h)} h`
  const d = h / 24
  if (d < 30) return `${Math.round(d)} ${Math.round(d) === 1 ? 'dia' : 'dias'}`
  if (d < 365) {
    const m = d / 30
    return `${NF1.format(m)} ${m < 2 ? 'mês' : 'meses'}`
  }
  const a = d / 365
  return `${NF1.format(a)} ${a < 2 ? 'ano' : 'anos'}`
}
