import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Layout } from '../components/Layout'
import { SeletorCor } from '../components/SeletorCor'
import { TextoComLinks } from '../components/TextoComLinks'
import { LIMITE } from '../config'
import { repo } from '../data'
import { CORES, type Caderno as TCaderno, type Cor, type Nota } from '../data/types'
import { numero, plural, quando } from '../lib/format'

const POR_PAGINA = 50

export function Caderno() {
  const { id = '' } = useParams()
  const navegar = useNavigate()
  const [caderno, setCaderno] = useState<TCaderno | null | undefined>(undefined)
  const [notas, setNotas] = useState<Nota[]>([])
  const [total, setTotal] = useState(0)
  const [novas, setNovas] = useState<Set<string>>(new Set())
  const [carregandoMais, setCarregandoMais] = useState(false)
  const [editandoCaderno, setEditandoCaderno] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([repo.buscarCaderno(id), repo.listarNotas(id, 0, POR_PAGINA)]).then(
      ([c, p]) => {
        setCaderno(c)
        setNotas(p.notas)
        setTotal(p.total)
      },
      (e: Error) => setErro(e.message),
    )
  }, [id])

  const carregarMais = async () => {
    setCarregandoMais(true)
    const p = await repo.listarNotas(id, notas.length, POR_PAGINA)
    setNotas([...notas, ...p.notas])
    setTotal(p.total)
    setCarregandoMais(false)
  }

  const adicionar = useCallback((n: Nota) => {
    setNotas((ns) => [n, ...ns])
    setTotal((t) => t + 1)
    setNovas((s) => new Set(s).add(n.id))
  }, [])

  if (erro) {
    return (
      <Layout estreito>
        <p className="error" role="alert">Não deu pra carregar: {erro}</p>
      </Layout>
    )
  }
  if (caderno === undefined) {
    return (
      <Layout estreito>
        <p className="meta" aria-live="polite">carregando…</p>
      </Layout>
    )
  }
  if (caderno === null) {
    return (
      <Layout estreito>
        <div className="empty">
          <p>Esse caderno não existe mais.</p>
          <Link to="/" className="btn quiet small">Voltar pros cadernos</Link>
        </div>
      </Layout>
    )
  }

  return (
    <Layout estreito>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Link to="/" className="btn text" style={{ alignSelf: 'flex-start', marginLeft: -12 }}>‹ Cadernos</Link>
        {editandoCaderno ? (
          <EditarCaderno
            caderno={caderno}
            totalNotas={total}
            onPronto={(dados) => {
              if (dados) setCaderno({ ...caderno, ...dados })
              setEditandoCaderno(false)
            }}
            onApagado={() => navegar('/')}
          />
        ) : (
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, minWidth: 0 }}>
              <span className="dot" style={{ background: CORES[caderno.cor].hex, width: 12, height: 12, marginTop: 14 }} aria-hidden="true" />
              <h1 className="h1">{caderno.nome}</h1>
            </div>
            <button type="button" className="btn text" style={{ flexShrink: 0 }} onClick={() => setEditandoCaderno(true)}>
              Editar
            </button>
          </div>
        )}
        <p className="meta">{plural(total, 'nota', 'notas')}</p>
      </div>

      <NovaNota cadernoId={caderno.id} onCriada={adicionar} />

      {notas.length === 0 ? (
        <div className="empty">
          <p>Nenhuma nota ainda.</p>
          <p className="hint">Escreva com suas palavras o que for entendendo. Explicar do seu jeito já é estudar.</p>
        </div>
      ) : (
        <ol className="notes" aria-label="Notas, da mais recente pra mais antiga">
          {notas.map((n) => (
            <NotaItem
              key={n.id}
              nota={n}
              nova={novas.has(n.id)}
              onEditada={(texto) => setNotas((ns) => ns.map((x) => (x.id === n.id ? { ...x, texto, atualizadaEm: new Date().toISOString() } : x)))}
              onApagada={() => {
                setNotas((ns) => ns.filter((x) => x.id !== n.id))
                setTotal((t) => t - 1)
              }}
            />
          ))}
        </ol>
      )}

      {notas.length < total && (
        <button className="btn quiet" type="button" style={{ alignSelf: 'center' }} disabled={carregandoMais} onClick={carregarMais}>
          {carregandoMais ? 'Carregando…' : `Carregar mais (${numero(total - notas.length)} restantes)`}
        </button>
      )}
    </Layout>
  )
}

function NovaNota({ cadernoId, onCriada }: { cadernoId: string; onCriada: (n: Nota) => void }) {
  const [texto, setTexto] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const ref = useRef<HTMLTextAreaElement>(null)

  async function salvar(e?: FormEvent) {
    e?.preventDefault()
    if (!texto.trim() || salvando) return
    setSalvando(true)
    setErro(null)
    try {
      onCriada(await repo.criarNota(cadernoId, texto))
      setTexto('')
      ref.current?.focus()
    } catch (err) {
      setErro((err as Error).message)
    }
    setSalvando(false)
  }

  // Enter salva; Shift+Enter quebra linha.
  const teclas = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      salvar()
    }
  }

  const restante = LIMITE.nota - texto.length
  return (
    <form className="card" onSubmit={salvar} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <label className="label" htmlFor="nova-nota">Nova nota</label>
      <textarea
        id="nova-nota"
        ref={ref}
        className="textarea"
        rows={3}
        maxLength={LIMITE.nota}
        placeholder="Escreva com suas palavras…"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={teclas}
      />
      {erro && <p className="error" role="alert">{erro}</p>}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <span className="hint">
          enter salva · shift+enter quebra linha{restante < 200 ? ` · ${numero(restante)} caracteres restantes` : ''}
        </span>
        <button className="btn primary small" type="submit" disabled={!texto.trim() || salvando}>
          {salvando ? 'Salvando…' : 'Salvar nota'}
        </button>
      </div>
    </form>
  )
}

