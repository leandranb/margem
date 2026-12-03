import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Layout } from '../components/Layout'
import { LIMITE } from '../config'
import { repo } from '../data'
import { CORES, type Caderno, type Cor, type Etapa, type NovaEtapa } from '../data/types'
import { numero, plural } from '../lib/format'
import { chave, lerResposta, PEDIDO_TRILHA, type ModuloLido } from '../lib/trilha'

const NOVO = '__novo__'
const PENDENTE = 'Definir as etapas desta disciplina'
const RODIZIO: Cor[] = ['verde', 'azul', 'lilas', 'ocre', 'grafite']
type Modo = 'um' | 'varios'

interface Plano extends ModuloLido {
  incluir: boolean
  destino: string // modo "varios": id do caderno ou NOVO
  aberto: boolean
}

const chaveEtapa = (secao: string | null, titulo: string) => `${chave(secao ?? '')}|${chave(titulo)}`

export function Importar() {
  const [params] = useSearchParams()
  const pedido = params.get('caderno')
  const [cadernos, setCadernos] = useState<Caderno[]>([])
  const [texto, setTexto] = useState('')
  const [planos, setPlanos] = useState<Plano[] | null>(null)
  const [modo, setModo] = useState<Modo>(pedido ? 'um' : 'varios')
  const [alvo, setAlvo] = useState<string>(pedido ?? NOVO)
  const [nomeNovo, setNomeNovo] = useState('')
  const [resumo, setResumo] = useState('')
  const [substituir, setSubstituir] = useState(false)
  const [emLote, setEmLote] = useState<string>(NOVO)
  const [existentes, setExistentes] = useState<Record<string, Etapa[]>>({})
  const [copiado, setCopiado] = useState(false)
  const [verPedido, setVerPedido] = useState(false)
  const [criando, setCriando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [feito, setFeito] = useState<{ cadernoId?: string; cadernos: number; etapas: number; puladas: number; apagadas: number } | null>(null)

  useEffect(() => {
    repo.listarCadernos().then((cs) => {
      setCadernos(cs)
      if (!pedido && cs[0]) setAlvo(cs[0].id)
    }, (e: Error) => setErro(e.message))
  }, [pedido])

  const leitura = useMemo(() => (texto.trim() ? lerResposta(texto) : null), [texto])

  useEffect(() => {
    if (!leitura?.ok) return setPlanos(null)
    const porNome = new Map(cadernos.map((c) => [chave(c.nome), c.id]))
    setPlanos(leitura.modulos.map((m) => ({ ...m, incluir: true, destino: porNome.get(chave(m.nome)) ?? NOVO, aberto: false })))
    setResumo(leitura.resumo ?? '')
  }, [leitura, cadernos])

  const destinos = useMemo(
    () => [...new Set(modo === 'um' ? [alvo] : (planos ?? []).filter((p) => p.incluir).map((p) => p.destino))].filter((d) => d !== NOVO),
    [modo, alvo, planos],
  )
  useEffect(() => {
    const faltam = destinos.filter((d) => !existentes[d])
    if (!faltam.length) return
    Promise.all(faltam.map((id) => repo.listarEtapas(id).then((es) => [id, es] as const))).then(
      (pares) => setExistentes((x) => ({ ...x, ...Object.fromEntries(pares) })),
      () => {},
    )
  }, [destinos, existentes])

  const incluidos = (planos ?? []).filter((p) => p.incluir)
  const destinoDe = (p: Plano) => (modo === 'um' ? alvo : p.destino)
  /** No modo "um caderno só", cada disciplina vira seção; no "vários", só quando entra num caderno que já existe. */
  const secaoDe = (p: Plano) => (modo === 'um' || p.destino !== NOVO ? p.nome.trim() || null : null)
  const jaTem = (cadernoId: string) =>
    modo === 'um' && substituir ? new Set<string>() : new Set((existentes[cadernoId] ?? []).map((e) => chaveEtapa(e.secao, e.titulo)))
  const novasDe = (p: Plano): NovaEtapa[] => {
    const d = destinoDe(p)
    const tem = d === NOVO ? new Set<string>() : jaTem(d)
    // disciplina sem etapas ganha um lembrete, senão ela não apareceria na trilha
    const titulos = p.etapas.length ? p.etapas : [PENDENTE]
    return titulos.map((titulo) => ({ titulo, secao: secaoDe(p) })).filter((e) => !tem.has(chaveEtapa(e.secao, e.titulo)))
  }
  const totalNovas = incluidos.reduce((a, p) => a + novasDe(p).length, 0)
  const totalPuladas = incluidos.reduce((a, p) => a + Math.max(0, (p.etapas.length || 1) - novasDe(p).length), 0)
  const cadernosNovos = modo === 'um' ? (alvo === NOVO ? 1 : 0) : incluidos.filter((p) => p.destino === NOVO).length
  const atuais = modo === 'um' && alvo !== NOVO ? (existentes[alvo] ?? []) : []
  const cadAlvo = cadernos.find((c) => c.id === alvo)
  const mudar = (i: number, d: Partial<Plano>) => setPlanos((ps) => ps!.map((p, j) => (j === i ? { ...p, ...d } : p)))
  const todosMarcados = incluidos.length === (planos?.length ?? 0)
  const pronto = incluidos.length > 0 && incluidos.every((p) => p.nome.trim()) && (modo === 'varios' || alvo !== NOVO || nomeNovo.trim())
  // resumo: entra no caderno novo; num caderno que já existe, só se ele não tiver um ou se a trilha for substituída
  const usaResumo = modo === 'um' && resumo.trim() && (alvo === NOVO || !cadAlvo?.resumo || substituir)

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
      if (modo === 'um') {
        const id = alvo === NOVO ? (await repo.criarCaderno(nomeNovo.trim(), 'verde')).id : alvo
        if (usaResumo) await repo.editarCaderno(id, { resumo: resumo.trim() })
        const apagadas = substituir ? atuais.length : 0
        if (apagadas) await repo.salvarTrilha(id, [], atuais.map((e) => e.id))
        const itens = incluidos.flatMap(novasDe)
        await repo.criarEtapas(id, itens)
        setFeito({ cadernoId: id, cadernos: cadernosNovos, etapas: itens.length, puladas: totalPuladas, apagadas })
      } else {
        let primeiro: string | undefined
        let n = 0
        for (const [i, p] of incluidos.entries()) {
          const itens = novasDe(p)
          let id = p.destino
          if (p.destino === NOVO) {
            id = (await repo.criarCaderno(p.nome, RODIZIO[i % RODIZIO.length])).id
            if (p.resumo) await repo.editarCaderno(id, { resumo: p.resumo })
          }
          await repo.criarEtapas(id, itens)
          primeiro ??= id
          n += itens.length
        }
        setFeito({ cadernoId: primeiro, cadernos: cadernosNovos, etapas: n, puladas: totalPuladas, apagadas: 0 })
      }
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
            {feito.apagadas ? ` A trilha antiga (${plural(feito.apagadas, 'etapa', 'etapas')}) foi substituída.` : ''}
            {feito.puladas ? ` ${plural(feito.puladas, 'repetida foi pulada', 'repetidas foram puladas')}.` : ''}
          </p>
          {feito.cadernoId && <Link to={`/c/${feito.cadernoId}?aba=trilha`} className="btn primary">Ver a trilha ›</Link>}
          <Link to="/cadernos" className="muted" style={{ fontSize: 14 }}>Ir pros cadernos</Link>
        </section>
      </Layout>
    )
  }

  return (
    <Layout>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0, flex: '1 1 420px' }}>
          <Link to={pedido ? `/c/${pedido}?aba=trilha` : '/cadernos'} className="btn text" style={{ alignSelf: 'flex-start', marginLeft: -12, maxWidth: '100%' }}>
            <span className="clip">‹ {pedido && cadAlvo ? cadAlvo.nome : 'Cadernos'}</span>
          </Link>
          <h1 className="h1">Transforme um cronograma em trilha</h1>
          <p className="muted">Cada disciplina vira uma seção da trilha; cada aula, leitura ou exercício vira uma etapa.</p>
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
              placeholder={'{"resumo":"…","modulos":[{"nome":"…","etapas":["…"]}]}'}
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
                  Entendi {plural(leitura.modulos.length, 'disciplina', 'disciplinas')} e{' '}
                  {plural(leitura.modulos.reduce((a, m) => a + m.etapas.length, 0), 'etapa', 'etapas')}.
                </p>
              )}
            </div>
          </section>
        </div>

        <section className={planos ? 'card paper conferir' : 'card conferir locked'} aria-labelledby="t-conf">
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'baseline', flexWrap: 'wrap' }}>
            <h2 id="t-conf" style={{ fontSize: 18, fontWeight: 600 }}>(03) Confira e escolha onde entra</h2>
            {planos && <span className="meta">nada é criado antes do botão</span>}
          </div>

          {!planos ? (
            <div className="trancado">
              <span aria-hidden="true" className="meta">· · ·</span>
              <p>As disciplinas aparecem aqui depois que você colar a resposta.</p>
            </div>
          ) : (
            <>
              <fieldset className="destino">
                <legend className="label">Onde a trilha entra?</legend>
                <label className={modo === 'um' ? 'opcao on' : 'opcao'}>
                  <input type="radio" name="modo" checked={modo === 'um'} onChange={() => setModo('um')} />
                  <span>
                    <strong>Tudo num caderno só</strong>
                    <span className="hint">cada disciplina vira uma seção da trilha</span>
                  </span>
                </label>
                <label className={modo === 'varios' ? 'opcao on' : 'opcao'}>
                  <input type="radio" name="modo" checked={modo === 'varios'} onChange={() => setModo('varios')} />
                  <span>
                    <strong>Um caderno por disciplina</strong>
                    <span className="hint">dá pra mandar várias pro mesmo caderno</span>
                  </span>
                </label>
              </fieldset>

              {modo === 'um' && (
                <div className="alvo">
                  <label htmlFor="alvo" className="label">Caderno</label>
                  <select id="alvo" className="input" value={alvo} onChange={(e) => { setAlvo(e.target.value); setSubstituir(false) }}>
                    <option value={NOVO}>+ caderno novo</option>
                    {cadernos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                  </select>
                  {alvo === NOVO && (
                    <input
                      aria-label="Nome do caderno novo"
                      className="input"
                      maxLength={LIMITE.nomeCaderno}
                      placeholder="Nome do caderno, ex.: Pós UX · PUCRS"
                      value={nomeNovo}
                      onChange={(e) => setNomeNovo(e.target.value)}
                    />
                  )}
                  {atuais.length > 0 && (
                    <label className="substituir">
                      <input type="checkbox" checked={substituir} onChange={(e) => setSubstituir(e.target.checked)} />
                      <span>
                        Substituir a trilha atual deste caderno ({plural(atuais.length, 'etapa', 'etapas')}
                        {atuais.some((e) => e.feita) ? `, ${numero(atuais.filter((e) => e.feita).length)} feitas` : ''})
                        <span className="hint" style={{ display: 'block' }}>
                          {substituir ? 'A trilha atual será apagada. Notas, cartões e sessões continuam.' : 'Sem marcar, as novas etapas entram no fim e as repetidas são puladas.'}
                        </span>
                      </span>
                    </label>
                  )}
                  {leitura?.ok && leitura.resumo !== null && (
                    <div className="field">
                      <label htmlFor="resumo" className="label">
                        Resumo do caderno{' '}
                        <span className="hint">
                          {usaResumo ? '· vai aparecer no topo do caderno' : cadAlvo?.resumo ? '· o caderno já tem um resumo; mantido' : ''}
                        </span>
                      </label>
                      <textarea id="resumo" className="textarea" rows={3} maxLength={LIMITE.resumo} value={resumo} onChange={(e) => setResumo(e.target.value)} />
                    </div>
                  )}
                </div>
              )}

              {leitura?.ok && (leitura.avisos.length > 0 || totalPuladas > 0) && (
                <div className="aviso" role="note">
                  {leitura.avisos.map((a) => <span key={a}>{a}</span>)}
                  {totalPuladas > 0 && <span>{plural(totalPuladas, 'etapa já existia e será pulada', 'etapas já existiam e serão puladas')}.</span>}
                </div>
              )}

              <div className="lote">
                <label className="lote-todos">
                  <input type="checkbox" checked={todosMarcados} onChange={(e) => setPlanos((ps) => ps!.map((p) => ({ ...p, incluir: e.target.checked })))} />
                  {numero(incluidos.length)} de {plural(planos.length, 'disciplina marcada', 'disciplinas marcadas')}
                </label>
                {modo === 'varios' && incluidos.length > 0 && (
                  <span className="lote-acao">
                    <label htmlFor="lote" className="hint">marcadas →</label>
                    <select id="lote" value={emLote} onChange={(e) => setEmLote(e.target.value)}>
                      <option value={NOVO}>um caderno novo cada</option>
                      {cadernos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                    </select>
                    <button type="button" className="btn small" onClick={() => setPlanos((ps) => ps!.map((p) => (p.incluir ? { ...p, destino: emLote } : p)))}>
                      Aplicar
                    </button>
                  </span>
                )}
              </div>

              <ul className="modulos">
                {planos.map((p, i) => {
                  const novas = novasDe(p)
                  const cad = cadernos.find((c) => c.id === p.destino)
                  const novasSet = new Set(novas.map((e) => e.titulo))
                  return (
                    <li key={i} className={p.incluir ? 'modulo' : 'modulo off'}>
                      <div className="modulo-head">
                        <input type="checkbox" checked={p.incluir} aria-label={`Importar ${p.nome}`} onChange={(e) => mudar(i, { incluir: e.target.checked })} />
                        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                          <label className="sr-only" htmlFor={`nome-${i}`}>Nome da disciplina</label>
                          <input id={`nome-${i}`} className="modulo-nome" value={p.nome} maxLength={LIMITE.nomeCaderno} disabled={!p.incluir} onChange={(e) => mudar(i, { nome: e.target.value })} />
                          {p.incluir && p.resumo && modo === 'varios' && p.destino === NOVO && <span className="hint clamp2">{p.resumo}</span>}
                          {p.incluir && (
                            <div className="modulo-meta">
                              {modo === 'varios' && (
                                <>
                                  <label htmlFor={`dest-${i}`}>vai pro caderno</label>
                                  <span className="dest">
                                    {cad && <span className="dot" style={{ background: CORES[cad.cor].hex }} aria-hidden="true" />}
                                    <select id={`dest-${i}`} value={p.destino} onChange={(e) => mudar(i, { destino: e.target.value })}>
                                      <option value={NOVO}>+ caderno novo</option>
                                      {cadernos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                                    </select>
                                  </span>
                                </>
                              )}
                              <span className="meta">
                                {p.etapas.length ? plural(novas.length, 'etapa nova', 'etapas novas') : 'sem etapas ainda · entra um lembrete pra definir'}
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
                          {p.etapas.map((e, k) => (
                            <li key={k} className={novasSet.has(e) ? undefined : 'rep'}>
                              <span className="meta">{String(k + 1).padStart(2, '0')}</span>
                              <span style={{ overflowWrap: 'anywhere' }}>{e}{novasSet.has(e) ? '' : ' · já existe'}</span>
                            </li>
                          ))}
                        </ol>
                      )}
                    </li>
                  )
                })}
              </ul>
              {erro && <p className="error" role="alert">{erro}</p>}
              <div className="foot-line">
                <span className="meta">
                  {plural(incluidos.length, 'disciplina', 'disciplinas')} · {plural(cadernosNovos, 'caderno novo', 'cadernos novos')} · {plural(totalNovas, 'etapa nova', 'etapas novas')}
                  {modo === 'um' && substituir && atuais.length ? ` · substitui ${numero(atuais.length)}` : ''}
                </span>
                <button type="button" className="btn primary" disabled={criando || !pronto} onClick={criar}>
                  {criando ? 'Criando…' : modo === 'um' && substituir && atuais.length ? 'Substituir trilha ›' : 'Criar trilha ›'}
                </button>
              </div>
            </>
          )}
        </section>
      </div>
    </Layout>
  )
}
