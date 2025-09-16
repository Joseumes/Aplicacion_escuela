// src/App.jsx
import { useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom'
import { supabase } from './lib/supabaseClient'
import Auth from './components/Auth'
import Votacion from './pages/Votacion'
import Admin from './pages/Admin'

function App() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const getSession = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      setUser(session?.user || null)
      setLoading(false)
    }
    getSession()

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null)
    })

    return () => {
      authListener.subscription.unsubscribe()
    }
  }, [])

  if (loading) return <div style={{ padding: '2rem', textAlign: 'center' }}>Cargando...</div>

  return (
    <BrowserRouter>
      <div className="app" style={{ fontFamily: 'Arial, sans-serif' }}>
        <nav style={{ padding: '1rem', background: '#3b82f6', color: 'white', display: 'flex', justifyContent: 'space-between' }}>
          <div>
            {user && (
              <>
                <Link to="/" style={{ color: 'white', marginRight: '1rem', textDecoration: 'none' }}>🗳️ Votar</Link>
                <Link to="/admin" style={{ color: 'white', marginRight: '1rem', textDecoration: 'none' }}>⚙️ Admin</Link>
              </>
            )}
          </div>
          {user && (
            <button
              onClick={() => supabase.auth.signOut()}
              style={{
                padding: '0.5rem 1rem',
                backgroundColor: '#ef4444',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
              }}
            >
              Cerrar Sesión
            </button>
          )}
        </nav>

        <Routes>
          <Route path="/" element={user ? <Votacion user={user} /> : <Auth setUser={setUser} />} />
          <Route path="/admin" element={user ? <Admin user={user} /> : <Navigate to="/" />} />
        </Routes>
      </div>
    </BrowserRouter>
  )
}

export default App
