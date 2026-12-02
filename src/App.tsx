import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth'
import { Caderno } from './pages/Caderno'
import { Cadernos } from './pages/Cadernos'
import { Entrar } from './pages/Entrar'
import { Fechamento } from './pages/Fechamento'
import { Hoje } from './pages/Hoje'
import { Importar } from './pages/Importar'
import { NovaSessao } from './pages/NovaSessao'
import { Revisar } from './pages/Revisar'
import { Sessao } from './pages/Sessao'

function Rotas() {
  const { carregando, email } = useAuth()
  if (carregando) return null
  if (!email) return <Entrar />
  return (
    <Routes>
      <Route path="/" element={<Hoje />} />
      <Route path="/cadernos" element={<Cadernos />} />
      <Route path="/c/:id" element={<Caderno />} />
      <Route path="/sessao/nova" element={<NovaSessao />} />
      <Route path="/sessao/:id" element={<Sessao />} />
      <Route path="/sessao/:id/fechamento" element={<Fechamento />} />
      <Route path="/revisar" element={<Revisar />} />
      <Route path="/importar" element={<Importar />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <Rotas />
      </HashRouter>
    </AuthProvider>
  )
}
