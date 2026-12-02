import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { FrenteCartao } from '../components/Cartoes'
import { DevDataToggle } from '../components/DevDataToggle'
import { TextoComLinks } from '../components/TextoComLinks'
import { LIMITE } from '../config'
import { repo } from '../data'
import type { Caderno, Cartao, Nota, Sessao } from '../data/types'
import { duracao, numero, plural } from '../lib/format'

interface Sugestao {
  notaId: string
  frente: string
  verso: string
  manter: boolean
}

/**
 * Sugere um cartão pra uma nota esquecida.
 * "Tema: explicação" vira "O que você sabe sobre “Tema”?" → explicação.
 * Sem esse formato, usa o começo da nota como deixa e a nota inteira como resposta.
 */
function sugerir(n: Nota): Omit<Sugestao, 'manter'> {
  const t = n.texto.trim()
  const doisPontos = t.indexOf(':')
  if (doisPontos > 2 && doisPontos <= 80 && t.length - doisPontos > 8 && !/https?$/.test(t.slice(0, doisPontos))) {
    return { notaId: n.id, frente: `O que você sabe sobre “${t.slice(0, doisPontos).trim()}”?`, verso: t.slice(doisPontos + 1).trim() }
  }
  const palavras = t.split(/\s+/)
  const deixa = palavras.slice(0, 8).join(' ').replace(/[.,;:!?…]+$/, '')
  return { notaId: n.id, frente: `O que você anotou sobre “${deixa}${palavras.length > 8 ? '…' : ''}”?`, verso: t }
}

