import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../auth'
import { DevDataToggle } from './DevDataToggle'

export function Layout({ children, estreito }: { children: ReactNode; estreito?: boolean }) {
  const { sair } = useAuth()
  const { pathname } = useLocation()
  const emCadernos = pathname === '/' || pathname.startsWith('/c/')
  return (
    <div className="page">
      <div className={estreito ? 'wrap narrow' : 'wrap'}>
        <header className="topbar">
          <Link to="/" className="brand" aria-label="margem, início">
            <span className="brand-mark" aria-hidden="true">¶</span>
            <span className="brand-name">margem</span>
          </Link>
          <nav className="nav" aria-label="Principal">
            <a aria-disabled="true" title="Chega na fatia 5">Hoje</a>
            <Link to="/" aria-current={emCadernos ? 'page' : undefined}>Cadernos</Link>
            <a aria-disabled="true" title="Chega na fatia 2">Revisar</a>
          </nav>
          <button type="button" className="btn text" onClick={sair}>
            Sair
          </button>
        </header>
        {children}
      </div>
      <DevDataToggle />
    </div>
  )
}
