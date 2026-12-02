import { useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { LIMITE } from '../config'
import { repo } from '../data'
import type { Etapa } from '../data/types'
import { numero, plural } from '../lib/format'

const VISIVEIS = 3

/** Aba Trilha do caderno: feitas recolhidas, próximas 3 em evidência, adicionar etapa. */
export function Trilha({ cadernoId, etapas, onMudou }: { cadernoId: string; etapas: Etapa[]; onMudou: (es: Etapa[]) => void }) {
  const [todas, setTodas] = useState(false)
  const [nova, setNova] = useState('')
  const [erro, setErro] = useState<string | null>(null)

  const feitas = etapas.filter((e) => e.feita)
  const pendentes = etapas.filter((e) => !e.feita)
  const mostradas = todas ? pendentes : pendentes.slice(0, VISIVEIS)
  const cheios = etapas.length ? Math.round((feitas.length / etapas.length) * 24) : 0

  async function marcar(e: Etapa, feita: boolean) {
    onMudou(etapas.map((x) => (x.id === e.id ? { ...x, feita } : x)))
    try {
      await repo.marcarEtapa(e.id, feita)
    } catch (err) {
      setErro((err as Error).message)
      onMudou(etapas)
    }
  }

  async function adicionar() {
    const t = nova.trim()
    if (!t) return
    setErro(null)
    try {
      await repo.criarEtapas(cadernoId, [t])
      onMudou(await repo.listarEtapas(cadernoId))
      setNova('')
    } catch (err) {
      setErro((err as Error).message)
    }
  }
  const teclas = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault()
      adicionar()
    }
  }

  const campo = (
    <div className="field">
      <label htmlFor="nova-etapa" className="sr-only">Nova etapa</label>
      <input
        id="nova-etapa"
        name="etapa"
        autoComplete="off"
        className="input nova-etapa"
        maxLength={LIMITE.intencao}
        placeholder="+ Adicionar etapa (enter salva)"
        value={nova}
        onChange={(e) => setNova(e.target.value)}
        onKeyDown={teclas}
      />
    </div>
  )

  if (!etapas.length) {
    return (
      <div className="empty">
        <p>Este caderno ainda não tem trilha.</p>
        <p className="hint">Importe de um cronograma ou adicione etapas uma a uma.</p>
        <Link to="/importar" className="btn quiet small">Importar trilha</Link>
        <div style={{ width: '100%', maxWidth: 420 }}>{campo}</div>
        {erro && <p className="error" role="alert">{erro}</p>}
      </div>
    )
  }

  const posicao = feitas.length + 1
  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }} aria-label="Trilha">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
        <span aria-hidden="true" className="meta" style={{ color: 'var(--accent-ink)', fontSize: 13 }}>{'■'.repeat(cheios) + '□'.repeat(24 - cheios)}</span>
        <span className="meta">{numero(feitas.length)} de {plural(etapas.length, 'etapa', 'etapas')}</span>
      </div>

      {feitas.length > 0 && (
        <details className="feitas">
          <summary>{plural(feitas.length, 'feita', 'feitas')}</summary>
          <ol className="etapas">
            {feitas.map((e) => (
              <li key={e.id} className="etapa feita">
                <input type="checkbox" checked aria-label={`Desmarcar ${e.titulo}`} onChange={() => marcar(e, false)} />
                <span className="etapa-titulo">{e.titulo}</span>
              </li>
            ))}
          </ol>
        </details>
      )}

      {pendentes.length === 0 ? (
        <div className="done" style={{ padding: 16 }}>
          <p style={{ fontWeight: 600 }}>Trilha completa: {numero(feitas.length)} de {numero(etapas.length)}.</p>
          <p className="hint">Os cartões continuam voltando na revisão.</p>
        </div>
      ) : (
        <ol className="etapas">
          {mostradas.map((e, i) => (
            <li key={e.id} className={i === 0 ? 'etapa proxima' : 'etapa'}>
              <input type="checkbox" checked={false} aria-label={`Marcar ${e.titulo} como feita`} onChange={() => marcar(e, true)} />
              <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                {i === 0 && <span className="proxima-label">Próxima · etapa {numero(posicao)} de {numero(etapas.length)}</span>}
                <span className="etapa-titulo">{e.titulo}</span>
              </span>
              <Link to={`/sessao/nova?caderno=${cadernoId}&etapa=${e.id}`} className={i === 0 ? 'btn dark small' : 'btn text'} style={{ flexShrink: 0 }}>
                Estudar{i === 0 ? ' ›' : ''}
              </Link>
            </li>
          ))}
        </ol>
      )}

      {pendentes.length > VISIVEIS && (
        <button type="button" className="btn text" style={{ alignSelf: 'flex-start', marginLeft: -12 }} aria-expanded={todas} onClick={() => setTodas(!todas)}>
          {todas ? 'mostrar só as próximas' : `ver todas (${numero(pendentes.length - VISIVEIS)} ${pendentes.length - VISIVEIS === 1 ? 'restante' : 'restantes'})`}
        </button>
      )}
      {campo}
      {erro && <p className="error" role="alert">{erro}</p>}
    </section>
  )
}
