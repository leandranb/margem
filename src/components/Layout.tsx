import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../auth'
import { repo } from '../data'
import type { Sessao } from '../data/types'
import { numero } from '../lib/format'
import { relogio, useRelogio } from '../lib/timer'
import { DevDataToggle } from './DevDataToggle'

export function Layout({ children, estreito }: { children: ReactNode; estreito?: boolean }) {
  const { sair } = useAuth()
  const { pathname } = useLocation()
  const [devidos, setDevidos] = useState<number | null>(null)
  const [aberta, setAberta] = useState<Sessao | null>(null)

  useEffect(() => {
    repo.contarDevidos().then(setDevidos, () => setDevidos(null))
    repo.sessaoAberta().then(setAberta, () => setAberta(null))
  }, [pathname])

  const atual = (p: string) =>
    (p === '/' ? pathname === '/' : p === '/cadernos' ? pathname === '/cadernos' || pathname.startsWith('/c/') : pathname.startsWith(p)) ? 'page' : undefined
  return (
    <div className="page">
      <a href="#conteudo" className="skip" onClick={(e) => { e.preventDefault(); document.getElementById('conteudo')?.focus() }}>Pular pro conteúdo</a>
      <div className={estreito ? 'wrap narrow' : 'wrap'}>
        <header className="topbar">
          <Link to="/" className="brand" aria-label="margem, início">
            <span className="brand-mark" aria-hidden="true">¶</span>
            <span className="brand-name" translate="no">margem</span>
          </Link>
          <nav className="nav" aria-label="Principal">
            <Link to="/" aria-current={atual('/')}>Hoje</Link>
            <Link to="/cadernos" aria-current={atual('/cadernos')}>Cadernos</Link>
            <Link to="/sessao/nova" aria-current={atual('/sessao')}>Foco</Link>
            <Link to="/revisar" aria-current={atual('/revisar')}>
              Revisar
              {devidos ? <span className="badge" aria-label={`${devidos} pra revisar`}>{numero(devidos)}</span> : null}
            </Link>
          </nav>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {aberta && <SessaoEmAndamento sessao={aberta} />}
            <button type="button" className="btn text" onClick={sair}>Sair</button>
          </div>
        </header>
        <main id="conteudo" tabIndex={-1}>{children}</main>
      </div>
      <DevDataToggle />
    </div>
  )
}

/** Pílula que leva de volta pra sessão aberta, com o tempo correndo. */
function SessaoEmAndamento({ sessao }: { sessao: Sessao }) {
  const r = useRelogio(sessao)
  if (!r) return null
  const t = r.restanteMs !== null ? relogio(r.restanteMs, true) : relogio(r.decorridoMs)
  return (
    <Link to={`/sessao/${sessao.id}`} className="live" title={sessao.intencao ?? 'Sessão em andamento'}>
      <span className={r.pausado ? 'live-dot paused' : 'live-dot'} aria-hidden="true" />
      <span className="meta" style={{ color: 'var(--ink)' }}>{t}</span>
      <span className="sr-only">sessão em andamento, voltar</span>
    </Link>
  )
}
