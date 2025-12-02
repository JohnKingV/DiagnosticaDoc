// src/pages/StudiesPage.jsx
import { useEffect, useMemo, useState, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import Spinner from '../components/ui/Spinner'
import { Toast } from '../components/ui/Toast'
import StudyForm from '../components/estudios/StudyForm'
import {
  listEstudios,
  createEstudio,
  updateEstudio,
  deleteEstudio,
} from '../api/estudios'
import { listMedicos } from '../api/medicos'
import { listPacientes } from '../api/pacientes'
import { parseApiError } from '../api/client'
import { useAuth } from '../auth/AuthContext'

export default function StudiesPage() {
  const auth = useAuth() || {}
  const user = auth.user || null
  const role = user?.role || user?.rol || user?.tipo || null
  const isAdmin = role === 'admin' // ahora solo informativo (no modo demo)

  const [loading, setLoading] = useState(true)
  const [rows, setRows] = useState([])
  const [message, setMessage] = useState('')
  const [editing, setEditing] = useState(null)
  const [modal, setModal] = useState(false)

  const [medicos, setMedicos] = useState([])
  const [pacientes, setPacientes] = useState([])

  // Mejoras UI
  const [search, setSearch] = useState('')
  const [doctorFilter, setDoctorFilter] = useState('all') // all | assigned | unassigned

  const navigate = useNavigate()
  const location = useLocation()

  // If navigated here with a message in location.state, show it once
  useEffect(() => {
    const msg = location?.state?.message
    if (msg) {
      setMessage(msg)
      try {
        // Clear the history state so the message doesn't reappear on refresh
        window.history.replaceState({}, document.title)
      } catch {}
    }
  }, [location])

  // === Helpers ===
  const nombrePaciente = useCallback(
    (p = {}) =>
      [p.nombres, p.apellidos].filter(Boolean).join(' ').trim() ||
      p.nombre ||
      p.full_name ||
      p.email ||
      `#${p.id}`,
    []
  )

  const medicosMap = useMemo(() => {
    const m = new Map()
    medicos.forEach(it =>
      m.set(it.id, it.nombre || it.full_name || it.email || `#${it.id}`)
    )
    return m
  }, [medicos])

  const pacientesMap = useMemo(() => {
    const m = new Map()
    pacientes.forEach(it => m.set(it.id, nombrePaciente(it)))
    return m
  }, [pacientes, nombrePaciente])

  // Métricas visuales
  const total = rows.length
  const totalAsignados = useMemo(
    () => rows.filter(r => Boolean(r.medico_id)).length,
    [rows]
  )
  const totalSinAsignar = total - totalAsignados

  // Formatear fecha en formato español corto
  const fmtFecha = useCallback(v => {
    if (!v) return '—'
    try {
      const fecha = new Date(v)
      if (isNaN(fecha.getTime())) return String(v).slice(0, 10)
      return fecha.toLocaleDateString('es-ES', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    } catch {
      return String(v).slice(0, 10)
    }
  }, [])

  // === Carga inicial ===
  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [estRes, medRes, pacRes] = await Promise.all([
        listEstudios(),
        listMedicos(),
        listPacientes(),
      ])

      // Normalizar estudios
      let estudios = []
      if (Array.isArray(estRes)) {
        estudios = estRes
      } else if (Array.isArray(estRes?.items)) {
        estudios = estRes.items
      } else if (Array.isArray(estRes?.data)) {
        estudios = estRes.data
      }

      estudios.sort((a, b) => (b.id || 0) - (a.id || 0))

      setRows(estudios)
      setMedicos(Array.isArray(medRes) ? medRes : medRes?.items || [])
      setPacientes(Array.isArray(pacRes) ? pacRes : pacRes?.items || [])
    } catch (e) {
      console.error('Error cargando estudios:', e)
      setMessage(`Error: ${parseApiError(e)}`)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    // Ahora TODOS los roles (incluido admin) usan datos reales del backend
    load()
  }, [load])

  // === Guardar / actualizar (CORREGIDO) ===
  const save = useCallback(
    async form => {
      try {
        if (editing) {
          // Actualizamos en la API
          await updateEstudio(editing.id, form)

          // Recargamos la lista desde el backend para asegurar datos frescos
          await load()

          setEditing(null)
          setModal(false)
          setMessage('✓ Estudio actualizado correctamente')
        } else {
          const saved = await createEstudio(form)
          setRows(rs => [saved, ...rs])
          setModal(false)
          setMessage('✓ Estudio creado correctamente')
        }
      } catch (e) {
        setMessage(`Error: ${parseApiError(e)}`)
      }
    },
    [editing, load] // 👈 importante agregar `load`
  )

  // === Eliminar ===
  const remove = useCallback(async id => {
    if (
      !window.confirm(
        '¿Estás seguro de que deseas eliminar este estudio? Esta acción no se puede deshacer.'
      )
    )
      return

    try {
      await deleteEstudio(id)
      setRows(rs => rs.filter(r => r.id !== id))
      setMessage('✓ Estudio eliminado correctamente')
    } catch (e) {
      setMessage(`Error: ${parseApiError(e)}`)
    }
  }, [])

  // === Cancelar edición ===
  const cancelEdit = useCallback(() => {
    setEditing(null)
  }, [])

  // === Filtrado y búsqueda ===
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()

    return rows.filter(r => {
      const hasDoctor = Boolean(r.medico_id)
      if (doctorFilter === 'assigned' && !hasDoctor) return false
      if (doctorFilter === 'unassigned' && hasDoctor) return false

      if (!q) return true

      const pacienteName =
        r.paciente_nombre ||
        pacientesMap.get(r.paciente_id) ||
        `Paciente ${r.paciente_id}`

      const medicoName =
        r.medico_nombre ||
        (r.medico_id ? medicosMap.get(r.medico_id) : '') ||
        ''

      const titulo = r.titulo || ''
      const idStr = String(r.id ?? '')

      const hayMatch =
        pacienteName.toLowerCase().includes(q) ||
        titulo.toLowerCase().includes(q) ||
        medicoName.toLowerCase().includes(q) ||
        idStr.includes(q)

      return hayMatch
    })
  }, [rows, search, doctorFilter, pacientesMap, medicosMap])

  const totalFiltrado = filteredRows.length

  // ============================
  // VISTA ÚNICA (medico + admin)
  // ============================
  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
      {/* Header de página */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-sky-600 uppercase">
            Módulo de estudios
          </p>
          <div className="flex items-center gap-2 mt-1">
            <h1 className="text-2xl font-semibold text-slate-900">
              Estudios de imagenología
            </h1>
            {total > 0 && (
              <span className="inline-flex items-center rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-medium text-sky-700 border border-sky-100">
                {`Activos: ${total}`}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500 max-w-xl">
            Registra y gestiona los estudios de imagenología. Desde aquí puedes
            crear nuevos estudios, asignar médicos y acceder rápidamente a sus
            informes e imágenes asociadas.
          </p>
        </div>

        <div className="flex flex-col sm:items-end gap-2">
          <button
            className="btn-primary inline-flex items-center gap-2 text-sm"
            onClick={() => {
              setEditing(null)
              setModal(true)
            }}
          >
            <span className="hidden sm:inline">Nuevo estudio</span>
            <span className="sm:hidden">Nuevo</span>
          </button>

          {editing && (
            <button
              onClick={cancelEdit}
              className="btn-secondary text-xs"
              aria-label="Cancelar edición"
            >
              Cancelar edición
            </button>
          )}
        </div>
      </div>

      {/* Modal de creación / edición */}
      {modal && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => {
            setModal(false)
            setEditing(null)
          }}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl border border-sky-100/80"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-slate-100 bg-sky-25/60">
              <div>
                <h2 className="text-lg font-semibold text-sky-900">
                  {editing ? `Editar estudio #${editing.id}` : 'Nuevo estudio'}
                </h2>
              </div>
              <button
                type="button"
                className="text-slate-400 hover:text-slate-600 text-xl leading-none"
                onClick={() => {
                  setModal(false)
                  setEditing(null)
                }}
                aria-label="Cerrar"
              >
                ×
              </button>
            </div>

            <div className="px-6 py-5">
              <StudyForm
                initial={editing || undefined}
                onSubmit={save}
                onCancel={() => {
                  setModal(false)
                  setEditing(null)
                }}
                medicos={medicos}
                pacientes={pacientes}
              />
            </div>
          </div>
        </div>
      )}

      {/* Resumen visual / métricas */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl border border-sky-100 bg-gradient-to-br from-sky-25 to-sky-50/70 px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-sky-600 uppercase tracking-wide">
              Total estudios
            </p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">
              {total}
            </p>
          </div>
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-white shadow-sm text-xs font-semibold text-sky-600 border border-sky-100">
            Rx
          </span>
        </div>

        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/40 px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-emerald-700 uppercase tracking-wide">
              Con médico asignado
            </p>
            <p className="mt-1 text-xl font-semibold text-emerald-900">
              {totalAsignados}
            </p>
          </div>
          <span className="inline-flex h-7 px-2 items-center rounded-full bg-emerald-100 text-[11px] font-medium text-emerald-800 border border-emerald-200">
            Listos para informar
          </span>
        </div>

        <div className="rounded-2xl border border-amber-100 bg-amber-50/60 px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-amber-700 uppercase tracking-wide">
              Sin médico asignado
            </p>
            <p className="mt-1 text-xl font-semibold text-amber-900">
              {totalSinAsignar}
            </p>
          </div>
          <span className="inline-flex h-7 px-2 items-center rounded-full bg-white text-[11px] font-medium text-amber-700 border border-amber-200">
            Pendientes de asignar
          </span>
        </div>
      </div>

      {/* Layout: Form arriba, tabla abajo */}
      <div className="space-y-4">
        {/* Nota: el formulario de crear/editar ahora abre en modal */}

        {/* Tarjeta: Tabla de estudios */}
        <div className="card bg-white/95 border border-sky-100/80 rounded-2xl shadow-sm overflow-hidden">
          {/* Header tabla + filtros */}
          <div className="px-5 pt-4 pb-3 space-y-3 border-b border-sky-50 bg-sky-25/50">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-sky-900">
                  Lista de estudios disponibles
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 max-w-xl">
                  Visualiza los estudios registrados, filtra por médico asignado
                  y busca por paciente, título, médico o ID. Haz clic en “Ver
                  informe” para revisar el resultado clínico.
                </p>
              </div>

              {total > 0 && (
                <span className="inline-flex items-center rounded-full bg-white/80 px-3 py-1 text-[11px] font-medium text-sky-700 border border-sky-100 shadow-xs">
                  {totalFiltrado === total
                    ? `${total} ${
                        total === 1 ? 'estudio visible' : 'estudios visibles'
                      }`
                    : `${totalFiltrado} de ${total} estudios filtrados`}
                </span>
              )}
            </div>

            {/* Filtros: búsqueda + estado médico */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              {/* Buscador */}
              <div className="w-full sm:max-w-md">
                <label className="sr-only" htmlFor="search-estudios">
                  Buscar estudios
                </label>
                <div className="relative">
                  <input
                    id="search-estudios"
                    type="text"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Buscar por paciente, título, médico o ID..."
                    className="w-full rounded-xl border border-sky-100 bg-white/90 px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400/60 focus:border-sky-300"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-slate-400 hover:text-slate-600"
                    >
                      Limpiar
                    </button>
                  )}
                </div>
              </div>

              {/* Filtro por médico asignado */}
              <div className="flex flex-col items-stretch sm:items-end gap-1">
                <div className="inline-flex rounded-full bg-sky-25 border border-sky-100 p-0.5 text-[11px] font-medium text-sky-700">
                  <button
                    type="button"
                    onClick={() => setDoctorFilter('all')}
                    className={
                      'px-3 py-1 rounded-full transition ' +
                      (doctorFilter === 'all'
                        ? 'bg-white shadow-sm text-sky-900'
                        : 'text-sky-600 hover:text-sky-900')
                    }
                  >
                    Todos
                  </button>
                  <button
                    type="button"
                    onClick={() => setDoctorFilter('assigned')}
                    className={
                      'px-3 py-1 rounded-full transition ' +
                      (doctorFilter === 'assigned'
                        ? 'bg-white shadow-sm text-sky-900'
                        : 'text-sky-600 hover:text-sky-900')
                    }
                  >
                    Con médico
                  </button>
                  <button
                    type="button"
                    onClick={() => setDoctorFilter('unassigned')}
                    className={
                      'px-3 py-1 rounded-full transition ' +
                      (doctorFilter === 'unassigned'
                        ? 'bg-white shadow-sm text-sky-900'
                        : 'text-sky-600 hover:text-sky-900')
                    }
                  >
                    Sin médico
                  </button>
                </div>
                <div className="flex items-center gap-2 text-[10px] text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />{' '}
                    Asignado
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-amber-400" />{' '}
                    Pendiente
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Contenido tabla */}
          {loading ? (
            <div className="flex justify-center py-10">
              <Spinner />
            </div>
          ) : (
            <div className="px-3 pb-4 bg-sky-25/40">
              <div className="border border-sky-100 rounded-2xl overflow-hidden bg-white/80 backdrop-blur-sm">
                {filteredRows.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table
                      className="min-w-full text-sm"
                      aria-label="Tabla de estudios"
                    >
                      <thead className="bg-sky-50/90">
                        <tr>
                          {['Paciente', 'Título', 'Fecha', 'Médico', 'Acciones'].map(
                            h => (
                              <th
                                key={h}
                                className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-sky-900/80"
                              >
                                {h}
                              </th>
                            )
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-sky-50">
                        {filteredRows.map(r => {
                          const hasDoctor = Boolean(r.medico_id)
                          const medicoName =
                            r.medico_nombre ||
                            (r.medico_id ? medicosMap.get(r.medico_id) : null)

                          return (
                            <tr
                              key={r.id}
                              className={
                                'transition-colors ' +
                                (hasDoctor
                                  ? 'hover:bg-sky-50/80'
                                  : 'bg-amber-25/40 hover:bg-amber-50/50')
                              }
                            >
                              {/* Paciente */}
                              <td className="px-4 py-3 align-top">
                                <div className="flex items-start gap-2">
                                  <span
                                    className={
                                      'mt-1 h-2.5 w-2.5 rounded-full ' +
                                      (hasDoctor
                                        ? 'bg-emerald-400'
                                        : 'bg-amber-400')
                                    }
                                  />
                                  <div>
                                    <div className="font-medium text-sky-900">
                                      {r.paciente_nombre ||
                                        pacientesMap.get(r.paciente_id) ||
                                        `Paciente ${r.paciente_id}`}
                                    </div>
                                    <div className="text-[11px] text-slate-400">
                                      ID estudio #{r.id}
                                    </div>
                                  </div>
                                </div>
                              </td>

                              {/* Título */}
                              <td className="px-4 py-3 align-top max-w-xs">
                                {r.titulo ? (
                                  <span className="text-sky-800 font-medium line-clamp-2">
                                    {r.titulo}
                                  </span>
                                ) : (
                                  <span className="text-sky-400 italic">
                                    Sin título
                                  </span>
                                )}
                              </td>

                              {/* Fecha */}
                              <td className="px-4 py-3 align-top">
                                <span className="inline-flex items-center rounded-full border border-sky-100 bg-sky-50/60 px-2.5 py-1 text-xs font-medium text-sky-800">
                                  {fmtFecha(r.fecha_estudio)}
                                </span>
                              </td>

                              {/* Médico */}
                              <td className="px-4 py-3 align-top">
                                {hasDoctor && medicoName ? (
                                  <div className="flex flex-col gap-0.5">
                                    <span className="text-slate-800 font-medium">
                                      {medicoName}
                                    </span>
                                    <span className="inline-flex w-fit items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 border border-emerald-100">
                                      Médico asignado
                                    </span>
                                  </div>
                                ) : (
                                  <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 border border-amber-100">
                                    Sin médico asignado
                                  </span>
                                )}
                              </td>

                              {/* Acciones */}
                              <td className="px-4 py-3 align-top">
                                <div className="flex flex-wrap items-center gap-2 justify-end">
                                  <button
                                    className="btn-ghost text-xs"
                                    onClick={() => {
                                      setEditing(r)
                                      setModal(true)
                                    }}
                                    aria-label={`Editar estudio ${r.titulo || r.id}`}
                                  >
                                    Editar
                                  </button>
                                  <button
                                    className="btn-danger text-xs"
                                    onClick={() => remove(r.id)}
                                    aria-label={`Eliminar estudio ${
                                      r.titulo || r.id
                                    }`}
                                  >
                                    Borrar
                                  </button>
                                  <button
                                    className="btn text-xs"
                                    onClick={() =>
                                      navigate(`/ver-informe/${r.id}`)
                                    }
                                    aria-label={`Ver informe del estudio ${
                                      r.titulo || r.id
                                    }`}
                                  >
                                    Ver informe
                                  </button>
                                </div>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-10 text-center text-sky-400">
                    {total === 0 ? (
                      <div className="max-w-md mx-auto space-y-1">
                        <p className="text-base mb-1 font-medium text-slate-800">
                          No hay estudios registrados
                        </p>
                        <p className="text-sm text-slate-500">
                          Crea tu primer estudio usando el formulario de arriba.
                          Una vez creado, podrás subir Rx y generar informes.
                        </p>
                      </div>
                    ) : (
                      <div className="max-w-md mx-auto space-y-1">
                        <p className="text-base mb-1 font-medium text-slate-800">
                          No encontramos estudios que coincidan
                        </p>
                        <p className="text-sm text-slate-500">
                          Ajusta el texto de búsqueda o los filtros de médico
                          para ver más resultados.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {message && (
        <Toast message={message} onClose={() => setMessage('')} />
      )}
    </div>
  )
}
