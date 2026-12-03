import { useMemo, useState, type DragEvent, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { LIMITE } from '../config'
import { repo } from '../data'
import type { Etapa } from '../data/types'
import { numero, plural } from '../lib/format'

interface Grupo {
  secao: string | null
  etapas: Etapa[]
}

/** Agrupa etapas consecutivas da mesma seção, mantendo a ordem da trilha. */
function agrupar(etapas: Etapa[]): Grupo[] {
  const out: Grupo[] = []
  for (const e of etapas) {
    const ult = out[out.length - 1]
    if (ult && (ult.secao ?? '') === (e.secao ?? '')) ult.etapas.push(e)
    else out.push({ secao: e.secao, etapas: [e] })
  }
  return out
}

const barra = (feitas: number, total: number, n = 24) => {
  const c = total ? Math.round((feitas / total) * n) : 0
  return '■'.repeat(c) + '□'.repeat(n - c)
}

/** Aba Trilha do caderno: disciplinas em acordeão, próxima etapa em destaque, modo de edição. */
export function Trilha({ cadernoId, etapas, onMudou }: { cadernoId: string; etapas: Etapa[]; onMudou: (es: Etapa[]) => void }) {
  const [editando, setEditando] = useState(false)
  if (editando) {
    return (
      <EditorTrilha
        cadernoId={cadernoId}
        etapas={etapas}
        onFim={(novas) => {
          if (novas) onMudou(novas)
          setEditando(false)
        }}
      />
    )
  }
  return <VerTrilha cadernoId={cadernoId} etapas={etapas} onMudou={onMudou} onEditar={() => setEditando(true)} />
}

function VerTrilha({ cadernoId, etapas, onMudou, onEditar }: { cadernoId: string; etapas: Etapa[]; onMudou: (es: Etapa[]) => void; onEditar: () => void }) {
  const [nova, setNova] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const grupos = useMemo(() => agrupar(etapas), [etapas])
  const proxima = etapas.find((e) => !e.feita)
  const feitas = etapas.filter((e) => e.feita).length
  const idxAtual = Math.max(0, grupos.findIndex((g) => g.etapas.some((e) => e.id === proxima?.id)))
  const [abertas, setAbertas] = useState<Set<number>>(() => new Set([idxAtual]))
  const alternar = (i: number) =>
    setAbertas((s) => {
      const n = new Set(s)
      if (n.has(i)) n.delete(i)
      else n.add(i)
      return n
    })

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
      // entra no fim, na mesma disciplina da última etapa
      await repo.criarEtapas(cadernoId, [{ titulo: t, secao: etapas[etapas.length - 1]?.secao ?? null }])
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
    <>
      <label htmlFor="nova-etapa" className="sr-only">Nova etapa</label>
      <input
        id="nova-etapa"
        name="etapa"
        autoComplete="off"
        className="input nova-etapa"
        maxLength={LIMITE.intencao}
        placeholder="+ Adicionar etapa no fim (enter salva)"
        value={nova}
        onChange={(e) => setNova(e.target.value)}
        onKeyDown={teclas}
      />
    </>
  )

  if (!etapas.length) {
    return (
      <div className="empty">
        <p>Este caderno ainda não tem trilha.</p>
        <p className="hint">Importe de um cronograma ou adicione etapas uma a uma.</p>
        <Link to={`/importar?caderno=${cadernoId}`} className="btn quiet small">Importar trilha pra este caderno</Link>
        <div style={{ width: '100%', maxWidth: 420 }}>{campo}</div>
        {erro && <p className="error" role="alert">{erro}</p>}
      </div>
    )
  }

  const posicao = proxima ? etapas.indexOf(proxima) + 1 : 0
  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }} aria-label="Trilha">
      <div className="trilha-topo">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
          <span aria-hidden="true" className="meta" style={{ color: 'var(--accent-ink)', fontSize: 13 }}>{barra(feitas, etapas.length)}</span>
          <span className="meta">
            {numero(feitas)} de {plural(etapas.length, 'etapa', 'etapas')}
            {grupos.length > 1 ? ` · ${plural(grupos.length, 'disciplina', 'disciplinas')}` : ''}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          <Link to={`/importar?caderno=${cadernoId}`} className="btn text">Importar</Link>
          <button type="button" className="btn small" onClick={onEditar}>Editar trilha</button>
        </div>
      </div>

      {!proxima && (
        <div className="done" style={{ padding: 16 }}>
          <p style={{ fontWeight: 600 }}>Trilha completa: {numero(feitas)} de {numero(etapas.length)}.</p>
          <p className="hint">Os cartões continuam voltando na revisão.</p>
        </div>
      )}

      <div className="grupos">
        {grupos.map((g, i) => {
          const f = g.etapas.filter((e) => e.feita).length
          const aberto = abertas.has(i) || grupos.length === 1
          const atual = i === idxAtual && !!proxima
          return (
            <section key={`${i}-${g.etapas[0].id}`} className={atual ? 'grupo atual' : 'grupo'}>
              {grupos.length > 1 && (
                <button type="button" className="grupo-head" aria-expanded={aberto} onClick={() => alternar(i)}>
                  <span aria-hidden="true" className="meta grupo-seta">{aberto ? '▾' : '▸'}</span>
                  <span className="grupo-nome">{g.secao ?? 'Sem disciplina'}</span>
                  <span className="meta grupo-conta">{f === g.etapas.length ? '✓ ' : ''}{numero(f)}/{numero(g.etapas.length)}</span>
                </button>
              )}
              {aberto && (
                <ol className="etapas">
                  {g.etapas.map((e) => {
                    const ehProxima = e.id === proxima?.id
                    return (
                      <li key={e.id} className={e.feita ? 'etapa feita' : ehProxima ? 'etapa proxima' : 'etapa'}>
                        <input
                          type="checkbox"
                          checked={e.feita}
                          aria-label={e.feita ? `Desmarcar ${e.titulo}` : `Marcar ${e.titulo} como feita`}
                          onChange={() => marcar(e, !e.feita)}
                        />
                        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                          {ehProxima && <span className="proxima-label">Próxima · etapa {numero(posicao)} de {numero(etapas.length)}</span>}
                          <span className="etapa-titulo">{e.titulo}</span>
                        </span>
                        {!e.feita && (
                          <Link to={`/sessao/nova?caderno=${cadernoId}&etapa=${e.id}`} className={ehProxima ? 'btn dark small' : 'btn text'} style={{ flexShrink: 0 }}>
                            Estudar{ehProxima ? ' ›' : ''}
                          </Link>
                        )}
                      </li>
                    )
                  })}
                </ol>
              )}
            </section>
          )
        })}
      </div>
      {campo}
      {erro && <p className="error" role="alert">{erro}</p>}
    </section>
  )
}

