import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Layout } from '../components/Layout'
import { ListaCartoes } from '../components/Cartoes'
import { NotaItem } from '../components/NotaItem'
import { Trilha } from '../components/Trilha'
import { SeletorCor } from '../components/SeletorCor'
import { LIMITE } from '../config'
import { repo } from '../data'
import { CORES, type Caderno as TCaderno, type Cartao, type Cor, type Etapa, type Nota } from '../data/types'
import { numero, plural } from '../lib/format'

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
  const [cartoes, setCartoes] = useState<Cartao[]>([])
  const [params, setParams] = useSearchParams()
  const [etapas, setEtapas] = useState<Etapa[] | null>(null)
  type Aba = 'trilha' | 'notas' | 'cartoes'
  const pedida = params.get('aba') as Aba | null
  const aba: Aba = pedida === 'trilha' || pedida === 'cartoes' || pedida === 'notas' ? pedida : etapas && etapas.length ? 'trilha' : 'notas'
  const setAba = (a: Aba) => setParams({ aba: a }, { replace: true })

  useEffect(() => {
    Promise.all([repo.buscarCaderno(id), repo.listarNotas(id, 0, POR_PAGINA), repo.listarCartoesDoCaderno(id), repo.listarEtapas(id)]).then(
      ([c, p, k, es]) => {
        setEtapas(es)
        setCaderno(c)
        setNotas(p.notas)
        setTotal(p.total)
        setCartoes(k)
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

  const cartoesDaNota = (notaId: string) => cartoes.filter((k) => k.notaId === notaId)
  const trocarCartoesDaNota = (notaId: string, novos: Cartao[]) =>
    setCartoes((ks) => [...novos, ...ks.filter((k) => k.notaId !== notaId)])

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
          <Link to="/cadernos" className="btn quiet small">Voltar pros cadernos</Link>
        </div>
      </Layout>
    )
  }

  return (
    <Layout estreito>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Link to="/cadernos" className="btn text" style={{ alignSelf: 'flex-start', marginLeft: -12 }}>‹ Cadernos</Link>
        {editandoCaderno ? (
          <EditarCaderno
            caderno={caderno}
            totalNotas={total}
            onPronto={(dados) => {
              if (dados) setCaderno({ ...caderno, ...dados })
              setEditandoCaderno(false)
            }}
            onApagado={() => navegar('/cadernos')}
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
        {!editandoCaderno && caderno.resumo && <Resumo texto={caderno.resumo} />}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div className="seg" role="tablist" aria-label="Ver">
            <button type="button" role="tab" aria-selected={aba === 'trilha'} onClick={() => setAba('trilha')}>
              Trilha{etapas && etapas.length ? ` · ${etapas.filter((e) => e.feita).length} de ${etapas.length}` : ''}
            </button>
            <button type="button" role="tab" aria-selected={aba === 'notas'} onClick={() => setAba('notas')}>
              {plural(total, 'nota', 'notas')}
            </button>
            <button type="button" role="tab" aria-selected={aba === 'cartoes'} onClick={() => setAba('cartoes')}>
              {plural(cartoes.length, 'cartão', 'cartões')}
            </button>
          </div>
          <Link to={`/sessao/nova?caderno=${caderno.id}`} className="btn primary small">Estudar este caderno ›</Link>
        </div>
      </div>

      {aba === 'trilha' && etapas && <Trilha cadernoId={caderno.id} etapas={etapas} onMudou={setEtapas} />}

      {aba === 'cartoes' && (
        <ListaCartoes
          cartoes={cartoes}
          onEditado={(cid, frente, verso) => setCartoes((ks) => ks.map((k) => (k.id === cid ? { ...k, frente, verso } : k)))}
          onApagado={(cid) => setCartoes((ks) => ks.filter((k) => k.id !== cid))}
          vazio={
            <div className="empty">
              <p>Nenhum cartão ainda.</p>
              <p className="hint">Nas notas, selecione um trecho ou use “+ Cartão” pra criar perguntas e lacunas.</p>
            </div>
          }
        />
      )}

      {aba === 'notas' && <NovaNota cadernoId={caderno.id} onCriada={adicionar} />}

      {aba !== 'notas' ? null : notas.length === 0 ? (
        <div className="empty">
          <p>Nenhuma nota ainda.</p>
          <p className="hint">Escreva com suas palavras o que for entendendo. Explicar do seu jeito já é estudar.</p>
          <p className="hint">Depois, selecione um trecho de uma nota pra virar pergunta ou lacuna.</p>
        </div>
      ) : (
        <ol className="notes" aria-label="Notas, da mais recente pra mais antiga">
          {notas.map((n) => (
            <NotaItem
              key={n.id}
              nota={n}
              nova={novas.has(n.id)}
              cartoes={cartoesDaNota(n.id)}
              onCartoesMudaram={(ks) => trocarCartoesDaNota(n.id, ks)}
              onEditada={(texto) => setNotas((ns) => ns.map((x) => (x.id === n.id ? { ...x, texto, atualizadaEm: new Date().toISOString() } : x)))}
              onApagada={() => {
                setNotas((ns) => ns.filter((x) => x.id !== n.id))
                setTotal((t) => t - 1)
              }}
            />
          ))}
        </ol>
      )}

      {aba === 'notas' && notas.length < total && (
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
        name="nota"
        autoComplete="off"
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

function EditarCaderno({
  caderno,
  totalNotas,
  onPronto,
  onApagado,
}: {
  caderno: TCaderno
  totalNotas: number
  onPronto: (dados?: { nome: string; cor: Cor; resumo: string | null }) => void
  onApagado: () => void
}) {
  const [nome, setNome] = useState(caderno.nome)
  const [cor, setCor] = useState<Cor>(caderno.cor)
  const [resumo, setResumo] = useState(caderno.resumo ?? '')
  const [confirmando, setConfirmando] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (!nome.trim()) return
    setOcupado(true)
    try {
      await repo.editarCaderno(caderno.id, { nome, cor, resumo })
      onPronto({ nome: nome.trim(), cor, resumo: resumo.trim() || null })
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
      <div className="field">
        <label className="label" htmlFor="resumo-caderno">Resumo <span className="hint">· do que se trata, opcional</span></label>
        <textarea id="resumo-caderno" className="textarea" rows={3} maxLength={LIMITE.resumo} value={resumo} onChange={(e) => setResumo(e.target.value)} />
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

function Resumo({ texto }: { texto: string }) {
  const [aberto, setAberto] = useState(false)
  const longo = texto.length > 220
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxWidth: 640 }}>
      <p className={longo && !aberto ? 'muted clamp2' : 'muted'} style={{ lineHeight: 1.55, overflowWrap: 'anywhere' }}>{texto}</p>
      {longo && (
        <button type="button" className="btn text" style={{ alignSelf: 'flex-start', marginLeft: -12 }} aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
          {aberto ? 'mostrar menos' : 'ler o resumo todo'}
        </button>
      )}
    </div>
  )
}
