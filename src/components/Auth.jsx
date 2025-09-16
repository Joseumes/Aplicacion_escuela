// src/components/Auth.jsx
import { useState } from 'react'
import { supabase } from '../lib/supabaseClient'

export default function Auth({ setUser }) {
  const [loading, setLoading] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const handleLogin = async (e) => {
    e.preventDefault()
    setLoading(true)
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
    if (error) {
      alert('Usuario o contraseña incorrectos')
    } else {
      setUser(data.user)
      // Asegurar perfil
      const { error: profileError } = await supabase
        .from('perfiles')
        .upsert({ id: data.user.id, rol: 'usuario' }, { onConflict: 'id' })
      if (profileError) console.log(profileError)
    }
    setLoading(false)
  }

  return (
    <div style={{ padding: '2rem', maxWidth: '400px', margin: 'auto', textAlign: 'center' }}>
      <h2>🔐 Iniciar Sesión</h2>
      <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1.5rem' }}>
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          style={{ padding: '0.75rem', fontSize: '1rem', borderRadius: '6px', border: '1px solid #ddd' }}
        />
        <input
          type="password"
          placeholder="Contraseña"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          style={{ padding: '0.75rem', fontSize: '1rem', borderRadius: '6px', border: '1px solid #ddd' }}
        />
        <button
          disabled={loading}
          type="submit"
          style={{
            padding: '0.75rem',
            fontSize: '1rem',
            backgroundColor: '#3b82f6',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            cursor: 'pointer',
          }}
        >
          {loading ? 'Iniciando...' : 'Iniciar Sesión'}
        </button>
      </form>
    </div>
  )
}