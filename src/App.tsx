import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth'
import { Caderno } from './pages/Caderno'
import { Cadernos } from './pages/Cadernos'
import { Entrar } from './pages/Entrar'

function Rotas() {
  const { carregando, email } = useAuth()
  if (carregando) return null
  if (!email) return <Entrar />
  return (
    <Routes>
      <Route path="/" element={<Cadernos />} />
      <Route path="/c/:id" element={<Caderno />} />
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
