import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { LIMITE } from '../config'
import { repo } from '../data'
import { CORES, type Caderno, type Etapa, type Sessao } from '../data/types'
import { duracao } from '../lib/format'
import { gravar, ler } from '../lib/local'

const DURACOES: { min: number | null; rotulo: string }[] = [
  { min: 25, rotulo: '25 min' },
  { min: 50, rotulo: '50 min' },
  { min: null, rotulo: 'livre' },
]

/** Formulário de começar sessão. Usado na Hoje e em /sessao/nova. */
export function FormSessao({
  cadernos,
  ultima,
  cadernoPedido,
  etapa,
  proxima,
}: {
  cadernos: Caderno[]
  ultima: Sessao | null
  cadernoPedido?: string | null
  /** etapa escolhida na trilha (vem de "Estudar") */
  etapa?: Etapa | null
  /** próxima etapa da trilha do último caderno: vira o "continuar" */
  proxima?: Etapa | null
}) {
  const navegar = useNavigate()
  // "continuar" = próxima etapa da trilha, se houver; senão a intenção da última sessão
  const sugestao = proxima
    ? { cadernoId: proxima.cadernoId, intencao: proxima.titulo, etapaId: proxima.id as string | null, rotulo: 'Próxima da trilha' }
    : ultima?.cadernoId && ultima.intencao
      ? { cadernoId: ultima.cadernoId, intencao: ultima.intencao, etapaId: null, rotulo: 'Continuar de onde parou' }
      : null
  const ultimaValida = sugestao && cadernos.some((c) => c.id === sugestao.cadernoId) ? sugestao : null
  const podeContinuar = !etapa && !!ultimaValida && (!cadernoPedido || cadernoPedido === ultimaValida.cadernoId)
  const [continuar, setContinuar] = useState(podeContinuar)
  const [cadernoId, setCadernoId] = useState(
    cadernoPedido && cadernos.some((c) => c.id === cadernoPedido) ? cadernoPedido : (ultimaValida?.cadernoId ?? cadernos[0]?.id ?? ''),
  )
  const [intencao, setIntencao] = useState(etapa?.titulo ?? '')
  const [etapaId, setEtapaId] = useState<string | null>(etapa?.id ?? null)
  const [min, setMin] = useState<number | null>(() => ler<number | null>('duracao', 50))
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const cidFinal = continuar && ultimaValida ? ultimaValida.cadernoId! : cadernoId
  const cadernoFinal = cadernos.find((c) => c.id === cidFinal)
  const cadernoDaUltima = ultimaValida && cadernos.find((c) => c.id === ultimaValida.cadernoId)

  async function comecar(e: FormEvent) {
    e.preventDefault()
    if (!cidFinal) return
    setEnviando(true)
    gravar('duracao', min)
    try {
      const s = await repo.criarSessao({
        cadernoId: cidFinal,
        intencao: continuar && ultimaValida ? ultimaValida.intencao : intencao || null,
        duracaoPlanejada: min,
        etapaId: continuar && ultimaValida ? ultimaValida.etapaId : etapaId,
      })
      navegar(`/sessao/${s.id}`)
    } catch (err) {
      setErro((err as Error).message)
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={comecar} style={{ display: 'flex', flexDirection: 'column', gap: 24, flexGrow: 1 }}>
      {podeContinuar && cadernoDaUltima && (
        <button type="button" className={continuar ? 'continue on' : 'continue'} aria-pressed={continuar} onClick={() => setContinuar(true)}>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0, flex: 1 }}>
            <span style={{ fontSize: 12, color: 'var(--accent-ink)', fontWeight: 500 }}>{ultimaValida!.rotulo}</span>
            <span style={{ fontSize: 16, fontWeight: 500, overflowWrap: 'anywhere' }}>{ultimaValida!.intencao}</span>
            <span className="meta clip">{cadernoDaUltima.nome}</span>
          </span>
          <span aria-hidden="true" className="meta" style={{ color: 'var(--accent-ink)', flexShrink: 0 }}>{continuar ? '[●]' : '[ ]'}</span>
        </button>
      )}

      <div className="field">
        <label className="label" htmlFor="intencao">{podeContinuar ? 'ou escreva outra intenção' : etapaId ? 'Etapa da trilha' : 'Intenção da sessão'}</label>
        <input
          id="intencao"
          name="intencao"
          autoComplete="off"
          className="input"
          maxLength={LIMITE.intencao}
          placeholder="Ex.: Heurísticas de Nielsen — módulo 3"
          value={intencao}
          onFocus={() => setContinuar(false)}
          onChange={(e) => {
            setIntencao(e.target.value)
            setEtapaId(null)
          }}
        />
      </div>

      <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div className="field" style={{ minWidth: 0, flex: '1 1 220px', opacity: continuar ? 0.5 : 1 }}>
          <label className="label" htmlFor="caderno">Caderno</label>
          <select id="caderno" name="caderno" className="input" value={cadernoId} disabled={continuar} onChange={(e) => setCadernoId(e.target.value)}>
            {cadernos.map((c) => (
              <option key={c.id} value={c.id}>{c.nome}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <span className="label" id="dur-label">Duração</span>
          <div className="seg" role="radiogroup" aria-labelledby="dur-label" style={{ alignSelf: 'flex-start' }}>
            {DURACOES.map((d) => (
              <button key={d.rotulo} type="button" role="radio" aria-checked={min === d.min} onClick={() => setMin(d.min)}>
                {d.rotulo}
              </button>
            ))}
          </div>
        </div>
      </div>

      {erro && <p className="error" role="alert">{erro}</p>}
      <div style={{ flexGrow: 1 }} />
      <div className="foot-line">
        <span className="hint" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          {cadernoFinal && <span className="dot" style={{ background: CORES[cadernoFinal.cor].hex }} aria-hidden="true" />}
          <span className="clip">depois: recordar → comparar → cartões</span>
        </span>
        <button type="submit" className="btn primary" disabled={enviando || !cidFinal}>
          {enviando ? 'Começando…' : `Começar · ${min ? duracao(min) : 'livre'} ›`}
        </button>
      </div>
    </form>
  )
}
