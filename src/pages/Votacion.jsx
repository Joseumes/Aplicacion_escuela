// src/pages/Votacion.jsx
import { useState, useEffect, useMemo } from 'react'
import { Bar } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js'
import { supabase } from '../lib/supabaseClient'

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend)

export default function Votacion({ user }) {
  const [equipos, setEquipos] = useState([])
  const [votacionActiva, setVotacionActiva] = useState(null)
  const [yaVoto, setYaVoto] = useState(false)
  const [mensaje, setMensaje] = useState('')

  // Función para cargar datos
  const cargarDatos = async () => {
    // Obtener votación activa
    const { data: votacion, error: votacionError } = await supabase
      .from('votaciones')
      .select('*')
      .eq('activa', true)
      .order('fecha_inicio', { ascending: false })
      .limit(1)
      .single()

    if (votacionError || !votacion?.id) {
      setMensaje('No hay votación activa en este momento.')
      setVotacionActiva(null)
      return
    }

    setVotacionActiva(votacion)

    // Verificar si ya votó
    const { data: voto } = await supabase
      .from('votos')
      .select('*')
      .eq('user_id', user.id)
      .eq('votacion_id', votacion.id)
      .maybeSingle()

    setYaVoto(!!voto)

    // Cargar equipos
    const { data: equiposData, error: equiposError } = await supabase
      .from('equipos')
      .select('*')

    if (equiposError) {
      console.error('Error al cargar equipos:', equiposError)
      return
    }

    // Cargar conteos de votos
    const { data: conteos, error: conteosError } = await supabase
      .from('votos')
      .select('equipo_id', { count: 'exact', head: false })
      .eq('votacion_id', votacion.id)

    if (conteosError) {
      console.error('Error al contar votos:', conteosError)
      return
    }

    // Procesar conteos
    const conteoMap = {}
    conteos?.forEach(row => {
      conteoMap[row.equipo_id] = (conteoMap[row.equipo_id] || 0) + 1
    })

    const equiposConVotos = equiposData.map(e => ({
      ...e,
      votos: conteoMap[e.id] || 0,
    }))

    setEquipos(equiposConVotos)
  }

  useEffect(() => {
    cargarDatos()

    // Escuchar cambios en votos → actualización en tiempo real
    const votosChannel = supabase
      .channel('votos-cambios')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'votos' },
        () => {
          cargarDatos()
        }
      )
      .subscribe()

    return () => {
      votosChannel.unsubscribe()
    }
  }, [user.id])

  // Acción al votar
  const votar = async (equipoId) => {
    if (yaVoto && !votacionActiva?.permite_multiples_votos) {
      alert('Ya votaste en esta votación.')
      return
    }

    const { error } = await supabase
      .from('votos')
      .insert({
        user_id: user.id,
        equipo_id: equipoId,
        votacion_id: votacionActiva.id,
      })

    if (error) {
      alert('Error al votar: ' + error.message)
    } else {
      setYaVoto(true)
      cargarDatos()
      alert('¡Voto registrado!')
    }
  }

  // Datos de la gráfica
  const chartData = useMemo(() => {
    if (!equipos || equipos.length === 0) {
      return { labels: [], datasets: [] }
    }

    return {
      labels: equipos.map(e => e.nombre),
      datasets: [
        {
          label: 'Votos',
          data: equipos.map(e => e.votos || 0),
          backgroundColor: equipos.map(e => e.color || '#3b82f6'),
          borderWidth: 1,
        },
      ],
    }
  }, [equipos])

  const chartOptions = {
    responsive: true,
    plugins: {
      legend: { position: 'top' },
      title: { display: true, text: 'Resultados en tiempo real' },
    },
  }

  return (
    <div style={{ padding: '2rem', maxWidth: '1200px', margin: '0 auto' }}>
      <h2 style={{ textAlign: 'center' }}>
        {votacionActiva?.nombre || 'Votación'}
      </h2>
      {votacionActiva?.descripcion && (
        <p style={{ textAlign: 'center', color: '#666' }}>
          {votacionActiva.descripcion}
        </p>
      )}

      {mensaje && (
        <div style={{ textAlign: 'center', padding: '2rem', color: '#e74c3c' }}>
          {mensaje}
        </div>
      )}

      {!mensaje && votacionActiva && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
          {/* Tarjetas de equipos */}
          <div>
            <h3 style={{ marginBottom: '1rem', textAlign: 'center' }}>Elige tu equipo</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem' }}>
              {equipos.map(e => (
                <div
                  key={e.id}
                  style={{
                    padding: '1rem',
                    border: '2px solid #ddd',
                    borderRadius: '8px',
                    textAlign: 'center',
                    backgroundColor: '#fff',
                  }}
                >
                  {e.imagen_url ? (
                    <img
                      src={e.imagen_url}
                      alt={e.nombre}
                      style={{ width: '100%', height: '120px', objectFit: 'cover', borderRadius: '6px' }}
                    />
                  ) : (
                    <div
                      style={{
                        width: '100%',
                        height: '120px',
                        backgroundColor: e.color || '#3b82f6',
                        borderRadius: '6px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'white',
                        fontWeight: 'bold',
                        fontSize: '2rem',
                      }}
                    >
                      {e.nombre.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <h4 style={{ marginTop: '0.5rem', color: '#333' }}>{e.nombre}</h4>
                  <p>Votos: {e.votos || 0}</p>
                  
                  <button
                    onClick={() => votar(e.id)}
                    disabled={yaVoto && !votacionActiva.permite_multiples_votos}
                    style={{
                      marginTop: '0.5rem',
                      padding: '0.6rem 1rem',
                      backgroundColor: yaVoto && !votacionActiva.permite_multiples_votos ? '#ccc' : '#3b82f6',
                      color: 'white',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: yaVoto && !votacionActiva.permite_multiples_votos ? 'not-allowed' : 'pointer',
                      fontWeight: 'bold',
                    }}
                  >
                    {yaVoto && !votacionActiva.permite_multiples_votos ? 'Ya votaste' : '¡Votar!'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Gráfica */}
          <div>
            <h3 style={{ marginBottom: '1rem' }}>📊 Resultados en tiempo real</h3>
            <div style={{ height: '400px' }}>
              <Bar data={chartData} options={chartOptions} />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
