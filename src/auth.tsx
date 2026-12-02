import type { Session } from '@supabase/supabase-js'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { modoTeste } from './data'
import { supabase } from './lib/supabase'

interface Auth {
  carregando: boolean
  email: string | null
  sair: () => Promise<void>
}

const Ctx = createContext<Auth>({ carregando: true, email: null, sair: async () => {} })
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sessao, setSessao] = useState<Session | null>(null)
  const [carregando, setCarregando] = useState(!modoTeste)

  useEffect(() => {
    if (modoTeste) return
    supabase.auth.getSession().then(({ data }) => {
      setSessao(data.session)
      setCarregando(false)
    })
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSessao(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const valor: Auth = modoTeste
    ? { carregando: false, email: 'teste@example.com', sair: async () => {} }
    : {
        carregando,
        email: sessao?.user.email ?? null,
        sair: async () => {
          await supabase.auth.signOut()
        },
      }
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}
