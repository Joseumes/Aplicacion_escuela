// src/pages/Admin.jsx
import { useState, useEffect } from 'react'
import { supabase, supabaseAdmin } from '../lib/supabaseClient'

export default function Admin({ user }) {
  const [equipos, setEquipos] = useState([])
  const [votaciones, setVotaciones] = useState([])
  const [nuevoEquipo, setNuevoEquipo] = useState({ nombre: '', color: '#3b82f6' })
  const [nuevaVotacion, setNuevaVotacion] = useState({ nombre: '', descripcion: '', permite_multiples_votos: false })
  const [imagenSeleccionada, setImagenSeleccionada] = useState(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [nuevoUsuario, setNuevoUsuario] = useState({
    nombre: '',
    grado: '',
    password: '',
  })

  // Estados para edición
  const [equipoEditando, setEquipoEditando] = useState(null)
  const [imagenEditada, setImagenEditada] = useState(null)

  // Estado para modal de resultados
  const [resultadosModal, setResultadosModal] = useState({
    abierto: false,
    votacion: null,
    resultados: [],
    descripciones: {}, // {1: "Abanderado", 2: "Segundo", ...}
  })

  useEffect(() => {
    verificarAdmin()
    cargarEquipos()
    cargarVotaciones()
  }, [])

  const verificarAdmin = async () => {
    const { data } = await supabase
      .from('perfiles')
      .select('rol')
      .eq('id', user.id)
      .single()
    setIsAdmin(data?.rol === 'admin')
  }

  const cargarEquipos = async () => {
    const { data } = await supabase.from('equipos').select('*')
    setEquipos(data || [])
  }

  const cargarVotaciones = async () => {
    const { data } = await supabase.from('votaciones').select('*').order('fecha_inicio', { ascending: false })
    setVotaciones(data || [])
  }

  // === EQUIPOS ===

  const agregarEquipo = async () => {
    if (!nuevoEquipo.nombre) {
      alert('El nombre del equipo es obligatorio')
      return
    }

    let imagenUrl = null

    if (imagenSeleccionada) {
      const fileName = `${Date.now()}-${imagenSeleccionada.name}`
      const { error: uploadError } = await supabase.storage
        .from('imagenes-equipos')
        .upload(fileName, imagenSeleccionada)

      if (uploadError) {
        alert('Error al subir imagen: ' + uploadError.message)
        return
      }

      const { data: { publicUrl } } = supabase.storage
        .from('imagenes-equipos')
        .getPublicUrl(fileName)

      imagenUrl = publicUrl
    }

    const { error } = await supabase
      .from('equipos')
      .insert([{ ...nuevoEquipo, imagen_url: imagenUrl }])

    if (error) {
      alert('Error al guardar equipo: ' + error.message)
    } else {
      alert('✅ Equipo creado con éxito')
      setNuevoEquipo({ nombre: '', color: '#3b82f6' })
      setImagenSeleccionada(null)
      cargarEquipos()
    }
  }

  const iniciarEdicion = (equipo) => {
    setEquipoEditando({ ...equipo })
    setImagenEditada(null)
  }

  const guardarEdicion = async () => {
    if (!equipoEditando.nombre) {
      alert('El nombre es obligatorio')
      return
    }

    let imagenUrl = equipoEditando.imagen_url

    if (imagenEditada) {
      const fileName = `${Date.now()}-${imagenEditada.name}`
      const { error: uploadError } = await supabase.storage
        .from('imagenes-equipos')
        .upload(fileName, imagenEditada)

      if (uploadError) {
        alert('Error al subir imagen: ' + uploadError.message)
        return
      }

      const { data: { publicUrl } } = supabase.storage
        .from('imagenes-equipos')
        .getPublicUrl(fileName)

      imagenUrl = publicUrl
    }

    const { error } = await supabase
      .from('equipos')
      .update({ nombre: equipoEditando.nombre, color: equipoEditando.color, imagen_url: imagenUrl })
      .eq('id', equipoEditando.id)

    if (error) {
      alert('Error al actualizar: ' + error.message)
    } else {
      alert('✅ Equipo actualizado')
      setEquipoEditando(null)
      cargarEquipos()
    }
  }

  const cancelarEdicion = () => {
    setEquipoEditando(null)
    setImagenEditada(null)
  }

  const eliminarEquipo = async (id, nombre) => {
    if (!window.confirm(`¿Eliminar equipo "${nombre}"? Esta acción no se puede deshacer.`)) return

    const { error } = await supabase
      .from('equipos')
      .delete()
      .eq('id', id)

    if (error) {
      alert('Error al eliminar: ' + error.message)
    } else {
      alert('✅ Equipo eliminado')
      cargarEquipos()
    }
  }

  // === VOTACIONES ===

  const crearVotacion = async () => {
    if (!nuevaVotacion.nombre) return

    const { error } = await supabase
      .from('votaciones')
      .insert([nuevaVotacion])

    if (error) alert(error.message)
    else {
      setNuevaVotacion({ nombre: '', descripcion: '', permite_multiples_votos: false })
      cargarVotaciones()
    }
  }

  const activarVotacion = async (id) => {
    await supabase.from('votaciones').update({ activa: false })
    await supabase.from('votaciones').update({ activa: true }).eq('id', id)
    cargarVotaciones()
  }

  const cerrarVotacion = async (id) => {
    const { error: cerrarError } = await supabase
      .from('votaciones')
      .update({ activa: false })
      .eq('id', id)

    if (cerrarError) {
      alert('Error al cerrar votación: ' + cerrarError.message)
      return
    }

    // Calcular resultados
    const { data: votos } = await supabase
      .from('votos')
      .select('equipo_id')
      .eq('votacion_id', id)

    const conteo = votos.reduce((acc, v) => {
      acc[v.equipo_id] = (acc[v.equipo_id] || 0) + 1
      return acc
    }, {})

    // Ordenar por votos descendente
    const resultados = Object.entries(conteo)
      .map(([equipo_id, votos_obtenidos]) => ({ equipo_id, votos_obtenidos }))
      .sort((a, b) => b.votos_obtenidos - a.votos_obtenidos)

    // Obtener nombres de equipos
    const idsEquipos = resultados.map(r => r.equipo_id)
    const { data: equiposData } = await supabase
      .from('equipos')
      .select('id, nombre')
      .in('id', idsEquipos)

    const equiposMap = Object.fromEntries(equiposData.map(e => [e.id, e.nombre]))

    const resultadosConNombres = resultados.map((r, index) => ({
      ...r,
      puesto: index + 1,
      nombre: equiposMap[r.equipo_id] || 'Desconocido',
    }))

    // Abrir modal con resultados
    setResultadosModal({
      abierto: true,
      votacion: votaciones.find(v => v.id === id),
      resultados: resultadosConNombres,
      descripciones: {}, // Inicialmente vacío
    })
  }

  const guardarResultados = async () => {
    const { votacion, resultados, descripciones } = resultadosModal

    // Guardar cada resultado en la tabla `resultados_votaciones`
    for (const res of resultados) {
      const { error } = await supabase
        .from('resultados_votaciones')
        .insert([{
          votacion_id: votacion.id,
          equipo_id: res.equipo_id,
          puesto: res.puesto,
          descripcion: descripciones[res.puesto] || `Lugar ${res.puesto}`,
          votos_obtenidos: res.votos_obtenidos,
        }])

      if (error) {
        alert('Error al guardar resultado: ' + error.message)
        return
      }
    }

    alert('✅ Resultados guardados correctamente')
    setResultadosModal({ abierto: false, votacion: null, resultados: [], descripciones: {} })
    cargarVotaciones()
  }

  const cancelarResultados = () => {
    setResultadosModal({ abierto: false, votacion: null, resultados: [], descripciones: {} })
  }

  const actualizarDescripcion = (puesto, valor) => {
    setResultadosModal(prev => ({
      ...prev,
      descripciones: {
        ...prev.descripciones,
        [puesto]: valor,
      }
    }))
  }

  // === USUARIOS ===

  const crearUsuario = async () => {
    const { nombre, grado, password } = nuevoUsuario

    if (!nombre || !password) {
      alert('Nombre y contraseña son obligatorios')
      return
    }

    const emailBase = nombre.toLowerCase().replace(/\s+/g, '.') + '@votaciones.local'
    let email = emailBase
    let contador = 1

    let { data: usuarioExistente } = await supabase
      .from('perfiles')
      .select('id')
      .ilike('nombre_completo', nombre)
      .limit(1)

    while (usuarioExistente && usuarioExistente.length > 0) {
      email = `${nombre.toLowerCase().replace(/\s+/g, '.')}.${contador}@votaciones.local`
      contador++
      const { data } = await supabase
        .from('perfiles')
        .select('id')
        .ilike('nombre_completo', email.split('@')[0].replace('.', ' '))
        .limit(1)
      usuarioExistente = data
    }

    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    })

    if (error) {
      alert('Error al crear usuario: ' + error.message)
      return
    }

    const { error: profileError } = await supabase
      .from('perfiles')
      .insert({
        id: data.user.id,
        rol: 'usuario',
        nombre_completo: nombre,
        grado: grado || 'Sin grado',
      })

    if (profileError) {
      alert('Usuario creado, pero error al guardar perfil: ' + profileError.message)
    } else {
      alert(`✅ Usuario creado:\nNombre: ${nombre}\nGrado: ${grado || 'N/A'}\nContraseña: ${password}`)
      setNuevoUsuario({ nombre: '', grado: '', password: '' })
    }
  }

  if (!isAdmin) return <div style={{ padding: '2rem', textAlign: 'center' }}>🚫 No tienes permisos de administrador.</div>

  return (
    <div style={{ padding: '2rem', maxWidth: '1000px', margin: '0 auto' }}>
      <h2 style={{ textAlign: 'center', marginBottom: '2rem' }}>Panel de Administrador</h2>

      {/* Agregar Equipo */}
      <section style={{ background: '#f9f9f9', padding: '1.5rem', borderRadius: '8px', marginBottom: '2rem' }}>
        <h3>➕ Agregar Equipo</h3>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            placeholder="Nombre del equipo"
            value={nuevoEquipo.nombre}
            onChange={(e) => setNuevoEquipo({ ...nuevoEquipo, nombre: e.target.value })}
            style={{ padding: '0.5rem', fontSize: '1rem', flex: 1 }}
          />
          <input
            type="color"
            value={nuevoEquipo.color}
            onChange={(e) => setNuevoEquipo({ ...nuevoEquipo, color: e.target.value })}
            style={{ width: '60px', height: '40px' }}
          />
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setImagenSeleccionada(e.target.files[0])}
            style={{ fontSize: '0.9rem' }}
          />
          <button
            onClick={agregarEquipo}
            style={{
              padding: '0.5rem 1rem',
              backgroundColor: '#3b82f6',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
            }}
          >
            Agregar Equipo
          </button>
        </div>
      </section>

      {/* Crear Votación */}
      <section style={{ background: '#f9f9f9', padding: '1.5rem', borderRadius: '8px', marginBottom: '2rem' }}>
        <h3>🗳️ Crear Votación</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <input
            placeholder="Nombre de la votación"
            value={nuevaVotacion.nombre}
            onChange={(e) => setNuevaVotacion({ ...nuevaVotacion, nombre: e.target.value })}
            style={{ padding: '0.5rem', fontSize: '1rem' }}
          />
          <textarea
            placeholder="Descripción"
            rows="3"
            value={nuevaVotacion.descripcion}
            onChange={(e) => setNuevaVotacion({ ...nuevaVotacion, descripcion: e.target.value })}
            style={{ padding: '0.5rem', fontSize: '1rem' }}
          />
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <input
              type="checkbox"
              checked={nuevaVotacion.permite_multiples_votos}
              onChange={(e) => setNuevaVotacion({ ...nuevaVotacion, permite_multiples_votos: e.target.checked })}
            />
            Permitir múltiples votos (los usuarios podrán votar más de una vez, pero no por el mismo equipo)
          </label>
          <button
            onClick={crearVotacion}
            style={{
              padding: '0.75rem',
              backgroundColor: '#6366f1',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '1rem',
            }}
          >
            Crear Votación
          </button>
        </div>
      </section>

      {/* Crear Usuario */}
      <section style={{ background: '#f0fdf4', padding: '1.5rem', borderRadius: '8px', marginBottom: '2rem' }}>
        <h3>👥 Crear Usuario (para votar)</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <input
            placeholder="Nombre completo (ej: José Tun)"
            value={nuevoUsuario.nombre}
            onChange={(e) => setNuevoUsuario({ ...nuevoUsuario, nombre: e.target.value })}
            style={{ padding: '0.5rem', fontSize: '1rem' }}
          />
          <input
            placeholder="Grado (ej: 5to A)"
            value={nuevoUsuario.grado}
            onChange={(e) => setNuevoUsuario({ ...nuevoUsuario, grado: e.target.value })}
            style={{ padding: '0.5rem', fontSize: '1rem' }}
          />
          <input
            type="password"
            placeholder="Contraseña (se entregará el día del evento)"
            value={nuevoUsuario.password}
            onChange={(e) => setNuevoUsuario({ ...nuevoUsuario, password: e.target.value })}
            style={{ padding: '0.5rem', fontSize: '1rem' }}
          />
          <button
            onClick={crearUsuario}
            style={{
              padding: '0.75rem',
              backgroundColor: '#10b981',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '1rem',
            }}
          >
            ✅ Crear Usuario
          </button>
        </div>
      </section>

      {/* Votaciones */}
      <section style={{ background: '#fff7ed', padding: '1.5rem', borderRadius: '8px', marginBottom: '2rem' }}>
        <h3>📋 Votaciones</h3>
        {votaciones.length === 0 ? (
          <p>No hay votaciones creadas.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {votaciones.map((v) => (
              <div
                key={v.id}
                style={{
                  padding: '1rem',
                  border: '1px solid #ddd',
                  borderRadius: '6px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <strong>{v.nombre}</strong> — {v.descripcion}
                  <div>
                    <small>
                      Estado: {v.activa ? '✅ Activa' : '🔒 Cerrada'} — Múltiples votos: {v.permite_multiples_votos ? '✅ Sí' : '❌ No'}
                    </small>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  {!v.activa && (
                    <button
                      onClick={() => activarVotacion(v.id)}
                      style={{
                        padding: '0.5rem 1rem',
                        backgroundColor: '#3b82f6',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                      }}
                    >
                      Activar
                    </button>
                  )}
                  {v.activa && (
                    <button
                      onClick={() => cerrarVotacion(v.id)}
                      style={{
                        padding: '0.5rem 1rem',
                        backgroundColor: '#ef4444',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                      }}
                    >
                      Cerrar
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Equipos */}
      <section style={{ background: '#f0f9ff', padding: '1.5rem', borderRadius: '8px' }}>
        <h3>🏆 Equipos</h3>
        {equipos.length === 0 ? (
          <p>No hay equipos creados.</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem' }}>
            {equipos.map((e) => (
              <div
                key={e.id}
                style={{
                  padding: '1rem',
                  border: '1px solid #ddd',
                  borderRadius: '8px',
                  textAlign: 'center',
                  backgroundColor: '#ffffff',
                  position: 'relative',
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
                    }}
                  >
                    {e.nombre.charAt(0)}
                  </div>
                )}
                <h4 style={{ marginTop: '0.5rem', color: '#333' }}>{e.nombre}</h4>
                <div style={{ backgroundColor: e.color || '#3b82f6', height: '8px', borderRadius: '4px' }}></div>

                {/* Botones de acción */}
                <div style={{ marginTop: '0.5rem', display: 'flex', gap: '0.25rem', justifyContent: 'center' }}>
                  <button
                    onClick={() => iniciarEdicion(e)}
                    style={{
                      padding: '0.25rem 0.5rem',
                      fontSize: '0.8rem',
                      backgroundColor: '#f59e0b',
                      color: 'white',
                      border: 'none',
                      borderRadius: '3px',
                      cursor: 'pointer',
                    }}
                  >
                    ✏️ Editar
                  </button>
                  <button
                    onClick={() => eliminarEquipo(e.id, e.nombre)}
                    style={{
                      padding: '0.25rem 0.5rem',
                      fontSize: '0.8rem',
                      backgroundColor: '#ef4444',
                      color: 'white',
                      border: 'none',
                      borderRadius: '3px',
                      cursor: 'pointer',
                    }}
                  >
                    🗑️ Eliminar
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Modal de Edición de Equipo */}
      {equipoEditando && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 1000,
        }}>
          <div style={{
            background: 'white',
            padding: '2rem',
            borderRadius: '8px',
            width: '400px',
            maxWidth: '90%',
          }}>
            <h3>✏️ Editar Equipo</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <input
                placeholder="Nombre"
                value={equipoEditando.nombre}
                onChange={(e) => setEquipoEditando({ ...equipoEditando, nombre: e.target.value })}
                style={{ padding: '0.5rem', fontSize: '1rem' }}
              />
              <input
                type="color"
                value={equipoEditando.color}
                onChange={(e) => setEquipoEditando({ ...equipoEditando, color: e.target.value })}
                style={{ width: '60px', height: '40px' }}
              />
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setImagenEditada(e.target.files[0])}
                style={{ fontSize: '0.9rem' }}
              />
              {equipoEditando.imagen_url && !imagenEditada && (
                <img
                  src={equipoEditando.imagen_url}
                  alt="Actual"
                  style={{ width: '100%', height: '100px', objectFit: 'cover', borderRadius: '4px' }}
                />
              )}
              <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                <button
                  onClick={cancelarEdicion}
                  style={{
                    padding: '0.5rem 1rem',
                    backgroundColor: '#6b7280',
                    color: 'white',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: 'pointer',
                  }}
                >
                  Cancelar
                </button>
                <button
                  onClick={guardarEdicion}
                  style={{
                    padding: '0.5rem 1rem',
                    backgroundColor: '#3b82f6',
                    color: 'white',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: 'pointer',
                  }}
                >
                  Guardar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Resultados al Cerrar Votación */}
      {resultadosModal.abierto && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.6)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 1000,
        }}>
          <div style={{
            background: 'white',
            padding: '2rem',
            borderRadius: '8px',
            width: '500px',
            maxHeight: '90vh',
            overflowY: 'auto',
          }}>
            <h3>🎉 Resultados de "{resultadosModal.votacion?.nombre}"</h3>
            <p>Asigna descripciones personalizadas a los puestos:</p>
            {resultadosModal.resultados.length === 0 ? (
              <p>No se registraron votos.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {resultadosModal.resultados.map((res) => (
                  <div key={res.equipo_id} style={{
                    padding: '1rem',
                    border: '1px solid #ddd',
                    borderRadius: '6px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '1rem',
                  }}>
                    <strong>{res.puesto}°</strong>
                    <span>{res.nombre} ({res.votos_obtenidos} votos)</span>
                    <input
                      type="text"
                      placeholder={`Descripción para ${res.puesto}° lugar`}
                      value={resultadosModal.descripciones[res.puesto] || ''}
                      onChange={(e) => actualizarDescripcion(res.puesto, e.target.value)}
                      style={{ flex: 1, padding: '0.3rem', fontSize: '0.9rem' }}
                    />
                  </div>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
              <button
                onClick={cancelarResultados}
                style={{
                  padding: '0.5rem 1rem',
                  backgroundColor: '#6b7280',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                }}
              >
                Cancelar
              </button>
              <button
                onClick={guardarResultados}
                style={{
                  padding: '0.5rem 1rem',
                  backgroundColor: '#10b981',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                }}
              >
                ✅ Guardar Resultados
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}