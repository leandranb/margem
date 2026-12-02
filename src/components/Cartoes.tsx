import { useRef, useState, type ReactNode } from 'react'
import { LIMITE } from '../config'
import { repo } from '../data'
import { LACUNA, type Cartao, type Nota, type TipoCartao } from '../data/types'
import { quando } from '../lib/format'
import { TextoComLinks } from './TextoComLinks'

/** Frente do cartão. Na lacuna, mostra "[ … ]" ou, revelada, o trecho destacado. */
export function FrenteCartao({ cartao, revelada = false }: { cartao: Pick<Cartao, 'tipo' | 'frente' | 'verso'>; revelada?: boolean }) {
  if (cartao.tipo !== 'lacuna' || !cartao.frente.includes(LACUNA)) return <TextoComLinks texto={cartao.frente} />
  const [antes, ...resto] = cartao.frente.split(LACUNA)
  const depois = resto.join(LACUNA)
  return (
    <>
      <TextoComLinks texto={antes} />
      {revelada ? <mark className="lacuna on">{cartao.verso}</mark> : <span className="lacuna" aria-label="lacuna">[ … ]</span>}
      <TextoComLinks texto={depois} />
    </>
  )
}

/** Formulário pra transformar uma nota (ou um trecho dela) em cartão. */
export function NovoCartaoForm({
  nota,
  selecao,
  tipoInicial,
  onSalvo,
  onCancelar,
}: {
  nota: Nota
  selecao: string
  tipoInicial: TipoCartao
  onSalvo: (c: Cartao) => void
  onCancelar: () => void
}) {
  const [tipo, setTipo] = useState<TipoCartao>(tipoInicial)
  const [pergunta, setPergunta] = useState('')
  const [resposta, setResposta] = useState(selecao || nota.texto)
  // lacuna: texto inteiro + intervalo escondido
  const [texto, setTexto] = useState(nota.texto)
  const inicial = selecao ? nota.texto.indexOf(selecao) : -1
  const [faixa, setFaixa] = useState<[number, number] | null>(inicial >= 0 ? [inicial, inicial + selecao.length] : null)
  const ref = useRef<HTMLTextAreaElement>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const esconder = () => {
    const t = ref.current
    if (!t || t.selectionStart === t.selectionEnd) return
    setFaixa([t.selectionStart, t.selectionEnd])
  }
  const frenteLacuna = faixa ? texto.slice(0, faixa[0]) + LACUNA + texto.slice(faixa[1]) : ''
  const versoLacuna = faixa ? texto.slice(faixa[0], faixa[1]).trim() : ''
  const pronto = tipo === 'pergunta' ? pergunta.trim() && resposta.trim() : faixa && versoLacuna && frenteLacuna.length <= LIMITE.cartao

  async function salvar() {
    if (!pronto) return
    setSalvando(true)
    setErro(null)
    try {
      const c = await repo.criarCartao({
        cadernoId: nota.cadernoId,
        notaId: nota.id,
        tipo,
        frente: tipo === 'pergunta' ? pergunta : frenteLacuna,
        verso: tipo === 'pergunta' ? resposta : versoLacuna,
      })
      onSalvo(c)
    } catch (err) {
      setErro((err as Error).message)
      setSalvando(false)
    }
  }

  return (
    <div className="cardform rise" role="group" aria-label="Novo cartão">
      <div className="seg" role="radiogroup" aria-label="Tipo de cartão">
        {(['pergunta', 'lacuna'] as TipoCartao[]).map((t) => (
          <button key={t} type="button" role="radio" aria-checked={tipo === t} onClick={() => setTipo(t)}>
            {t === 'pergunta' ? '→ Pergunta' : '[ … ] Lacuna'}
          </button>
        ))}
      </div>

      {tipo === 'pergunta' ? (
        <>
          <div className="field">
            <label className="label" htmlFor={`p-${nota.id}`}>Pergunta</label>
            <textarea
              id={`p-${nota.id}`}
              className="textarea"
              rows={2}
              autoFocus
              maxLength={LIMITE.cartao}
              placeholder="O que você quer conseguir responder de cabeça?"
              value={pergunta}
              onChange={(e) => setPergunta(e.target.value)}
            />
          </div>
          <div className="field">
            <label className="label" htmlFor={`r-${nota.id}`}>Resposta</label>
            <textarea id={`r-${nota.id}`} className="textarea" rows={3} maxLength={LIMITE.cartao} value={resposta} onChange={(e) => setResposta(e.target.value)} />
          </div>
        </>
      ) : (
        <>
          <div className="field">
            <label className="label" htmlFor={`l-${nota.id}`}>Selecione o trecho que vai ficar escondido</label>
            <textarea
              id={`l-${nota.id}`}
              ref={ref}
              className="textarea"
              rows={3}
              maxLength={LIMITE.cartao}
              value={texto}
              onChange={(e) => {
                setTexto(e.target.value)
                setFaixa(null)
              }}
            />
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="button" className="btn quiet small" onMouseDown={(e) => e.preventDefault()} onClick={esconder}>
              Esconder trecho selecionado
            </button>
            {!faixa && <span className="hint">selecione uma palavra ou expressão no texto acima</span>}
          </div>
          {faixa && (
            <div className="preview">
              <span className="eyebrow">prévia</span>
              <p className="note-text">
                <FrenteCartao cartao={{ tipo: 'lacuna', frente: frenteLacuna, verso: versoLacuna }} />
              </p>
              <p className="meta">resposta: {versoLacuna}</p>
            </div>
          )}
        </>
      )}

      {erro && <p className="error" role="alert">{erro}</p>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="btn primary small" disabled={!pronto || salvando} onClick={salvar}>
          {salvando ? 'Criando…' : 'Criar cartão'}
        </button>
        <button type="button" className="btn text" onClick={onCancelar}>Cancelar</button>
      </div>
    </div>
  )
}

/** Lista compacta de cartões, com editar e apagar. */
export function ListaCartoes({
  cartoes,
  onEditado,
  onApagado,
  vazio,
}: {
  cartoes: Cartao[]
  onEditado: (id: string, frente: string, verso: string) => void
  onApagado: (id: string) => void
  vazio?: ReactNode
}) {
  if (!cartoes.length) return <>{vazio ?? null}</>
  return (
    <ul className="notes">
      {cartoes.map((c) => (
        <CartaoItem key={c.id} cartao={c} onEditado={onEditado} onApagado={onApagado} />
      ))}
    </ul>
  )
}

function CartaoItem({
  cartao,
  onEditado,
  onApagado,
}: {
  cartao: Cartao
  onEditado: (id: string, frente: string, verso: string) => void
  onApagado: (id: string) => void
}) {
  const [editando, setEditando] = useState(false)
  const [frente, setFrente] = useState(cartao.frente)
  const [verso, setVerso] = useState(cartao.verso)
  const [confirmando, setConfirmando] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function salvar() {
    setOcupado(true)
    try {
      await repo.editarCartao(cartao.id, { frente, verso })
      onEditado(cartao.id, frente.trim(), verso.trim())
      setEditando(false)
    } catch (err) {
      setErro((err as Error).message)
    }
    setOcupado(false)
  }
  async function apagar() {
    setOcupado(true)
    try {
      await repo.apagarCartao(cartao.id)
      onApagado(cartao.id)
    } catch (err) {
      setErro((err as Error).message)
      setOcupado(false)
    }
  }

  const futuro = new Date(cartao.due) > new Date()
  return (
    <li className="note card-item">
      {editando ? (
        <>
          <label className="label" htmlFor={`ef-${cartao.id}`}>{cartao.tipo === 'lacuna' ? `Frente (mantenha ${LACUNA} onde fica a lacuna)` : 'Pergunta'}</label>
          <textarea id={`ef-${cartao.id}`} className="textarea" rows={2} maxLength={LIMITE.cartao} value={frente} onChange={(e) => setFrente(e.target.value)} />
          <label className="label" htmlFor={`ev-${cartao.id}`}>Resposta</label>
          <textarea id={`ev-${cartao.id}`} className="textarea" rows={2} maxLength={LIMITE.cartao} value={verso} onChange={(e) => setVerso(e.target.value)} />
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn dark small" type="button" disabled={!frente.trim() || !verso.trim() || ocupado} onClick={salvar}>Salvar</button>
            <button className="btn text" type="button" onClick={() => { setFrente(cartao.frente); setVerso(cartao.verso); setEditando(false) }}>Cancelar</button>
          </div>
        </>
      ) : (
        <>
          <p className="card-front"><FrenteCartao cartao={cartao} /></p>
          <p className="card-back"><TextoComLinks texto={cartao.verso} /></p>
        </>
      )}
      {erro && <p className="error" role="alert">{erro}</p>}
      {!editando && (
        <div className="note-foot">
          <span className="meta">
            {cartao.tipo === 'lacuna' ? 'lacuna' : 'pergunta'} · {cartao.reps === 0 ? 'novo' : futuro ? `volta ${quando(cartao.due)}` : 'pra revisar'}
          </span>
          {confirmando ? (
            <div className="confirm" role="group" aria-label="Confirmar exclusão">
              <span>Apagar este cartão?</span>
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