function NotaItem({
  nota,
  nova,
  onEditada,
  onApagada,
}: {
  nota: Nota
  nova: boolean
  onEditada: (texto: string) => void
  onApagada: () => void
}) {
  const [editando, setEditando] = useState(false)
  const [texto, setTexto] = useState(nota.texto)
  const [confirmando, setConfirmando] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [aberta, setAberta] = useState(false)
  const longa = nota.texto.length > 600 || nota.texto.split('\n').length > 8

  async function salvar() {
    if (!texto.trim()) return
    setOcupado(true)
    setErro(null)
    try {
      await repo.editarNota(nota.id, texto)
      onEditada(texto.trim())
      setEditando(false)
    } catch (err) {
      setErro((err as Error).message)
    }
    setOcupado(false)
  }

  async function apagar() {
    setOcupado(true)
    try {
      await repo.apagarNota(nota.id)
      onApagada()
    } catch (err) {
      setErro((err as Error).message)
      setOcupado(false)
    }
  }

  const editada = nota.atualizadaEm !== nota.criadaEm
  return (
    <li className={nova ? 'note rise' : 'note'}>
      {editando ? (
        <>
          <label className="label" htmlFor={`editar-${nota.id}`}>Editar nota</label>
          <textarea
            id={`editar-${nota.id}`}
            className="textarea"
            autoFocus
            maxLength={LIMITE.nota}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setTexto(nota.texto)
                setEditando(false)
              }
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) salvar()
            }}
          />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <button className="btn dark small" type="button" disabled={!texto.trim() || ocupado} onClick={salvar}>
              Salvar
            </button>
            <button className="btn text" type="button" onClick={() => { setTexto(nota.texto); setEditando(false) }}>
              Cancelar
            </button>
            <span className="hint">ctrl+enter salva · esc cancela</span>
          </div>
        </>
      ) : (
        <>
          <p className={longa && !aberta ? 'note-text clamp8' : 'note-text'}>
            <TextoComLinks texto={nota.texto} />
          </p>
          {longa && (
            <button className="btn text" type="button" style={{ alignSelf: 'flex-start', marginLeft: -12 }} aria-expanded={aberta} onClick={() => setAberta(!aberta)}>
              {aberta ? 'Mostrar menos' : 'Mostrar tudo'}
            </button>
          )}
        </>
      )}
      {erro && <p className="error" role="alert">{erro}</p>}
      {!editando && (
        <div className="note-foot">
          <span className="meta" title={new Date(nota.criadaEm).toLocaleString('pt-BR')}>
            {quando(nota.criadaEm)}
            {editada ? ' · editada' : ''}
          </span>
          {confirmando ? (
            <div className="confirm" role="group" aria-label="Confirmar exclusão">
              <span>Apagar esta nota?</span>
              <button className="btn dark small" type="button" disabled={ocupado} onClick={apagar}>Apagar</button>
              <button className="btn text" type="button" onClick={() => setConfirmando(false)}>Manter</button>
            </div>
          ) : (
            <div className="note-actions">
              <button className="btn text" type="button" onClick={() => setEditando(true)}>Editar</button>
              <button className="btn text" type="button" onClick={() => setConfirmando(true)}>Apagar</button>
            </div>
          )}
        </div>
      )}
    </li>
  )
}

function EditarCaderno({
  caderno,
  totalNotas,
  onPronto,
  onApagado,
}: {
  caderno: TCaderno
  totalNotas: number
  onPronto: (dados?: { nome: string; cor: Cor }) => void
  onApagado: () => void
}) {
  const [nome, setNome] = useState(caderno.nome)
  const [cor, setCor] = useState<Cor>(caderno.cor)
  const [confirmando, setConfirmando] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (!nome.trim()) return
    setOcupado(true)
    try {
      await repo.editarCaderno(caderno.id, { nome, cor })
      onPronto({ nome: nome.trim(), cor })
    } catch (err) {
      setErro((err as Error).message)
      setOcupado(false)
    }
  }

  async function apagar() {
    setOcupado(true)
    try {
      await repo.apagarCaderno(caderno.id)
      onApagado()
    } catch (err) {
      setErro((err as Error).message)
      setOcupado(false)
    }
  }

  return (
    <form className="card" onSubmit={salvar} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="field">
        <label className="label" htmlFor="renomear">Nome do caderno</label>
        <input id="renomear" className="input" autoFocus maxLength={LIMITE.nomeCaderno} value={nome} onChange={(e) => setNome(e.target.value)} />
      </div>
      <SeletorCor valor={cor} onChange={setCor} />
      {erro && <p className="error" role="alert">{erro}</p>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn dark small" type="submit" disabled={!nome.trim() || ocupado}>Salvar</button>
          <button className="btn text" type="button" onClick={() => onPronto()}>Cancelar</button>
        </div>
        {confirmando ? (
          <div className="confirm" role="group" aria-label="Confirmar exclusão do caderno">
            <span>
              Apagar o caderno{totalNotas ? ` e ${plural(totalNotas, 'nota', 'notas')}` : ''}? Não dá pra desfazer.
            </span>
            <button className="btn dark small" type="button" disabled={ocupado} onClick={apagar}>Apagar</button>
            <button className="btn text" type="button" onClick={() => setConfirmando(false)}>Manter</button>
          </div>
        ) : (
          <button className="btn text danger-text" type="button" onClick={() => setConfirmando(true)}>Apagar caderno</button>
        )}
      </div>
    </form>
  )
}
