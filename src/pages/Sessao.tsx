import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { NotaItem } from '../components/NotaItem'
import { TextoComLinks } from '../components/TextoComLinks'
import { DevDataToggle } from '../components/DevDataToggle'
import { LIMITE } from '../config'
import { repo } from '../data'
import { CORES, type Caderno, type Cartao, type Nota, type Sessao as TSessao } from '../data/types'
import { duracao, plural } from '../lib/format'
import { relogio, useRelogio } from '../lib/timer'

export function Sessao() {
  const { id = '' } = useParams()
  const navegar = useNavigate()
  const [sessao, setSessao] = useState<TSessao | null | undefined>(undefined)
  const [caderno, setCaderno] = useState<Caderno | null>(null)
  const [onde, setOnde] = useState<{ secao: string; pos: number; total: number } | null>(null)
  const [notas, setNotas] = useState<Nota[]>([])
  const [cartoes, setCartoes] = useState<Cartao[]>([])
  const [novas, setNovas] = useState<Set<string>>(new Set())
  const [erro, setErro] = useState<string | null>(null)
  const [encerrando, setEncerrando] = useState(false)
  const [descartando, setDescartando] = useState<'perguntando' | 'apagando' | null>(null)
  const r = useRelogio(sessao ?? null)
  const fimDaLista = useRef<HTMLLIElement>(null)

  useEffect(() => {
    ;(async () => {
      const s = await repo.buscarSessao(id)
      setSessao(s)
      if (!s) return
      const [c, ns] = await Promise.all([s.cadernoId ? repo.buscarCaderno(s.cadernoId) : null, repo.listarNotasDaSessao(s.id)])
      setCaderno(c)
      if (s.etapaId && s.cadernoId) {
        repo.listarEtapas(s.cadernoId).then((es) => {
          const e = es.find((x) => x.id === s.etapaId)
          if (!e) return
          const mesma = es.filter((x) => x.secao === e.secao)
          setOnde({ secao: e.secao ?? '', pos: mesma.indexOf(e) + 1, total: mesma.length })
        }).catch(() => {})
      }
      setNotas(ns)
      setCartoes(await repo.listarCartoesDasNotas(ns.map((n) => n.id)))
    })().catch((e: Error) => setErro(e.message))
  }, [id])

  // Tempo no título da aba: dá pra acompanhar de outra aba.
  const aberta = sessao && !sessao.encerradaEm
  const mostrador = r ? (r.restanteMs !== null ? relogio(r.restanteMs, true) : relogio(r.decorridoMs)) : ''
  useEffect(() => {
    if (aberta) document.title = `${r?.pausado ? '⏸ ' : ''}${mostrador} · margem`
    return () => {
      document.title = 'margem'
    }
  }, [aberta, mostrador, r?.pausado])

  async function encerrar() {
    if (!sessao) return
    setEncerrando(true)
    try {
      await repo.encerrarSessao(sessao.id)
      if (sessao.etapaId) await repo.marcarEtapa(sessao.etapaId, true).catch(() => {})
      r?.limpar()
      navegar(`/sessao/${sessao.id}/fechamento`)
    } catch (e) {
      setErro((e as Error).message)
    }
    setEncerrando(false)
  }

  async function descartar() {
    if (!sessao) return
    setDescartando('apagando')
    try {
      await repo.descartarSessao(sessao.id)
      r?.limpar()
      navegar('/')
    } catch (e) {
      setErro((e as Error).message)
      setDescartando(null)
    }
  }

  if (erro) return <Moldura><p className="error" role="alert">Algo deu errado: {erro}</p></Moldura>
  if (sessao === undefined || !r) return <Moldura><p className="meta" aria-live="polite">carregando…</p></Moldura>
  if (sessao === null) {
    return (
      <Moldura>
        <div className="empty">
          <p>Essa sessão não existe.</p>
          <Link to="/sessao/nova" className="btn quiet small">Começar uma sessão</Link>
        </div>
      </Moldura>
    )
  }

  if (sessao.encerradaEm) {
    const min = Math.max(1, Math.round(r.decorridoMs / 60000))
    return (
      <Moldura>
        <section className="card done rise" style={{ maxWidth: 640, alignSelf: 'center', width: '100%' }}>
          <span className="brand-mark" aria-hidden="true">¶</span>
          <h1 className="h2">Sessão encerrada.</h1>
          <p className="muted" style={{ overflowWrap: 'anywhere' }}>{sessao.intencao ? <TextoComLinks texto={sessao.intencao} /> : 'Sessão livre'}</p>
          <p className="meta">
            {duracao(min)} · {plural(notas.length, 'nota', 'notas')} · {plural(cartoes.length, 'cartão', 'cartões')}
          </p>
          {sessao.recordar === null ? (
            <>
              <Link to={`/sessao/${sessao.id}/fechamento`} className="btn primary">Fazer o fechamento ›</Link>
              <p className="hint">3 minutos pra recordar, comparar e criar os cartões do que ficou de fora.</p>
            </>
          ) : (
            sessao.recordar && (
              <details className="recordado">
                <summary>O que você lembrou</summary>
                <p>{sessao.recordar}</p>
              </details>
            )
          )}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            <Link to="/" className="btn quiet">Voltar pra Hoje</Link>
            {caderno && <Link to={`/c/${caderno.id}`} className="btn quiet">Ver o caderno</Link>}
            <Link to="/revisar" className="btn quiet">Revisar cartões</Link>
          </div>
        </section>
      </Moldura>
    )
  }

  const cheios = r.progresso !== null ? Math.round(r.progresso * 24) : null
  const status = r.pausado
    ? 'pausado · o tempo te espera'
    : r.passouDoTempo
      ? 'tempo cumprido · termine a ideia e encerre quando quiser'
      : r.planejadoMs
        ? `de ${duracao(sessao.duracaoPlanejada!)}`
        : 'sessão livre'

  return (
    <Moldura>
      <header className="topbar">
        <Link to="/" className="btn text" style={{ marginLeft: -12 }} title="A sessão continua rodando">‹ Sair (a sessão continua)</Link>
        {caderno && (
          <Link to={`/c/${caderno.id}?aba=trilha`} className="pill" title={`${caderno.nome} · abrir o caderno (a sessão continua)`}>
            <span className="dot" style={{ background: CORES[caderno.cor].hex }} aria-hidden="true" />
            <span className="clip">{caderno.nome}</span>
          </Link>
        )}
      </header>

      <div className="session">
        <section className="card timer-card" aria-label="Timer">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span className="eyebrow" style={{ overflowWrap: 'anywhere' }}>
              {onde ? `// ${onde.secao || 'trilha'} · etapa ${onde.pos} de ${onde.total}` : '// intenção'}
            </span>
            <p className="h2" style={{ overflowWrap: 'anywhere', color: sessao.intencao ? 'var(--ink)' : 'var(--ink-3)' }}>
              {sessao.intencao ? <TextoComLinks texto={sessao.intencao} /> : 'Sessão livre'}
            </p>
          </div>
          <div className="timer-face">
            <span role="timer" aria-label={r.restanteMs !== null ? 'Tempo restante' : 'Tempo decorrido'} className={r.pausado ? 'clock paused' : r.passouDoTempo ? 'clock over' : 'clock'}>
              {mostrador}
            </span>
            {cheios !== null && (
              <span aria-hidden="true" className="meta" style={{ color: 'var(--accent-ink)', fontSize: 14, whiteSpace: 'pre' }}>
                {'━'.repeat(cheios) + '─'.repeat(24 - cheios)}
              </span>
            )}
            <span className="muted" style={{ fontSize: 14, textAlign: 'center' }}>{status}</span>
          </div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="btn" style={{ minWidth: 128 }} onClick={r.alternarPausa}>
              {r.pausado ? 'Continuar' : 'Pausar'}
            </button>
            <button type="button" className={r.passouDoTempo ? 'btn primary' : 'btn quiet'} disabled={encerrando} onClick={encerrar}>
              {encerrando ? 'Encerrando…' : 'Encerrar'}
            </button>
          </div>
          {descartando ? (
            <div className="descartar" role="group" aria-label="Descartar sessão">
              <p>Descartar esta sessão? Ela não conta no tempo estudado{sessao.etapaId ? ' e a etapa não é marcada como feita' : ''}.{notas.length > 0 ? ' As notas ficam no caderno.' : ''}</p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                <button type="button" className="btn" disabled={descartando === 'apagando'} onClick={descartar}>
                  {descartando === 'apagando' ? 'Descartando…' : 'Sim, descartar'}
                </button>
                <button type="button" className="btn text" onClick={() => setDescartando(null)}>Voltar</button>
              </div>
            </div>
          ) : (
            <button type="button" className="btn text descartar-link" onClick={() => setDescartando('perguntando')}>
              Descartar sessão
            </button>
          )}
        </section>

        <section className="card paper notes-card" aria-labelledby="t-notas">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 16, flexWrap: 'wrap' }}>
            <h2 id="t-notas" style={{ fontSize: 18, fontWeight: 600 }}>Notas da sessão</h2>
            <span className="meta">{plural(notas.length, 'nota', 'notas')} · {plural(cartoes.length, 'cartão', 'cartões')}</span>
          </div>
          {notas.length === 0 ? (
            <div className="empty" style={{ padding: 24 }}>
              <p>Nenhuma nota ainda.</p>
              <p className="hint">Escreva com suas palavras o que for entendendo. Selecione um trecho pra virar cartão.</p>
            </div>
          ) : (
            <ol className="notes scroll" aria-label="Notas da sessão, da primeira à última">
              {notas.map((n, i) => (
                <NotaItem
                  key={n.id}
                  nota={n}
                  numero={i + 1}
                  nova={novas.has(n.id)}
                  cartoes={cartoes.filter((k) => k.notaId === n.id)}
                  onCartoesMudaram={(ks) => setCartoes((todos) => [...ks, ...todos.filter((k) => k.notaId !== n.id)])}
                  onEditada={(texto) => setNotas((ns) => ns.map((x) => (x.id === n.id ? { ...x, texto, atualizadaEm: new Date().toISOString() } : x)))}
                  onApagada={() => setNotas((ns) => ns.filter((x) => x.id !== n.id))}
                />
              ))}
              <li ref={fimDaLista} aria-hidden="true" style={{ height: 1 }} />
            </ol>
          )}
          {caderno && (
            <NotaRapida
              onSalvar={async (texto) => {
                const n = await repo.criarNota(caderno.id, texto, sessao.id)
                setNotas((ns) => [...ns, n])
                setNovas((s) => new Set(s).add(n.id))
                requestAnimationFrame(() => fimDaLista.current?.scrollIntoView({ block: 'nearest' }))
              }}
            />
          )}
        </section>
      </div>
    </Moldura>
  )
}

function Moldura({ children }: { children: ReactNode }) {
  return (
    <div className="page">
      <div className="wrap">{children}</div>
      <DevDataToggle />
    </div>
  )
}

function NotaRapida({ onSalvar }: { onSalvar: (texto: string) => Promise<void> }) {
  const [texto, setTexto] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function salvar() {
    if (!texto.trim() || salvando) return
    setSalvando(true)
    setErro(null)
    try {
      await onSalvar(texto)
      setTexto('')
    } catch (e) {
      setErro((e as Error).message)
    }
    setSalvando(false)
  }
  const teclas = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      salvar()
    }
  }
  return (
    <div className="field" style={{ marginTop: 'auto' }}>
      <label className="label" htmlFor="nota-rapida">
        Nova nota <span className="hint">· enter salva · shift+enter quebra linha</span>
      </label>
      <textarea
        id="nota-rapida"
        className="textarea"
        rows={2}
        style={{ minHeight: 64, background: 'var(--surface)' }}
        maxLength={LIMITE.nota}
        placeholder="Escreva com suas palavras…"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={teclas}
      />
      {erro && <p className="error" role="alert">{erro}</p>}
    </div>
  )
}
