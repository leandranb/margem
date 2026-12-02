import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Layout } from '../components/Layout'
import { SeletorCor } from '../components/SeletorCor'
import { LIMITE } from '../config'
import { repo } from '../data'
import { CORES, type Caderno, type Cor } from '../data/types'
import { numero, plural, quando } from '../lib/format'

const POR_PAGINA = 60

export function Cadernos() {
  const [cadernos, setCadernos] = useState<Caderno[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [mostrando, setMostrando] = useState(POR_PAGINA)
  const [novo, setNovo] = useState(false)

  useEffect(() => {
    repo.listarCadernos().then(setCadernos, (e: Error) => setErro(e.message))
  }, [])

  return (
    <Layout>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span className="eyebrow">// cadernos</span>
          <h1 className="h1">Seus cadernos</h1>
          {cadernos && cadernos.length > 0 && (
            <p className="muted">{plural(cadernos.length, 'caderno', 'cadernos')}, do mais recente pro mais antigo.</p>
          )}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link to="/importar" className="btn quiet">Importar trilha</Link>
          {cadernos && cadernos.length > 0 && !novo && (
            <button className="btn primary" type="button" onClick={() => setNovo(true)}>
              + Novo caderno
            </button>
          )}
        </div>
      </div>

      {erro && <p className="error" role="alert">Não deu pra carregar: {erro}</p>}
      {!cadernos && !erro && <p className="meta" aria-live="polite">carregando…</p>}

      {cadernos && (
        <section className="grid3" aria-label="Cadernos">
          {(novo || cadernos.length === 0) && (
            <NovoCaderno
              primeiro={cadernos.length === 0}
              onCancelar={cadernos.length ? () => setNovo(false) : undefined}
              onCriado={(c) => {
                setCadernos([c, ...cadernos])
                setNovo(false)
              }}
            />
          )}
          {cadernos.slice(0, mostrando).map((c) => (
            <Link key={c.id} to={`/c/${c.id}`} className="tile">
              <span className="tile-name">
                <span className="dot" style={{ background: CORES[c.cor].hex }} aria-hidden="true" />
                <span className="clamp2" title={c.nome}>{c.nome}</span>
              </span>
              <span style={{ flexGrow: 1 }} />
              <span className="meta">
                {plural(c.totalNotas, 'nota', 'notas')} · {quando(c.atualizadoEm)}
              </span>
            </Link>
          ))}
        </section>
      )}

      {cadernos && cadernos.length > mostrando && (
        <button className="btn quiet" type="button" style={{ alignSelf: 'center' }} onClick={() => setMostrando(mostrando + POR_PAGINA)}>
          Mostrar mais ({numero(cadernos.length - mostrando)} restantes)
        </button>
      )}
    </Layout>
  )
}

function NovoCaderno({
  primeiro,
  onCriado,
  onCancelar,
}: {
  primeiro: boolean
  onCriado: (c: Caderno) => void
  onCancelar?: () => void
}) {
  const [nome, setNome] = useState('')
  const [cor, setCor] = useState<Cor>('verde')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const navegar = useNavigate()

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (!nome.trim()) return
    setSalvando(true)
    try {
      const c = await repo.criarCaderno(nome, cor)
      onCriado(c)
      if (primeiro) navegar(`/c/${c.id}`)
    } catch (err) {
      setErro((err as Error).message)
      setSalvando(false)
    }
  }

  return (
    <form className="tile rise" onSubmit={salvar} style={{ gridColumn: primeiro ? '1 / -1' : undefined, gap: 16, padding: 20, borderColor: 'var(--line)' }}>
      {primeiro && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span className="h2">Comece pelo primeiro caderno</span>
          <span className="muted">Um curso, um livro ou um tema que você quer aprender.</span>
        </div>
      )}
      <div className="field">
        <label className="label" htmlFor="nome-caderno">Nome do caderno</label>
        <input
          id="nome-caderno"
          name="nome"
          autoComplete="off"
          className="input"
          autoFocus
          maxLength={LIMITE.nomeCaderno}
          placeholder="Ex.: Pós UX · PUCRS"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
        />
      </div>
      <SeletorCor valor={cor} onChange={setCor} />
      {erro && <p className="error" role="alert">{erro}</p>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button className="btn primary small" type="submit" disabled={!nome.trim() || salvando}>
          {salvando ? 'Criando…' : 'Criar caderno'}
        </button>
        {onCancelar && (
          <button className="btn text" type="button" onClick={onCancelar}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  )
}
