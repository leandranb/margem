import { useState, type FormEvent } from 'react'
import { traduzErroAuth } from '../lib/erroAuth'
import { supabase } from '../lib/supabase'

export function Entrar() {
  const [criando, setCriando] = useState(false)
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    setAviso(null)
    setEnviando(true)
    const res = criando
      ? await supabase.auth.signUp({ email: email.trim(), password: senha })
      : await supabase.auth.signInWithPassword({ email: email.trim(), password: senha })
    setEnviando(false)
    if (res.error) return setErro(traduzErroAuth(res.error.message))
    if (criando && !res.data.session) setAviso('Conta criada. Confirme pelo link que chegou no seu e-mail e depois entre.')
  }

  return (
    <main className="page" style={{ display: 'grid', placeItems: 'center' }}>
      <form className="card" onSubmit={enviar} style={{ width: '100%', maxWidth: 400, display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span className="brand-mark" aria-hidden="true">¶</span>
          <span className="brand-name">margem</span>
        </div>
        <h1 className="h2">{criando ? 'Criar sua conta' : 'Entrar'}</h1>
        <div className="field">
          <label className="label" htmlFor="email">E-mail</label>
          <input id="email" className="input" name="email" type="email" autoComplete="email" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="field">
          <label className="label" htmlFor="senha">Senha</label>
          <input
            id="senha"
            name="senha"
            className="input"
            type="password"
            autoComplete={criando ? 'new-password' : 'current-password'}
            minLength={6}
            required
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
          />
        </div>
        {erro && <p className="error" role="alert">{erro}</p>}
        {aviso && <p className="muted" role="status">{aviso}</p>}
        <button className="btn primary" type="submit" disabled={enviando}>
          {enviando ? 'Um segundo…' : criando ? 'Criar conta' : 'Entrar'}
        </button>
        <button type="button" className="btn text" onClick={() => setCriando(!criando)}>
          {criando ? 'Já tenho conta' : 'Criar conta'}
        </button>
      </form>
    </main>
  )
}
