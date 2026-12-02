const NF = new Intl.NumberFormat('pt-BR')
const RTF = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' })
const DATA = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' })
const DATA_ANO = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' })

export const numero = (n: number) => NF.format(n)

/**
 * Plural simples. Não uso Intl.PluralRules porque em pt-BR ele trata 0 como
 * singular ("0 cartão"); aqui só o 1 é singular.
 */
export const plural = (n: number, um: string, varios: string) => `${NF.format(n)} ${n === 1 ? um : varios}`

/** "40 min", "2h05", "10h" */
export const duracao = (min: number) =>
  min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`

/** "agora há pouco", "há 3 horas", "ontem", "há 5 dias"; depois de 7 dias, data absoluta. */
export function quando(iso: string, agora = new Date()) {
  const d = new Date(iso)
  const seg = Math.round((d.getTime() - agora.getTime()) / 1000)
  const abs = Math.abs(seg)
  if (abs < 60) return 'agora há pouco'
  if (abs < 3600) return RTF.format(Math.round(seg / 60), 'minute')
  if (abs < 86400) return RTF.format(Math.round(seg / 3600), 'hour')
  if (abs < 7 * 86400) return RTF.format(Math.round(seg / 86400), 'day')
  return (d.getFullYear() === agora.getFullYear() ? DATA : DATA_ANO).format(d)
}

/** Encurta pelo meio: "nngroup.com/arti…design-systems" */
export function meio(texto: string, max = 48) {
  if (texto.length <= max) return texto
  const lado = Math.floor((max - 1) / 2)
  return `${texto.slice(0, lado)}…${texto.slice(-lado)}`
}
