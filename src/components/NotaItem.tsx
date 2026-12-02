import { useRef, useState } from 'react'
import { LIMITE } from '../config'
import { repo } from '../data'
import type { Cartao, Nota, TipoCartao } from '../data/types'
import { plural, quando } from '../lib/format'
import { ListaCartoes, NovoCartaoForm } from './Cartoes'
import { TextoComLinks } from './TextoComLinks'

/**
 * Uma nota com: editar, apagar e virar cartão.
 * Selecionar um trecho do texto mostra a barra "→ Pergunta / [ … ] Lacuna" logo abaixo.
 */
export function NotaItem({
  nota,
  cartoes,
  nova,
  numero,
  onEditada,
  onApagada,
  onCartoesMudaram,
}: {
  nota: Nota
  cartoes: Cartao[]
  nova?: boolean
  numero?: number
  onEditada: (texto: string) => void
  onApagada: () => void
  onCartoesMudaram: (cartoes: Cartao[]) => void
}) {
  const [editando, setEditando] = useState(false)
  const [texto, setTexto] = useState(nota.texto)
  const [confirmando, setConfirmando] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [aberta, setAberta] = useState(false)
  const [selecao, setSelecao] = useState('')
  const [criando, setCriando] = useState<TipoCartao | null>(null)
  const [verCartoes, setVerCartoes] = useState(false)
  const textoRef = useRef<HTMLParagraphElement>(null)
  const longa = nota.texto.length > 600 || nota.texto.split('\n').length > 8

  function lerSelecao() {
    const s = window.getSelection()
    const el = textoRef.current
    if (!s || s.isCollapsed || !el || !s.anchorNode || !el.contains(s.anchorNode) || !el.contains(s.focusNode)) return
    const t = s.toString().trim()
    if (t && nota.texto.includes(t)) setSelecao(t)
  }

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
            <button className="btn dark small" type="button" disabled={!texto.trim() || ocupado} onClick={salvar}>Salvar</button>
            <button className="btn text" type="button" onClick={() => { setTexto(nota.texto); setEditando(false) }}>Cancelar</button>
            <span className="hint">ctrl+enter salva · esc cancela</span>
          </div>
        </>
      ) : (
        <>
          <div style={{ display: 'flex', gap: 16, minWidth: 0 }}>
            {numero !== undefined && <span className="meta" aria-hidden="true" style={{ paddingTop: 4 }}>{String(numero).padStart(2, '0')}</span>}
            <p
              ref={textoRef}
              className={longa && !aberta ? 'note-text clamp8' : 'note-text'}
              style={{ flex: 1, minWidth: 0 }}
              onMouseUp={lerSelecao}
              onKeyUp={lerSelecao}
              onTouchEnd={() => setTimeout(lerSelecao, 0)}
            >
              <TextoComLinks texto={nota.texto} />
            </p>
          </div>
          {longa && (
            <button className="btn text" type="button" style={{ alignSelf: 'flex-start', marginLeft: -12 }} aria-expanded={aberta} onClick={() => setAberta(!aberta)}>
              {aberta ? 'Mostrar menos' : 'Mostrar tudo'}
            </button>
          )}
          {selecao && !criando && (
            <div className="toolbar rise" role="toolbar" aria-label="Transformar o trecho selecionado">
              <span className="meta clip" style={{ maxWidth: 200 }} title={selecao}>“{selecao}”</span>
              <button type="button" className="btn dark small" onClick={() => setCriando('pergunta')}>→ Pergunta</button>
              <button type="button" className="btn quiet small" onClick={() => setCriando('lacuna')}>[ … ] Lacuna</button>
              <button type="button" className="btn text" aria-label="Fechar" onClick={() => setSelecao('')}>×</button>
            </div>
          )}
        </>
      )}

      {criando && (
        <NovoCartaoForm
          nota={nota}
          selecao={selecao}
          tipoInicial={criando}
          onCancelar={() => { setCriando(null); setSelecao('') }}
          onSalvo={(c) => {
            onCartoesMudaram([c, ...cartoes])
            setCriando(null)
            setSelecao('')
            setVerCartoes(true)
          }}
        />
      )}

      {verCartoes && cartoes.length > 0 && (
        <div className="subcards">
          <ListaCartoes
            cartoes={cartoes}
            onEditado={(id, frente, verso) => onCartoesMudaram(cartoes.map((c) => (c.id === id ? { ...c, frente, verso } : c)))}
            onApagado={(id) => onCartoesMudaram(cartoes.filter((c) => c.id !== id))}
          />
        </div>
      )}

      {erro && <p className="error" role="alert">{erro}</p>}
      {!editando && (
        <div className="note-foot">
          <span style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="meta" title={new Date(nota.criadaEm).toLocaleString('pt-BR')}>
              {quando(nota.criadaEm)}
              {editada ? ' · editada' : ''}
            </span>
            {cartoes.length > 0 && (
              <button type="button" className="chip" aria-expanded={verCartoes} onClick={() => setVerCartoes(!verCartoes)}>
                ▣ {plural(cartoes.length, 'cartão', 'cartões')}
              </button>
            )}
          </span>
          {confirmando ? (
            <div className="confirm" role="group" aria-label="Confirmar exclusão">
              <span>Apagar esta nota?{cartoes.length ? ' Os cartões ficam.' : ''}</span>
              <button className="btn dark small" type="button" disabled={ocupado} onClick={apagar}>Apagar</button>
              <button className="btn text" type="button" onClick={() => setConfirmando(false)}>Manter</button>
            </div>
          ) : (
            <div className="note-actions">
              {!criando && <button className="btn text" type="button" onClick={() => setCriando('pergunta')}>+ Cartão</button>}
              <button className="btn text" type="button" onClick={() => setEditando(true)}>Editar</button>
              <button className="btn text" type="button" onClick={() => setConfirmando(true)}>Apagar</button>
            </div>
          )}
        </div>
      )}
    </li>
  )
}