export function Fechamento() {
  const { id = '' } = useParams()
  const navegar = useNavigate()
  const [sessao, setSessao] = useState<Sessao | null | undefined>(undefined)
  const [caderno, setCaderno] = useState<Caderno | null>(null)
  const [notas, setNotas] = useState<Nota[]>([])
  const [cartoes, setCartoes] = useState<Cartao[]>([])
  const [recordar, setRecordar] = useState('')
  const [etapa, setEtapa] = useState<1 | 2>(1)
  const [esquecidas, setEsquecidas] = useState<Set<string>>(new Set())
  const [sugestoes, setSugestoes] = useState<Record<string, Sugestao>>({})
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    ;(async () => {
      const s = await repo.buscarSessao(id)
      setSessao(s)
      if (!s) return
      setRecordar(s.recordar ?? '')
      const [c, ns] = await Promise.all([s.cadernoId ? repo.buscarCaderno(s.cadernoId) : null, repo.listarNotasDaSessao(s.id)])
      setCaderno(c)
      setNotas(ns)
      setCartoes(await repo.listarCartoesDasNotas(ns.map((n) => n.id)))
    })().catch((e: Error) => setErro(e.message))
  }, [id])

  const comCartao = useMemo(() => new Set(cartoes.map((k) => k.notaId)), [cartoes])

  function alternar(n: Nota) {
    const s = new Set(esquecidas)
    if (s.has(n.id)) {
      s.delete(n.id)
    } else {
      s.add(n.id)
      // nota esquecida e sem cartão: sugere um
      if (!comCartao.has(n.id) && !sugestoes[n.id]) setSugestoes({ ...sugestoes, [n.id]: { ...sugerir(n), manter: true } })
    }
    setEsquecidas(s)
  }

  const ativas = notas.filter((n) => esquecidas.has(n.id) && sugestoes[n.id]).map((n) => sugestoes[n.id])
  const aSalvar = ativas.filter((s) => s.manter && s.frente.trim() && s.verso.trim())
  const lembradas = notas.length - esquecidas.size

  async function concluir() {
    if (!sessao) return
    setSalvando(true)
    setErro(null)
    try {
      await repo.salvarRecordar(sessao.id, recordar.trim())
      for (const s of aSalvar) {
        await repo.criarCartao({ cadernoId: sessao.cadernoId ?? notas[0].cadernoId, notaId: s.notaId, tipo: 'pergunta', frente: s.frente, verso: s.verso })
      }
      navegar(`/sessao/${sessao.id}`)
    } catch (e) {
      setErro((e as Error).message)
      setSalvando(false)
    }
  }

  if (erro && sessao === undefined) return <Moldura><p className="error" role="alert">Algo deu errado: {erro}</p></Moldura>
  if (sessao === undefined) return <Moldura><p className="meta" aria-live="polite">carregando…</p></Moldura>
  if (sessao === null) {
    return (
      <Moldura>
        <div className="empty">
          <p>Essa sessão não existe.</p>
          <Link to="/" className="btn quiet small">Voltar pra Hoje</Link>
        </div>
      </Moldura>
    )
  }

  const min = sessao.encerradaEm ? Math.max(1, Math.round((new Date(sessao.encerradaEm).getTime() - new Date(sessao.iniciadaEm).getTime()) / 60000)) : null
  const meta = [min ? duracao(min) : '', caderno?.nome, sessao.intencao].filter(Boolean).join(' · ')
  const placar = !notas.length
    ? 'Esta sessão não teve notas pra comparar.'
    : esquecidas.size === notas.length
      ? 'Nada veio agora, e tudo bem: esses viram cartão.'
      : `Você lembrou de ${numero(lembradas)} de ${numero(notas.length)}.`

  return (
    <Moldura>
      <header style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0, flex: '1 1 320px' }}>
          <span className="meta" style={{ overflowWrap: 'anywhere' }}>{meta || 'Sessão livre'}</span>
          <h1 className="h1">Antes de sair, 3 minutinhos.</h1>
        </div>
        <ol className="steps" aria-label="Etapas">
          <li aria-current={etapa === 1 ? 'step' : undefined}>(01) recordar</li>
          <li aria-hidden="true">──</li>
          <li aria-current={etapa === 2 ? 'step' : undefined}>(02) comparar</li>
          <li aria-hidden="true">──</li>
          <li>(03) cartões</li>
        </ol>
      </header>

      <div className="fech">
        <section className="card fech-col" aria-labelledby="t-1">
          <span className="eyebrow">(01) recordar</span>
          <label id="t-1" htmlFor="recordar" style={{ fontSize: 18, fontWeight: 600, lineHeight: 1.3 }}>Sem olhar as notas: o que ficou?</label>
          <textarea
            id="recordar"
            name="recordar"
            className="textarea"
            rows={9}
            maxLength={LIMITE.recordar}
            autoFocus
            placeholder="Escreva o que lembrar, do jeito que vier…"
            value={recordar}
            onChange={(e) => setRecordar(e.target.value)}
          />
          <p className="muted" style={{ fontSize: 14 }}>Tentar lembrar fixa mais do que reler. Errar aqui faz parte.</p>
          {etapa === 1 && (
            <button type="button" className="btn dark" style={{ alignSelf: 'flex-start' }} onClick={() => setEtapa(2)}>
              {recordar.trim() ? 'Comparar com as notas ›' : 'Não lembrei nada, comparar ›'}
            </button>
          )}
        </section>

        <section className={etapa === 1 ? 'card fech-col locked' : 'card fech-col rise'} aria-labelledby="t-2" style={{ animationDelay: '60ms' }}>
          <span className="eyebrow">(02) comparar</span>
          {etapa === 1 ? (
            <Trancado>As notas aparecem depois que você recordar.</Trancado>
          ) : (
            <>
              <h2 id="t-2" style={{ fontSize: 18, fontWeight: 600 }}>{placar}</h2>
              {notas.length > 0 && <p className="muted" style={{ fontSize: 14 }}>Toque no que ficou de fora.</p>}
              <ul className="compare">
                {notas.map((n) => {
                  const fora = esquecidas.has(n.id)
                  return (
                    <li key={n.id}>
                      <button type="button" className={fora ? 'cmp fora' : 'cmp'} aria-pressed={fora} onClick={() => alternar(n)}>
                        <span className="meta" aria-hidden="true" style={{ color: fora ? 'var(--accent-ink)' : 'var(--ok)', flexShrink: 0 }}>{fora ? '[○]' : '[✓]'}</span>
                        <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                          <span className="clamp3"><TextoComLinks texto={n.texto} /></span>
                          {fora && <span style={{ fontSize: 13, color: '#78350f' }}>{comCartao.has(n.id) ? 'ficou de fora · já tem cartão' : 'ficou de fora → vira cartão'}</span>}
                        </span>
                        <span className="sr-only">{fora ? 'ficou de fora' : 'lembrei'}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </section>

        <section className={etapa === 1 ? 'card paper fech-col locked' : 'card paper fech-col rise'} aria-labelledby="t-3" style={{ animationDelay: '120ms' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}>
            <h2 id="t-3" className="eyebrow" style={{ fontWeight: 400 }}>(03) cartões</h2>
            {etapa === 2 && <span className="meta">{plural(cartoes.length, 'já criado', 'já criados')}</span>}
          </div>
          {etapa === 1 ? (
            <Trancado>Os cartões do que ficou de fora aparecem aqui.</Trancado>
          ) : (
            <>
              <div className="fech-cards">
                {ativas.length === 0 && cartoes.length === 0 && (
                  <p className="muted" style={{ fontSize: 14 }}>
                    {notas.length ? 'Marque o que ficou de fora pra virar cartão. Se lembrou de tudo, ótimo.' : 'Nenhum cartão desta vez.'}
                  </p>
                )}
                {ativas.map((s) => (
                  <SugestaoItem key={s.notaId} s={s} onChange={(novo) => setSugestoes({ ...sugestoes, [s.notaId]: novo })} />
                ))}
                {cartoes.map((k) => (
                  <div key={k.id} className="sug ja">
                    <span className="tag">da sessão</span>
                    <p className="card-front"><FrenteCartao cartao={k} /></p>
                    <p className="card-back clamp3">{k.verso}</p>
                  </div>
                ))}
              </div>
              {erro && <p className="error" role="alert">{erro}</p>}
              <button type="button" className="btn primary" disabled={salvando} onClick={concluir}>
                {salvando ? 'Salvando…' : aSalvar.length ? `Salvar ${plural(aSalvar.length, 'cartão', 'cartões')} e encerrar` : 'Encerrar'}
              </button>
            </>
          )}
          <Link to={`/sessao/${sessao.id}`} className="muted" style={{ textAlign: 'center', fontSize: 14 }}>Pular por hoje</Link>
        </section>
      </div>
    </Moldura>
  )
}

function SugestaoItem({ s, onChange }: { s: Sugestao; onChange: (s: Sugestao) => void }) {
  const [editando, setEditando] = useState(false)
  return (
    <div className={s.manter ? 'sug rise' : 'sug off rise'}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <span className="tag hot">esqueceu</span>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--ink-2)', cursor: 'pointer' }}>
          manter
          <input type="checkbox" checked={s.manter} onChange={(e) => onChange({ ...s, manter: e.target.checked })} style={{ width: 20, height: 20, margin: 0, accentColor: '#1c1917' }} />
        </label>
      </div>
      {editando ? (
        <>
          <label className="label" htmlFor={`sf-${s.notaId}`}>Pergunta</label>
          <textarea id={`sf-${s.notaId}`} className="textarea" rows={2} maxLength={LIMITE.cartao} value={s.frente} onChange={(e) => onChange({ ...s, frente: e.target.value })} />
          <label className="label" htmlFor={`sv-${s.notaId}`}>Resposta</label>
          <textarea id={`sv-${s.notaId}`} className="textarea" rows={3} maxLength={LIMITE.cartao} value={s.verso} onChange={(e) => onChange({ ...s, verso: e.target.value })} />
          <button type="button" className="btn text" style={{ alignSelf: 'flex-start', marginLeft: -12 }} onClick={() => setEditando(false)}>Pronto</button>
        </>
      ) : (
        <>
          <p className="card-front"><TextoComLinks texto={s.frente} /></p>
          <p className="card-back clamp3"><TextoComLinks texto={s.verso} /></p>
          <button type="button" className="btn text" style={{ alignSelf: 'flex-start', marginLeft: -12 }} onClick={() => setEditando(true)}>Editar</button>
        </>
      )}
    </div>
  )
}

function Trancado({ children }: { children: ReactNode }) {
  return (
    <div className="trancado">
      <span aria-hidden="true" className="meta">· · ·</span>
      <p>{children}</p>
    </div>
  )
}

function Moldura({ children }: { children: ReactNode }) {
  return (
    <div className="page">
      <main className="wrap">{children}</main>
      <DevDataToggle />
    </div>
  )
}
