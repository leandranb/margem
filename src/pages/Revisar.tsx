import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Grade } from 'ts-fsrs'
import { FrenteCartao } from '../components/Cartoes'
import { Layout } from '../components/Layout'
import { TextoComLinks } from '../components/TextoComLinks'
import { repo } from '../data'
import { CORES, type CartaoNaFila } from '../data/types'
import { NOTAS_REVISAO, previa, responder } from '../lib/fsrs'
import { numero, plural } from '../lib/format'

const LOTE = 200
/** Cartões que voltam em menos que isso reaparecem na mesma rodada. */
const REPETIR_NA_RODADA_MS = 20 * 60000

export function Revisar() {
  const [fila, setFila] = useState<CartaoNaFila[] | null>(null)
  const [revelada, setRevelada] = useState(false)
  const [feitos, setFeitos] = useState(0)
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [totalDevidos, setTotalDevidos] = useState(0)
  const [vistos, setVistos] = useState<Set<string>>(new Set())
  const [esgotou, setEsgotou] = useState(false)

  useEffect(() => {
    Promise.all([repo.filaDeRevisao(LOTE), repo.contarDevidos()]).then(
      ([f, n]) => {
        setFila(f)
        setTotalDevidos(n)
      },
      (e: Error) => setErro(e.message),
    )
  }, [])

  // Fila acabou mas ainda tem cartões vencidos além do lote: busca mais.
  useEffect(() => {
    if (fila && fila.length === 0 && !esgotou && totalDevidos > vistos.size) {
      repo.filaDeRevisao(LOTE).then((f) => (f.length ? setFila(f) : setEsgotou(true)), () => setEsgotou(true))
    }
  }, [fila, esgotou, totalDevidos, vistos])

  const atual = fila?.[0]
  const intervalos = useMemo(() => (atual ? previa(atual) : null), [atual])

  const avaliar = useCallback(
    (nota: Grade) => {
      if (!fila || !atual) return
      const { estado, registro } = responder(atual, nota)
      const resto = fila.slice(1)
      const voltaLogo = new Date(estado.due).getTime() - Date.now() < REPETIR_NA_RODADA_MS
      setFila(voltaLogo ? [...resto, { ...atual, ...estado }] : resto)
      setRevelada(false)
      setFeitos((f) => f + 1)
      setVistos((v) => new Set(v).add(atual.id))
      repo.registrarRevisao(atual.id, estado, registro).catch((e: Error) => setAviso(`Não consegui salvar uma resposta: ${e.message}`))
    },
    [fila, atual],
  )

  // Teclado: espaço vira, 1–4 respondem. Sem animação entre cartões, de propósito.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement
      if (alvo.closest('input, textarea, select, [contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return
      if (!atual) return
      if (!revelada && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault()
        setRevelada(true)
      } else if (revelada) {
        const n = NOTAS_REVISAO.find((x) => x.tecla === e.key)
        if (n) {
          e.preventDefault()
          avaliar(n.nota)
        }
      }
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [atual, revelada, avaliar])

  const acabou = !!fila && fila.length === 0 && (esgotou || totalDevidos <= vistos.size)
  const restantes = acabou ? 0 : Math.max(fila?.length ?? 0, totalDevidos - vistos.size)
  const total = feitos + restantes
  const cheios = total ? Math.round((feitos / total) * 18) : 0
  const tamanho = atual ? (atual.frente.length > 240 ? 20 : atual.frente.length > 120 ? 24 : 30) : 30

  return (
    <Layout estreito>
      {erro && <p className="error" role="alert">Não deu pra carregar: {erro}</p>}
      {aviso && <p className="error" role="alert">{aviso}</p>}
      {!fila && !erro && <p className="meta" aria-live="polite">carregando…</p>}

      {acabou && feitos === 0 && (
        <section className="card done rise">
          <span className="brand-mark" aria-hidden="true">¶</span>
          <h1 className="h2">Nada pra revisar agora.</h1>
          <p className="muted">Seus cartões estão em dia. Os próximos aparecem quando for a hora certa.</p>
          <Link to="/sessao/nova" className="btn quiet">Começar uma sessão de foco</Link>
        </section>
      )}

      {acabou && feitos > 0 && (
        <section className="card done rise">
          <span className="brand-mark" aria-hidden="true">¶ · ¶ · ¶</span>
          <h1 className="h2">Revisão feita.</h1>
          <p className="muted">{plural(feitos, 'resposta', 'respostas')} hoje. Bom descanso pra memória.</p>
          <Link to="/" className="btn quiet">Voltar pros cadernos</Link>
        </section>
      )}

      {atual && intervalos && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <span className="eyebrow">// revisão</span>
            <span style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <span aria-hidden="true" className="meta" style={{ color: 'var(--accent-ink)' }}>{'■'.repeat(cheios) + '□'.repeat(18 - cheios)}</span>
              <span className="meta" style={{ color: 'var(--ink)' }}>{numero(restantes)} {restantes === 1 ? 'restante' : 'restantes'}</span>
            </span>
          </div>

          <article className="card paper review" aria-live="polite">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span className="pill" title={atual.cadernoNome}>
                <span className="dot" style={{ background: CORES[atual.cadernoCor].hex }} aria-hidden="true" />
                <span className="clip">{atual.cadernoNome}</span>
              </span>
              <span className="meta">{atual.reps === 0 ? 'novo' : `visto ${atual.reps}×`}{atual.lapses ? ` · esqueceu ${atual.lapses}×` : ''}</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span className="eyebrow">{atual.tipo === 'lacuna' ? 'complete' : 'pergunta'}</span>
              <p className="review-front" style={{ fontSize: tamanho }}>
                <FrenteCartao cartao={atual} revelada={revelada} />
              </p>
            </div>
            <div className="dashes" aria-hidden="true" />
            {revelada ? (
              <div className="reveal" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <span className="eyebrow">resposta</span>
                <p className="review-back"><TextoComLinks texto={atual.verso} /></p>
                <Link to={`/c/${atual.cadernoId}`} className="meta" style={{ alignSelf: 'flex-start', marginTop: 8, color: 'var(--ink-2)' }}>
                  ver no caderno ↗
                </Link>
              </div>
            ) : (
              <p className="muted" style={{ fontSize: 14 }}>Tente responder de cabeça ou em voz alta antes de virar.</p>
            )}
          </article>

          {!revelada ? (
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <button type="button" className="btn dark" onClick={() => setRevelada(true)}>
                Mostrar resposta <kbd className="kbd">espaço</kbd>
              </button>
            </div>
          ) : (
            <div className="reveal" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <span className="muted" style={{ textAlign: 'center', fontSize: 14 }}>Como foi lembrar?</span>
              <div className="rates">
                {NOTAS_REVISAO.map((n) => (
                  <button key={n.nota} type="button" className="rate" onClick={() => avaliar(n.nota)}>
                    <span className="rate-label">{n.rotulo}</span>
                    <span className="meta" style={{ color: 'var(--ink-2)', whiteSpace: 'nowrap' }}>{intervalos[n.nota]}</span>
                    <kbd className="meta">{n.tecla}</kbd>
                  </button>
                ))}
              </div>
            </div>
          )}
          <p className="hint" style={{ textAlign: 'center' }}>espaço vira · 1–4 responde</p>
        </>
      )}
    </Layout>
  )
}
