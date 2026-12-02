import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FormSessao } from '../components/FormSessao'
import { Layout } from '../components/Layout'
import { TextoComLinks } from '../components/TextoComLinks'
import { repo } from '../data'
import { CORES, type Caderno, type Cor, type Etapa, type Sessao } from '../data/types'
import { duracao, numero, plural, quando } from '../lib/format'
import { relogio, useRelogio } from '../lib/timer'

interface Dados {
  cadernos: Caderno[]
  ultima: Sessao | null
  aberta: Sessao | null
  proxima: Etapa | null
  devidos: { cadernoId: string; nome: string; cor: Cor; n: number }[]
  semana: { minutos: (number | null)[]; cartoesNovos: number }
}

const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']
const DATA = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'short' })

function inicioDaSemana(d = new Date()) {
  const s = new Date(d)
  s.setHours(0, 0, 0, 0)
  s.setDate(s.getDate() - ((s.getDay() + 6) % 7))
  return s
}

function saudacao(h = new Date().getHours()) {
  return h < 5 ? 'Boa noite.' : h < 12 ? 'Bom dia.' : h < 18 ? 'Boa tarde.' : 'Boa noite.'
}

export function Hoje() {
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    const seg = inicioDaSemana()
    Promise.all([repo.listarCadernos(), repo.ultimaSessao(), repo.sessaoAberta(), repo.devidosPorCaderno(), repo.semana(seg)]).then(
      async ([cadernos, ultima, aberta, devidos, sem]) => {
        const ref = ultima?.cadernoId ?? cadernos[0]?.id
        const proxima = ref ? ((await repo.listarEtapas(ref).catch(() => [])).find((e) => !e.feita) ?? null) : null
        // minutos de foco por dia da semana; dias que ainda não chegaram ficam null
        const hojeIdx = (new Date().getDay() + 6) % 7
        const minutos: (number | null)[] = DIAS.map((_, i) => (i > hojeIdx ? null : 0))
        for (const s of sem.sessoes) {
          const ini = new Date(s.iniciadaEm)
          const fim = s.encerradaEm ? new Date(s.encerradaEm) : new Date()
          const idx = (ini.getDay() + 6) % 7
          const min = Math.min(12 * 60, Math.max(0, Math.round((fim.getTime() - ini.getTime()) / 60000)))
          if (minutos[idx] !== null) minutos[idx] = (minutos[idx] ?? 0) + min
        }
        setDados({ cadernos, ultima, aberta, proxima, devidos, semana: { minutos, cartoesNovos: sem.cartoesNovos } })
      },
      (e: Error) => setErro(e.message),
    )
  }, [])

  const data = DATA.format(new Date()).replace('-feira', '').replace(/,/g, ' ·').replace('.', '').toUpperCase()

  return (
    <Layout>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span className="eyebrow caps">{data}</span>
        <h1 className="h1">{saudacao()}</h1>
        {dados && (
          <p className="muted">
            {totalDevidos(dados) ? `${plural(totalDevidos(dados), 'cartão esperando', 'cartões esperando')} e nenhuma pressa.` : dados.cadernos.length ? 'Nada pra revisar agora. Bom momento pra estudar algo novo.' : 'Que bom ter você aqui.'}
          </p>
        )}
      </div>

      {erro && <p className="error" role="alert">Não deu pra carregar: {erro}</p>}
      {!dados && !erro && <p className="meta" aria-live="polite">carregando…</p>}

      {dados && dados.cadernos.length === 0 && <Boasvindas />}

      {dados && dados.cadernos.length > 0 && (
        <div className="bento">
          <section className="card b-sessao rise" aria-labelledby="t-sessao">
            <span className="eyebrow">// sessão de foco</span>
            {dados.aberta ? (
              <EmAndamento sessao={dados.aberta} />
            ) : (
              <>
                <h2 id="t-sessao" className="h2">O que você vai estudar agora?</h2>
                <FormSessao cadernos={dados.cadernos} ultima={dados.ultima} proxima={dados.proxima} />
              </>
            )}
          </section>

          <Revisao devidos={dados.devidos} />
          <Semana minutos={dados.semana.minutos} cartoesNovos={dados.semana.cartoesNovos} />

          <section className="card b-cadernos rise" style={{ animationDelay: '150ms' }} aria-labelledby="t-cad">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 16 }}>
              <h2 id="t-cad" className="eyebrow" style={{ fontWeight: 400 }}>// cadernos</h2>
              <Link to="/cadernos" className="muted" style={{ fontSize: 14 }}>Ver todos ({numero(dados.cadernos.length)})</Link>
            </div>
            <div className="grid3">
              {dados.cadernos.slice(0, 2).map((c) => (
                <Link key={c.id} to={`/c/${c.id}`} className="tile">
                  <span className="tile-name">
                    <span className="dot" style={{ background: CORES[c.cor].hex }} aria-hidden="true" />
                    <span className="clamp2" title={c.nome}>{c.nome}</span>
                  </span>
                  <span style={{ flexGrow: 1 }} />
                  <span className="meta">{plural(c.totalNotas, 'nota', 'notas')} · {quando(c.atualizadoEm)}</span>
                </Link>
              ))}
              <Link to="/cadernos" className="tile new">+ Novo caderno</Link>
            </div>
          </section>
        </div>
      )}
    </Layout>
  )
}

const totalDevidos = (d: Dados) => d.devidos.reduce((a, x) => a + x.n, 0)

