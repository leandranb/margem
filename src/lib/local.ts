/** localStorage com try/catch: pode falhar (modo privado, cota cheia) e o app segue sem ele. */
export function ler<T>(chave: string, padrao: T): T {
  try {
    const v = localStorage.getItem(`margem:${chave}`)
    return v ? (JSON.parse(v) as T) : padrao
  } catch {
    return padrao
  }
}

export function gravar(chave: string, valor: unknown) {
  try {
    localStorage.setItem(`margem:${chave}`, JSON.stringify(valor))
  } catch {
    /* sem armazenamento local: tudo bem */
  }
}

export function apagar(chave: string) {
  try {
    localStorage.removeItem(`margem:${chave}`)
  } catch {
    /* idem */
  }
}
