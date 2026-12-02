import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Layout } from '../components/Layout'
import { repo } from '../data'
import { CORES, type Caderno, type Cor } from '../data/types'
import { numero, plural } from '../lib/format'
import { chave, lerResposta, PEDIDO_TRILHA, type ModuloLido } from '../lib/trilha'

const NOVO = '__novo__'
const RODIZIO: Cor[] = ['verde', 'azul', 'lilas', 'ocre', 'grafite']

interface Plano extends ModuloLido {
  incluir: boolean
  destino: string // id do caderno ou NOVO
  aberto: boolean
}

export function Importar() {
  const [cadernos, setCadernos] = useState<Caderno[]>([])
  const [texto, setTexto] = useState('')
  const [planos, setPlanos] = useState<Plano[] | null>(null)
  const [existentes, setExistentes] = useState<Record<string, Set<string>>>({})
  const [copiado, setCopiado] = useState(false)
  const [verPedido, setVerPedido] = useState(false)
  const [criando, setCriando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [feito, setFeito] = useState<{ cadernos: number; etapas: number; puladas: number; primeiro?: { cadernoId: string; etapa: string } } | null>(null)

  useEffect(() => {
    repo.listarCadernos().then(setCadernos, (e: Error) => setErro(e.message))
  }, [])

  const leitura = useMemo(() => (texto.trim() ? lerResposta(texto) : null), [texto])

  // nova leitura válida → monta o plano, casando nomes iguais com cadernos que já existem
  useEffect(() => {
    if (!leitura?.ok) return setPlanos(null)
    const porNome = new Map(cadernos.map((c) => [chave(c.nome), c.id]))
    setPlanos(leitura.modulos.map((m) => ({ ...m, incluir: true, destino: porNome.get(chave(m.nome)) ?? NOVO, aberto: false })))
  }, [leitura, cadernos])

  // etapas que já existem nos cadernos de destino, pra não duplicar
  useEffect(() => {
    const ids = [...new Set((planos ?? []).map((p) => p.destino).filter((d) => d !== NOVO && !existentes[d]))]
    if (!ids.length) return
    Promise.all(ids.map((id) => repo.listarEtapas(id).then((es) => [id, new Set(es.map((e) => chave(e.titulo)))] as const))).then(
      (pares) => setExistentes((x) => ({ ...x, ...Object.fromEntries(pares) })),
      () => {},
    )
  }, [planos, existentes])

  const novasDe = (p: Plano) => (p.destino === NOVO ? p.etapas : p.etapas.filter((e) => !existentes[p.destino]?.has(chave(e))))
  const incluidos = (planos ?? []).filter((p) => p.incluir)
  const totalNovas = incluidos.reduce((a, p) => a + novasDe(p).length, 0)
  const totalPuladas = incluidos.reduce((a, p) => a + p.etapas.length - novasDe(p).length, 0)
  const cadernosNovos = incluidos.filter((p) => p.destino === NOVO).length
  const mudar = (i: number, d: Partial<Plano>) => setPlanos((ps) => ps!.map((p, j) => (j === i ? { ...p, ...d } : p)))

  async function copiar() {
    try {
      await navigator.clipboard.writeText(PEDIDO_TRILHA)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      setVerPedido(true)
    }
  }

  async function criar() {
    setCriando(true)
    setErro(null)
    try {
      let primeiro: { cadernoId: string; etapa: string } | undefined
      let n = 0
      for (const [i, p] of incluidos.entries()) {
        const novas = novasDe(p)
        const id = p.destino === NOVO ? (await repo.criarCaderno(p.nome, RODIZIO[i % RODIZIO.length])).id : p.destino
        await repo.criarEtapas(id, novas)
        if (!primeiro && novas[0]) primeiro = { cadernoId: id, etapa: novas[0] }
        n += novas.length
      }
      setFeito({ cadernos: cadernosNovos, etapas: n, puladas: totalPuladas, primeiro })
    } catch (e) {
      setErro(`Parei no meio: ${(e as Error).message}. O que já foi criado ficou salvo; dá pra importar de novo que as etapas repetidas são puladas.`)
    }
    setCriando(false)
  }

  if (feito) {
    return (
      <Layout estreito>
        <section className="card done rise">
          <span className="brand-mark" aria-hidden="true">¶ · ¶ · ¶</span>
          <h1 className="h2">Trilha criada.</h1>
          <p className="muted">
            {feito.cadernos ? `${plural(feito.cadernos, 'caderno novo', 'cadernos novos')} e ` : ''}
            {plural(feito.etapas, 'etapa', 'etapas')}.
            {feito.puladas ? ` ${plural(feito.puladas, 'repetida foi pulada', 'repetidas foram puladas')}.` : ''}
          </p>
          {feito.primeiro && (
            <Link to={`/c/${feito.primeiro.cadernoId}?aba=trilha`} className="btn primary">Ver a trilha ›</Link>
          )}
          <Link to="/cadernos" className="muted" style={{ fontSize: 14 }}>Ir pros cadernos</Link>
        </section>
      </Layout>
    )
  }

  return (
    <Layout>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0, flex: '1 1 420px' }}>
          <Link to="/cadernos" className="btn text" style={{ alignSelf: 'flex-start', marginLeft: -12 }}>‹ Cadernos</Link>
          <h1 className="h1">Transforme um cronograma em trilha</h1>
          <p className="muted">Cada módulo vira um caderno; cada aula, leitura ou exercício vira uma etapa.</p>
        </div>
        <ol className="steps" aria-label="Etapas">
          <li>(01) pedir</li>
          <li aria-hidden="true">──</li>
          <li aria-current={!planos ? 'step' : undefined}>(02) colar</li>
          <li aria-hidden="true">──</li>
          <li aria-current={planos ? 'step' : undefined}>(03) conferir</li>
        </ol>
      </div>

      <div className="importar">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 20 }}>
            <span className="eyebrow">(01) pedir</span>
            <p style={{ fontSize: 15, lineHeight: 1.5 }}>Copie o pedido e mande pro Claude junto com o cronograma: texto, PDF ou foto.</p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <button type="button" className="btn small" onClick={copiar}>{copiado ? 'Copiado ✓' : 'Copiar pedido'}</button>
              <button type="button" className="btn text" aria-expanded={verPedido} onClick={() => setVerPedido(!verPedido)}>
                {verPedido ? 'esconder o pedido ▴' : 'ver o pedido ▾'}
              </button>
            </div>
            {verPedido && <pre className="pedido">{PEDIDO_TRILHA}</pre>}
          </section>

          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 20 }}>
            <span className="eyebrow">(02) colar a resposta</span>
            <label htmlFor="resposta" style={{ fontSize: 15, fontWeight: 600 }}>Cole aqui o que o Claude devolveu</label>
            <textarea
              id="resposta"
              name="resposta"
              className="textarea mono"
              rows={6}
              spellCheck={false}
              autoComplete="off"
              aria-invalid={leitura ? !leitura.ok : undefined}
              aria-describedby="leitura"
              placeholder={'{"modulos":[{"nome":"…","etapas":["…"]}]}'}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
            />
            <div id="leitura" aria-live="polite">
              {leitura && !leitura.ok && (
                <div className="aviso" role="alert">
                  <strong>{leitura.erro}</strong>
                  <span>{leitura.dica}</span>
                  <button type="button" className="btn small" style={{ alignSelf: 'flex-start' }} onClick={copiar}>
                    {copiado ? 'Copiado ✓' : 'Copiar o pedido de novo'}
                  </button>
                </div>
              )}
              {leitura?.ok && (
                <p className="ok-line">
                  <span aria-hidden="true" className="meta" style={{ color: 'inherit' }}>[✓]</span>
                  Entendi {plural(leitura.modulos.length, 'módulo', 'módulos')} e{' '}
                  {plural(leitura.modulos.reduce((a, m) => a + m.etapas.length, 0), 'etapa', 'etapas')}.
                </p>
              )}
            </div>
          </section>
        </div>

        <section className={planos ? 'card paper conferir' : 'card conferir locked'} aria-labelledby="t-conf">
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'baseline', flexWrap: 'wrap' }}>
            <h2 id="t-conf" style={{ fontSize: 18, fontWeight: 600 }}>(03) Confira e ajuste</h2>
            {planos && <span className="meta">nada é criado antes do botão</span>}
          </div>

          {!planos ? (
            <div className="trancado">
              <span aria-hidden="true" className="meta">· · ·</span>
              <p>Os módulos aparecem aqui depois que você colar a resposta.</p>
            </div>
          ) : (
            <>
              {leitura?.ok && (leitura.avisos.length > 0 || totalPuladas > 0) && (
                <div className="aviso" role="note">
                  {leitura.avisos.map((a) => <span key={a}>{a}</span>)}
                  {totalPuladas > 0 && <span>{plural(totalPuladas, 'etapa já existia e será pulada', 'etapas já existiam e serão puladas')}.</span>}
                </div>
              )}
              <ul className="modulos">
                {planos.map((p, i) => {
                  const novas = novasDe(p)
                  const cad = cadernos.find((c) => c.id === p.destino)
                  return (
                    <li key={i} className={p.incluir ? 'modulo' : 'modulo off'}>
                      <div className="modulo-head">
                        <input type="checkbox" checked={p.incluir} aria-label={`Importar ${p.nome}`} onChange={(e) => mudar(i, { incluir: e.target.checked })} />
                        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                          <label className="sr-only" htmlFor={`nome-${i}`}>Nome do módulo</label>
                          <input id={`nome-${i}`} className="modulo-nome" value={p.nome} maxLength={60} disabled={!p.incluir} onChange={(e) => mudar(i, { nome: e.target.value })} />
                          {p.incluir && (
                            <div className="modulo-meta">
                              <label htmlFor={`dest-${i}`}>vai pro caderno</label>
                              <span className="dest">
                                {cad && <span className="dot" style={{ background: CORES[cad.cor].hex }} aria-hidden="true" />}
                                <select id={`dest-${i}`} value={p.destino} onChange={(e) => mudar(i, { destino: e.target.value })}>
                                  <option value={NOVO}>+ caderno novo</option>
                                  {cadernos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                                </select>
                              </span>
                              <span className="meta">
                                {p.etapas.length ? plural(novas.length, 'etapa nova', 'etapas novas') : 'sem etapas ainda'}
                                {p.etapas.length - novas.length > 0 ? ` · ${numero(p.etapas.length - novas.length)} ${p.etapas.length - novas.length === 1 ? 'já existe' : 'já existem'}` : ''}
                              </span>
                            </div>
                          )}
                        </div>
                        {p.incluir && p.etapas.length > 0 && (
                          <button type="button" className="btn text" style={{ flexShrink: 0 }} aria-expanded={p.aberto} onClick={() => mudar(i, { aberto: !p.aberto })}>
                            {p.aberto ? 'ocultar ▴' : 'ver etapas ▾'}
                          </button>
                        )}
                      </div>
                      {p.incluir && p.aberto && (
                        <ol className="modulo-etapas">
                          {p.etapas.map((e, k) => {
                            const repetida = !novas.includes(e)
                            return (
                              <li key={k} className={repetida ? 'rep' : undefined}>
                                <span className="meta">{String(k + 1).padStart(2, '0')}</span>
                                <span style={{ overflowWrap: 'anywhere' }}>{e}{repetida ? ' · já existe' : ''}</span>
                              </li>
                            )
                          })}
                        </ol>
                      )}
                    </li>
                  )
                })}
              </ul>
              {erro && <p className="error" role="alert">{erro}</p>}
              <div className="foot-line">
                <span className="meta">
                  {plural(incluidos.length, 'módulo', 'módulos')} · {plural(cadernosNovos, 'caderno novo', 'cadernos novos')} · {plural(totalNovas, 'etapa nova', 'etapas novas')}
                </span>
                <button type="button" className="btn primary" disabled={criando || !incluidos.length || incluidos.some((p) => !p.nome.trim())} onClick={criar}>
                  {criando ? 'Criando…' : 'Criar trilha ›'}
                </button>
              </div>
            </>
          )}
        </section>
      </div>
    </Layout>
  )
}