function Revisao({ devidos }: { devidos: Dados['devidos'] }) {
  const total = devidos.reduce((a, x) => a + x.n, 0)
  const topo = devidos.slice(0, 3)
  const resto = devidos.slice(3)
  const minutos = Math.max(1, Math.ceil((total * 15) / 60)) // ~15 s por cartão
  return (
    <section className="card b-revisao rise" style={{ animationDelay: '50ms' }} aria-labelledby="t-rev">
      <span className="eyebrow">// revisão de hoje</span>
      <h2 id="t-rev" style={{ display: 'flex', alignItems: 'baseline', gap: 8, fontWeight: 400, flexWrap: 'wrap' }}>
        <span className="big-num">{numero(total)}</span>
        <span className="muted">{total === 1 ? 'cartão' : 'cartões'}{total ? ` · uns ${duracao(minutos)}` : ''}</span>
      </h2>
      {topo.length > 0 && (
        <dl className="leaders">
          {topo.map((d) => (
            <div key={d.cadernoId}>
              <dt className="clip" title={d.nome}>{d.nome}</dt>
              <dd aria-hidden="true" className="leader" />
              <dd>{numero(d.n)}</dd>
            </div>
          ))}
          {resto.length > 0 && (
            <div>
              <dt>+ {plural(resto.length, 'outro', 'outros')}</dt>
              <dd aria-hidden="true" className="leader" />
              <dd>{numero(resto.reduce((a, x) => a + x.n, 0))}</dd>
            </div>
          )}
        </dl>
      )}
      <div style={{ flexGrow: 1 }} />
      {total > 0 ? (
        <Link to="/revisar" className="btn small" style={{ alignSelf: 'flex-start' }}>Revisar agora ›</Link>
      ) : (
        <p className="muted" style={{ fontSize: 14 }}>Tudo em dia. Os próximos aparecem quando for a hora.</p>
      )}
    </section>
  )
}

function Semana({ minutos, cartoesNovos }: { minutos: (number | null)[]; cartoesNovos: number }) {
  const total = minutos.reduce<number>((a, m) => a + (m ?? 0), 0)
  const max = Math.max(60, ...minutos.map((m) => m ?? 0))
  const hojeIdx = (new Date().getDay() + 6) % 7
  const titulo = (total ? `${duracao(total)} de foco` : 'Nenhuma sessão ainda') + (cartoesNovos ? `, ${plural(cartoesNovos, 'cartão novo', 'cartões novos')}` : '')
  const descricao = minutos.map((m, i) => `${DIAS[i]} ${m === null ? 'ainda não chegou' : duracao(m)}`).join(', ')
  return (
    <section className="card b-semana rise" style={{ animationDelay: '100ms' }} aria-labelledby="t-sem">
      <span className="eyebrow">// esta semana</span>
      <h2 id="t-sem" style={{ fontSize: 18, fontWeight: 600, letterSpacing: '-0.01em' }}>{titulo}</h2>
      <div className="bars" role="img" aria-label={`Minutos de foco por dia: ${descricao}`}>
        {minutos.map((m, i) => {
          const hoje = i === hojeIdx
          const futuro = m === null
          const h = futuro ? 0 : m ? Math.max(4, Math.round((m / max) * 52)) : 2
          return (
            <div key={i} className="bar-col">
              <span className="meta" style={{ fontSize: 11, color: hoje ? 'var(--accent-ink)' : undefined }}>
                {futuro || !m ? '' : m >= 60 ? `${Math.round((m / 60) * 10) / 10}h`.replace('.', ',') : m}
              </span>
              {futuro ? <div className="bar future" /> : <div className={hoje ? 'bar today' : 'bar'} style={{ height: h }} />}
              <span className="meta" style={{ fontSize: 11, color: hoje ? 'var(--ink)' : undefined, fontWeight: hoje ? 500 : 400 }}>{DIAS[i]}</span>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function EmAndamento({ sessao }: { sessao: Sessao }) {
  const r = useRelogio(sessao)
  if (!r) return null
  const t = r.restanteMs !== null ? relogio(r.restanteMs, true) : relogio(r.decorridoMs)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, flexGrow: 1 }}>
      <h2 id="t-sessao" className="h2" style={{ overflowWrap: 'anywhere' }}>
        {sessao.intencao ? <TextoComLinks texto={sessao.intencao} /> : 'Sessão livre'}
      </h2>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span className={r.pausado ? 'live-dot paused' : 'live-dot'} aria-hidden="true" />
        <span className="clock" style={{ fontSize: 56 }} role="timer">{t}</span>
      </div>
      <p className="muted" style={{ fontSize: 14 }}>{r.pausado ? 'pausada' : r.passouDoTempo ? 'tempo cumprido' : 'em andamento'}</p>
      <div style={{ flexGrow: 1 }} />
      <div className="foot-line">
        <span className="hint">a sessão continua enquanto você navega</span>
        <Link to={`/sessao/${sessao.id}`} className="btn primary">Voltar pra sessão ›</Link>
      </div>
    </div>
  )
}

function Boasvindas() {
  return (
    <section className="card rise" style={{ display: 'flex', flexDirection: 'column', gap: 24, padding: 32 }}>
      <h2 className="h2">Como o margem funciona</h2>
      <ol className="passos">
        <li><span className="meta">01</span><span><strong>Crie um caderno</strong> pra cada curso, livro ou tema.</span></li>
        <li><span className="meta">02</span><span><strong>Estude em sessões de foco</strong> e anote com suas palavras.</span></li>
        <li><span className="meta">03</span><span><strong>Transforme trechos em cartões</strong> de pergunta ou lacuna.</span></li>
        <li><span className="meta">04</span><span><strong>Revise um pouco por dia.</strong> O app calcula quando cada cartão volta.</span></li>
      </ol>
      <Link to="/cadernos" className="btn primary" style={{ alignSelf: 'flex-start' }}>Criar o primeiro caderno ›</Link>
    </section>
  )
}
