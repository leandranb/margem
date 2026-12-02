import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { FormSessao } from '../components/FormSessao'
import { Layout } from '../components/Layout'
import { repo } from '../data'
import type { Caderno, Sessao } from '../data/types'

export function NovaSessao() {
  const [params] = useSearchParams()
  const [cadernos, setCadernos] = useState<Caderno[] | null>(null)
  const [ultima, setUltima] = useState<Sessao | null>(null)
  const [aberta, setAberta] = useState<Sessao | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([repo.listarCadernos(), repo.ultimaSessao(), repo.sessaoAberta()]).then(
      ([cs, u, a]) => {
        setCadernos(cs)
        setUltima(u)
        setAberta(a)
      },
      (e: Error) => setErro(e.message),
    )
  }, [])

  return (
    <Layout estreito>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span className="eyebrow">// sessão de foco</span>
        <h1 className="h1">O que você vai estudar agora?</h1>
      </div>

      {erro && <p className="error" role="alert">{erro}</p>}
      {!cadernos && !erro && <p className="meta" aria-live="polite">carregando…</p>}

      {aberta && (
        <div className="confirm" role="status" style={{ justifyContent: 'space-between' }}>
          <span style={{ overflowWrap: 'anywhere' }}>Você tem uma sessão em andamento{aberta.intencao ? `: ${aberta.intencao}` : ''}.</span>
          <Link to={`/sessao/${aberta.id}`} className="btn dark small">Voltar pra ela</Link>
        </div>
      )}

      {cadernos && cadernos.length === 0 && (
        <div className="empty">
          <p>Uma sessão precisa de um caderno pra guardar as notas.</p>
          <Link to="/cadernos" className="btn quiet small">Criar o primeiro caderno</Link>
        </div>
      )}

      {cadernos && cadernos.length > 0 && (
        <div className="card" style={{ padding: 32 }}>
          <FormSessao cadernos={cadernos} ultima={ultima} cadernoPedido={params.get('caderno')} />
        </div>
      )}
    </Layout>
  )
}
