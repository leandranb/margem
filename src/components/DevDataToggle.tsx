import { modoTeste } from '../data'
import { MODOS } from '../data/modos'

/** Chave Real / Demo / Pior caso / Vazio / Um / 1.000. Só existe em `npm run dev`. */
export function DevDataToggle() {
  if (!import.meta.env.DEV) return null
  const trocar = (id: string | null) => {
    const url = new URL(window.location.href)
    if (id) url.searchParams.set('data', id)
    else url.searchParams.delete('data')
    window.location.href = url.toString()
  }
  const opcoes = [{ id: null as string | null, rotulo: 'Real' }, ...MODOS]
  return (
    <div className="devbar" role="radiogroup" aria-label="Dados de teste (só em dev)">
      {opcoes.map((m) => (
        <button
          key={m.rotulo}
          type="button"
          role="radio"
          aria-checked={modoTeste === m.id}
          onClick={() => trocar(m.id)}
        >
          {m.rotulo}
        </button>
      ))}
    </div>
  )
}