/** Modo de edição: tudo local até "Salvar". Renomear, mover, reordenar, apagar, em lote. */
function EditorTrilha({ cadernoId, etapas, onFim }: { cadernoId: string; etapas: Etapa[]; onFim: (novas?: Etapa[]) => void }) {
  const [lista, setLista] = useState<Etapa[]>(() => etapas.map((e) => ({ ...e })))
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [destinoLote, setDestinoLote] = useState(etapas[0]?.secao ?? '')
  const [novaSecao, setNovaSecao] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [confirmarSair, setConfirmarSair] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const grupos = useMemo(() => agrupar(lista), [lista])
  const secoes = useMemo(() => [...new Set(lista.map((e) => e.secao ?? ''))], [lista])
  const apagadas = etapas.filter((e) => !lista.some((x) => x.id === e.id))
  const alterado =
    apagadas.length > 0 ||
    lista.some((e, i) => {
      const o = etapas[i]
      return !o || o.id !== e.id || o.titulo !== e.titulo || (o.secao ?? '') !== (e.secao ?? '')
    })

  const mover = (i: number, d: -1 | 1) =>
    setLista((l) => {
      const j = i + d
      if (j < 0 || j >= l.length) return l
      const n = [...l]
      // na borda de uma disciplina, a etapa passa pra disciplina vizinha em vez de trocar de lugar
      if ((n[i].secao ?? '') !== (n[j].secao ?? '')) {
        n[i] = { ...n[i], secao: n[j].secao }
        return n
      }
      ;[n[i], n[j]] = [n[j], n[i]]
      return n
    })
  // arrastar com o mouse: a etapa cai antes/depois da linha de destino e adota a disciplina dela
  const [arrastando, setArrastando] = useState<string | null>(null)
  const [alvo, setAlvo] = useState<{ id: string; depois: boolean } | null>(null)
  const soltar = (destinoId: string, depois: boolean, secaoDestino?: string | null) => {
    const origem = arrastando
    setArrastando(null)
    setAlvo(null)
    if (!origem || origem === destinoId) return
    setLista((l) => {
      const item = l.find((e) => e.id === origem)
      if (!item) return l
      const resto = l.filter((e) => e.id !== origem)
      const ref = resto.findIndex((e) => e.id === destinoId)
      if (ref < 0) return l
      const secao = secaoDestino !== undefined ? secaoDestino : resto[ref].secao
      const pos = depois ? ref + 1 : ref
      return [...resto.slice(0, pos), { ...item, secao }, ...resto.slice(pos)]
    })
  }
  const sobre = (e: DragEvent<HTMLElement>, id: string) => {
    if (!arrastando) return
    e.preventDefault()
    const r = e.currentTarget.getBoundingClientRect()
    const depois = e.clientY > r.top + r.height / 2
    if (alvo?.id !== id || alvo.depois !== depois) setAlvo({ id, depois })
  }

  const moverGrupo = (gi: number, d: -1 | 1) => {
    const alvo = gi + d
    if (alvo < 0 || alvo >= grupos.length) return
    const gs = [...grupos]
    ;[gs[gi], gs[alvo]] = [gs[alvo], gs[gi]]
    setLista(gs.flatMap((g) => g.etapas))
  }
  const renomearGrupo = (g: Grupo, nome: string) => {
    const ids = new Set(g.etapas.map((e) => e.id))
    setLista((l) => l.map((e) => (ids.has(e.id) ? { ...e, secao: nome || null } : e)))
  }
  const apagarIds = (ids: Set<string>) => {
    setLista((l) => l.filter((e) => !ids.has(e.id)))
    setSel(new Set())
  }
  const alternarSel = (id: string) =>
    setSel((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  function moverSelecionadas() {
    if (!sel.size) return
    const secao = destinoLote === '__nova__' ? novaSecao.trim() || null : destinoLote || null
    if (destinoLote === '__nova__' && !secao) return setErro('Dê um nome pra disciplina nova.')
    setErro(null)
    const movidas = lista.filter((e) => sel.has(e.id)).map((e) => ({ ...e, secao }))
    const resto = lista.filter((e) => !sel.has(e.id))
    let pos = -1
    resto.forEach((e, i) => {
      if ((e.secao ?? '') === (secao ?? '')) pos = i
    })
    setLista(pos < 0 ? [...resto, ...movidas] : [...resto.slice(0, pos + 1), ...movidas, ...resto.slice(pos + 1)])
    setSel(new Set())
    setNovaSecao('')
  }

  async function salvar() {
    if (lista.some((e) => !e.titulo.trim())) return setErro('Tem etapa sem título. Escreva um ou apague a etapa.')
    setSalvando(true)
    setErro(null)
    try {
      await repo.salvarTrilha(cadernoId, lista, apagadas.map((e) => e.id))
      onFim(await repo.listarEtapas(cadernoId))
    } catch (e) {
      setErro((e as Error).message)
      setSalvando(false)
    }
  }

  return (
    <section className="card paper editor" aria-label="Editar trilha">
      <div className="trilha-topo">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <h2 style={{ fontSize: 18, fontWeight: 600 }}>Editando a trilha</h2>
          <span className="meta">
            {plural(lista.length, 'etapa', 'etapas')}
            {apagadas.length ? ` · ${plural(apagadas.length, 'será apagada', 'serão apagadas')}` : ''}
            {alterado ? ' · alterações não salvas' : ''}
          </span>
        </div>
        {confirmarSair ? (
          <div className="confirm" role="group" aria-label="Descartar alterações?">
            <span>Descartar as alterações?</span>
            <button type="button" className="btn dark small" onClick={() => onFim()}>Descartar</button>
            <button type="button" className="btn text" onClick={() => setConfirmarSair(false)}>Continuar editando</button>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn text" onClick={() => (alterado ? setConfirmarSair(true) : onFim())}>Cancelar</button>
            <button type="button" className="btn primary small" disabled={!alterado || salvando} onClick={salvar}>
              {salvando ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        )}
      </div>

      {sel.size > 0 && (
        <div className="lote fixo" role="toolbar" aria-label="Ações com as etapas selecionadas">
          <span className="lote-todos">{plural(sel.size, 'selecionada', 'selecionadas')}</span>
          <span className="lote-acao">
            <label htmlFor="mover-pra" className="hint">mover pra</label>
            <select id="mover-pra" value={destinoLote} onChange={(e) => setDestinoLote(e.target.value)}>
              {secoes.map((s) => <option key={s} value={s}>{s || 'Sem disciplina'}</option>)}
              <option value="__nova__">+ disciplina nova…</option>
            </select>
            {destinoLote === '__nova__' && (
              <input aria-label="Nome da disciplina nova" className="input lote-input" maxLength={LIMITE.secao} value={novaSecao} onChange={(e) => setNovaSecao(e.target.value)} />
            )}
            <button type="button" className="btn small" onClick={moverSelecionadas}>Mover</button>
            <button type="button" className="btn text danger-text" onClick={() => apagarIds(sel)}>Apagar</button>
            <button type="button" className="btn text" onClick={() => setSel(new Set())}>Limpar</button>
          </span>
        </div>
      )}

      <div className="grupos">
        {grupos.map((g, gi) => (
          <section key={`${gi}-${g.etapas[0].id}`} className="grupo ed">
            <div
              className={alvo?.id === `g:${gi}` ? 'grupo-ed-head drop-dentro' : 'grupo-ed-head'}
              onDragOver={(ev) => {
                if (!arrastando) return
                ev.preventDefault()
                if (alvo?.id !== `g:${gi}`) setAlvo({ id: `g:${gi}`, depois: false })
              }}
              onDrop={(ev) => {
                ev.preventDefault()
                soltar(g.etapas[0].id, false, g.secao)
              }}
            >
              <input
                type="checkbox"
                aria-label={`Selecionar todas de ${g.secao ?? 'Sem disciplina'}`}
                checked={g.etapas.every((e) => sel.has(e.id))}
                onChange={(ev) =>
                  setSel((s) => {
                    const n = new Set(s)
                    g.etapas.forEach((e) => (ev.target.checked ? n.add(e.id) : n.delete(e.id)))
                    return n
                  })
                }
              />
              <label className="sr-only" htmlFor={`sec-${gi}`}>Nome da disciplina</label>
              <input id={`sec-${gi}`} className="grupo-input" maxLength={LIMITE.secao} placeholder="Sem disciplina" value={g.secao ?? ''} onChange={(e) => renomearGrupo(g, e.target.value)} />
              <span className="meta">{numero(g.etapas.length)}</span>
              <span className="ordem">
                <button type="button" className="btn text icon" aria-label="Subir disciplina" disabled={gi === 0} onClick={() => moverGrupo(gi, -1)}>↑</button>
                <button type="button" className="btn text icon" aria-label="Descer disciplina" disabled={gi === grupos.length - 1} onClick={() => moverGrupo(gi, 1)}>↓</button>
                <button type="button" className="btn text icon" aria-label="Apagar disciplina e suas etapas" onClick={() => apagarIds(new Set(g.etapas.map((e) => e.id)))}>×</button>
              </span>
            </div>
            <ol className="etapas">
              {g.etapas.map((e) => {
                const i = lista.indexOf(e)
                return (
                  <li
                    key={e.id}
                    className={[
                      'etapa ed',
                      sel.has(e.id) ? 'sel' : '',
                      arrastando === e.id ? 'arrastando' : '',
                      alvo?.id === e.id ? (alvo.depois ? 'drop-depois' : 'drop-antes') : '',
                    ].join(' ')}
                    onDragOver={(ev) => sobre(ev, e.id)}
                    onDrop={(ev) => {
                      ev.preventDefault()
                      soltar(e.id, alvo?.id === e.id ? alvo.depois : false)
                    }}
                  >
                    <span
                      className="alca"
                      draggable
                      title="Arraste pra mudar a ordem"
                      aria-hidden="true"
                      onDragStart={(ev) => {
                        ev.dataTransfer.effectAllowed = 'move'
                        ev.dataTransfer.setData('text/plain', e.id)
                        setArrastando(e.id)
                      }}
                      onDragEnd={() => {
                        setArrastando(null)
                        setAlvo(null)
                      }}
                    >
                      ⋮⋮
                    </span>
                    <input type="checkbox" checked={sel.has(e.id)} aria-label={`Selecionar ${e.titulo}`} onChange={() => alternarSel(e.id)} />
                    <label className="sr-only" htmlFor={`t-${e.id}`}>Título da etapa</label>
                    <TituloCampo
                      id={`t-${e.id}`}
                      valor={e.titulo}
                      onMudar={(v) => setLista((l) => l.map((x) => (x.id === e.id ? { ...x, titulo: v } : x)))}
                    />
                    {e.feita && <span className="meta" title="feita" aria-label="feita">✓</span>}
                    <span className="ordem">
                      <button type="button" className="btn text icon" aria-label="Subir etapa" disabled={i === 0} onClick={() => mover(i, -1)}>↑</button>
                      <button type="button" className="btn text icon" aria-label="Descer etapa" disabled={i === lista.length - 1} onClick={() => mover(i, 1)}>↓</button>
                      <button type="button" className="btn text icon" aria-label="Apagar etapa" onClick={() => apagarIds(new Set([e.id]))}>×</button>
                    </span>
                  </li>
                )
              })}
            </ol>
          </section>
        ))}
      </div>
      {!lista.length && <p className="muted">Todas as etapas serão apagadas ao salvar.</p>}
      {erro && <p className="error" role="alert">{erro}</p>}
      <p className="hint">Arraste pelo ⋮⋮ ou use ↑↓ pra mudar a ordem; na borda de uma disciplina, a etapa passa pra vizinha. Nada muda até você salvar.</p>
    </section>
  )
}

/** Título da etapa em várias linhas: cresce com o texto, mas Enter não quebra linha. */
function TituloCampo({ id, valor, onMudar }: { id: string; valor: string; onMudar: (v: string) => void }) {
  const ajustar = (el: HTMLTextAreaElement | null) => {
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight + 2}px` // + borda
  }
  return (
    <textarea
      id={id}
      ref={ajustar}
      rows={1}
      className={valor.trim() ? 'etapa-input' : 'etapa-input vazio'}
      maxLength={LIMITE.intencao}
      value={valor}
      onChange={(ev) => {
        onMudar(ev.target.value.replace(/\n/g, ' '))
        ajustar(ev.target)
      }}
      onKeyDown={(ev) => {
        if (ev.key === 'Enter') ev.preventDefault()
      }}
    />
  )
}
