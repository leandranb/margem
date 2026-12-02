import type { Semente } from './fixtures'
import type { Caderno, Repo } from './types'

/** Repo em memória para testar telas com dados extremos. Mudanças somem ao recarregar. */
export function criarFixtureRepo(semente: Semente): Repo {
  const cadernos = semente.cadernos.map((c) => ({ ...c }))
  const notas = semente.notas.map((n) => ({ ...n }))
  const espera = () => new Promise((r) => setTimeout(r, 120))
  const uid = () => Math.random().toString(36).slice(2)
  const comTotal = (c: (typeof cadernos)[number]): Caderno => ({
    ...c,
    totalNotas: notas.filter((n) => n.cadernoId === c.id).length,
  })
  const tocar = (id: string) => {
    const c = cadernos.find((x) => x.id === id)
    if (c) c.atualizadoEm = new Date().toISOString()
  }

  return {
    async listarCadernos() {
      await espera()
      return [...cadernos].sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm)).map(comTotal)
    },
    async buscarCaderno(id) {
      await espera()
      const c = cadernos.find((x) => x.id === id)
      return c ? comTotal(c) : null
    },
    async criarCaderno(nome, cor) {
      await espera()
      const c = { id: uid(), nome: nome.trim(), cor, atualizadoEm: new Date().toISOString() }
      cadernos.push(c)
      return comTotal(c)
    },
    async editarCaderno(id, dados) {
      await espera()
      const c = cadernos.find((x) => x.id === id)
      if (c) Object.assign(c, dados, dados.nome ? { nome: dados.nome.trim() } : {}, { atualizadoEm: new Date().toISOString() })
    },
    async apagarCaderno(id) {
      await espera()
      cadernos.splice(cadernos.findIndex((x) => x.id === id), 1)
      for (let i = notas.length - 1; i >= 0; i--) if (notas[i].cadernoId === id) notas.splice(i, 1)
    },
    async listarNotas(cadernoId, offset, limite) {
      await espera()
      const todas = notas
        .filter((n) => n.cadernoId === cadernoId)
        .sort((a, b) => b.criadaEm.localeCompare(a.criadaEm))
      return { notas: todas.slice(offset, offset + limite), total: todas.length }
    },
    async criarNota(cadernoId, texto) {
      await espera()
      const agora = new Date().toISOString()
      const n = { id: uid(), cadernoId, texto: texto.trim(), criadaEm: agora, atualizadaEm: agora }
      notas.push(n)
      tocar(cadernoId)
      return n
    },
    async editarNota(id, texto) {
      await espera()
      const n = notas.find((x) => x.id === id)
      if (n) {
        n.texto = texto.trim()
        n.atualizadaEm = new Date().toISOString()
        tocar(n.cadernoId)
      }
    },
    async apagarNota(id) {
      await espera()
      const i = notas.findIndex((x) => x.id === id)
      if (i >= 0) {
        tocar(notas[i].cadernoId)
        notas.splice(i, 1)
      }
    },
  }
}
