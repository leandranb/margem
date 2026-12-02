import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Layout } from '../components/Layout'
import { LIMITE } from '../config'
import { repo } from '../data'
import { CORES, type Caderno, type Sessao } from '../data/types'
import { duracao } from '../lib/format'
import { gravar, ler } from '../lib/local'

const DURACOES: { min: number | null; rotulo: string }[] = [
  { min: 25, rotulo: '25 min' },
  { min: 50, rotulo: '50 min' },
  { min: null, rotulo: 'livre' },
]

export function NovaSessao() {
  const [params] = useSearchParams()
  const navegar = useNavigate()
  const [cadernos, setCadernos] = useState<Caderno[] | null>(null)
  const [ultima, setUltima] = useState<Sessao | null>(null)
  const [aberta, setAberta] = useState<Sessao | null>(null)
  const [cadernoId, setCadernoId] = useState(params.get('caderno') ?? '')
  const [intencao, setIntencao] = useState('')
  const [continuar, setContinuar] = useState(false)
  const [min, setMin] = useState<number | null>(() => ler<number | null>('duracao', 50))
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([repo.listarCadernos(), repo.ultimaSessao(), repo.sessaoAberta()]).then(
      ([cs, u, a]) => {
        setCadernos(cs)
        setAberta(a)
        const valida = u && u.cadernoId && cs.some((c) => c.id === u.cadernoId) ? u : null
        setUltima(valida)
        const pedido = params.get('caderno')
        if (valida && (!pedido || pedido === valida.cadernoId)) {
          setContinuar(true)
          setCadernoId(valida.cadernoId!)
        } else if (!pedido && cs[0]) setCadernoId(cs[0].id)
      },
      (e: Error) => setErro(e.message),
    )
  }, [params])

  async function comecar(e: FormEvent) {
    e.preventDefault()
    const cid = continuar && ultima ? ultima.cadernoId! : cadernoId
    if (!cid) return
    setEnviando(true)
    gravar('duracao', min)
    try {
      const s = await repo.criarSessao({ cadernoId: cid, intencao: continuar && ultima ? ultima.intencao : intencao || null, duracaoPlanejada: min })
      navegar(`/sessao/${s.id}`)
    } catch (err) {
      setErro((err as Error).message)
      setEnviando(false)
    }
  }

  const cadernoDaUltima = ultima && cadernos?.find((c) => c.id === ultima.cadernoId)

  return (
    <Layout estreito>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span className="eyebrow">// sessão de foco</span>
        <h1 className="h1">O que você vai estudar agora?</h1>
      </div>

      {erro && <p className="error" role="alert">{erro}</p>}
      {!cadernos && !erro && <p className="meta" aria-live="polite">carregando…</p>}

      {aberta && (
        <div className="confirm" role="status" style={{ justifyContent: 'space-between' }}>
          <span>Você tem uma sessão em andamento{aberta.intencao ? `: ${aberta.intencao}` : ''}.</span>
          <Link to={`/sessao/${aberta.id}`} className="btn dark small">Voltar pra ela</Link>
        </div>
      )}

      {cadernos && cadernos.length === 0 && (
        <div className="empty">
          <p>Uma sessão precisa de um caderno pra guardar as notas.</p>
          <Link to="/" className="btn quiet small">Criar o primeiro caderno</Link>
        </div>
      )}

      {cadernos && cadernos.length > 0 && (
        <form className="card" onSubmit={comecar} style={{ display: 'flex', flexDirection: 'column', gap: 24, padding: 32 }}>
          {ultima && cadernoDaUltima && (
            <button type="button" className={continuar ? 'continue on' : 'continue'} aria-pressed={continuar} onClick={() => setContinuar(true)}>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0, flex: 1 }}>
                <span style={{ fontSize: 12, color: 'var(--accent-ink)', fontWeight: 500 }}>Continuar de onde parou</span>
                <span style={{ fontSize: 16, fontWeight: 500, overflowWrap: 'anywhere' }}>{ultima.intencao}</span>
                <span className="meta">{cadernoDaUltima.nome}</span>
              </span>
              <span aria-hidden="true" className="meta" style={{ color: 'var(--accent-ink)', flexShrink: 0 }}>{continuar ? '[●]' : '[ ]'}</span>
            </button>
          )}

          <div className="field">
            <label className="label" htmlFor="intencao">{ultima && cadernoDaUltima ? 'ou escreva outra intenção' : 'Intenção da sessão'}</label>
            <input
              id="intencao"
              name="intencao"
              autoComplete="off"
              className="input"
              maxLength={LIMITE.intencao}
              placeholder="Ex.: Heurísticas de Nielsen — módulo 3"
              value={intencao}
              onFocus={() => setContinuar(false)}
              onChange={(e) => setIntencao(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', opacity: continuar ? 0.5 : 1 }}>
            <div className="field" style={{ minWidth: 0, flex: '1 1 240px' }}>
              <label className="label" htmlFor="caderno">Caderno</label>
              <select id="caderno" name="caderno" className="input" value={cadernoId} disabled={continuar} onChange={(e) => setCadernoId(e.target.value)}>
                {cadernos.map((c) => (
                  <option key={c.id} value={c.id}>{c.nome}</option>
                ))}
              </select>
            </div>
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

          <div className="foot-line">
            <span className="hint">
              {cadernos.find((c) => c.id === (continuar && ultima ? ultima.cadernoId : cadernoId)) && (
                <span className="dot" style={{ display: 'inline-block', marginRight: 6, background: CORES[cadernos.find((c) => c.id === (continuar && ultima ? ultima.cadernoId : cadernoId))!.cor].hex }} />
              )}
              as notas vão pro caderno escolhido
            </span>
            <button type="submit" className="btn primary" disabled={enviando || (!continuar && !cadernoId)}>
              {enviando ? 'Começando…' : `Começar · ${min ? duracao(min) : 'livre'} ›`}
            </button>
          </div>
        </form>
      )}
    </Layout>
  )
}
