import { CORES, type Cor } from '../data/types'

export function SeletorCor({ valor, onChange }: { valor: Cor; onChange: (c: Cor) => void }) {
  return (
    <div className="swatches" role="radiogroup" aria-label="Cor do caderno">
      {(Object.keys(CORES) as Cor[]).map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          className="swatch"
          aria-checked={valor === c}
          aria-label={CORES[c].nome}
          title={CORES[c].nome}
          onClick={() => onChange(c)}
        >
          <span className="dot" style={{ background: CORES[c].hex }} />
        </button>
      ))}
    </div>
  )
}
