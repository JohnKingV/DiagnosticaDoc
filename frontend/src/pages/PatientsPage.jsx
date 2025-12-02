// src/pages/PatientsPage.jsx
import { useEffect, useMemo, useState } from 'react'
import Spinner from '../components/ui/Spinner'
import { Toast } from '../components/ui/Toast'
import PatientsTable from '../components/pacientes/PatientsTable'
import PatientForm from '../components/pacientes/PatientForm'
import {
  listPacientes,
  createPaciente,
  updatePaciente,
  deletePaciente,
} from '../api/pacientes'
import { parseApiError } from '../api/client'

export default function PatientsPage() {
  const [loading, setLoading] = useState(true)
  const [rows, setRows] = useState([])
  const [message, setMessage] = useState('')
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [search, setSearch] = useState('')

  // ======================
  // Carga inicial
  // ======================
  async function load() {
    setLoading(true)
    try {
      const data = await listPacientes()
      setRows(data || [])
    } catch (e) {
      setMessage(`Error: ${parseApiError(e)}`)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  // ======================
  // Crear / actualizar
  // ======================
  async function handleSave(payload) {
    try {
      if (editing) {
        const saved = await updatePaciente(editing.id, payload)
        setRows(rs => rs.map(r => (r.id === saved.id ? saved : r)))
        setMessage('✓ Paciente actualizado correctamente')
      } else {
        const saved = await createPaciente(payload)
        setRows(rs => [saved, ...rs])
        setMessage('✓ Paciente creado correctamente')
      }

      try {
        window.localStorage.setItem(
          'pacienteSeleccionado',
          JSON.stringify(editing || {})
        )
      } catch {}

      setModal(false)
      setEditing(null)
    } catch (e) {
      setMessage(`Error: ${parseApiError(e)}`)
    }
  }

  // ======================
  // Eliminar paciente
  // ======================
  async function handleDelete(row) {
    const nombreCompleto =
      `${row.nombres ?? ''} ${row.apellidos ?? ''}`.trim() || 'este paciente'

    if (!confirm(`¿Eliminar definitivamente a ${nombreCompleto}?`)) return

    try {
      await deletePaciente(row.id)
      setRows(rs => rs.filter(r => r.id !== row.id))
      setMessage('✓ Paciente eliminado correctamente')
    } catch (e) {
      setMessage(`Error: ${parseApiError(e)}`)
    }
  }

  // ======================
  // Métricas y filtros
  // ======================
  const total = rows.length
  const totalConDocumento = useMemo(
    () => rows.filter(p => Boolean(p.documento)).length,
    [rows]
  )
  const totalSinDocumento = total - totalConDocumento

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return rows

    return rows.filter(p => {
      const nombres = (p.nombres || '').toLowerCase()
      const apellidos = (p.apellidos || '').toLowerCase()
      const doc = (p.documento || '').toLowerCase()
      const email = (p.email || '').toLowerCase()
      const full = `${nombres} ${apellidos} ${doc} ${email}`
      return full.includes(q)
    })
  }, [rows, search])

  const totalFiltrado = filteredRows.length

  // ======================
  // Render
  // ======================
  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
      {/* Header de página (simple) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-sky-600 uppercase">
            Módulo de pacientes
          </p>
          <div className="flex items-center gap-2 mt-1">
            <h1 className="text-2xl font-semibold text-slate-900">
              Pacientes
            </h1>
            {total > 0 && (
              <span className="inline-flex items-center rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-medium text-sky-700 border border-sky-100">
                {total === 1 ? '1 paciente' : `${total} pacientes`}
              </span>
            )}
          </div>
        </div>

        <button
          className="btn-primary inline-flex items-center gap-2 text-sm"
          onClick={() => {
            setEditing(null)
            setModal(true)
          }}
        >
          <span className="hidden sm:inline">Nuevo paciente</span>
          <span className="sm:hidden">Nuevo</span>
        </button>
      </div>

      {/* Tarjetas métricas (como tu screenshot) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl border border-sky-100 bg-gradient-to-br from-sky-25 to-sky-50/70 px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-sky-600 uppercase tracking-wide">
              Total pacientes
            </p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">
              {total}
            </p>
          </div>
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-white shadow-sm text-xs font-semibold text-sky-600 border border-sky-100">
            Px
          </span>
        </div>
      </div>

      {/* Card tabla de pacientes (solo buscador + tabla) */}
      <div className="card bg-white/95 border border-sky-100/80 rounded-2xl shadow-sm overflow-hidden">
        {/* Header + buscador */}
        <div className="px-5 pt-4 pb-3 border-b border-sky-50 bg-sky-25/50 space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-base font-semibold text-sky-900">
              Lista de pacientes
            </h2>

            {total > 0 && (
              <span className="inline-flex items-center rounded-full bg-white/80 px-3 py-1 text-[11px] font-medium text-sky-700 border border-sky-100 shadow-xs">
                {totalFiltrado === total
                  ? `${total} pacientes visibles`
                  : `${totalFiltrado} de ${total} pacientes filtrados`}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="w-full sm:max-w-md">
              <label className="sr-only" htmlFor="search-pacientes">
                Buscar pacientes
              </label>
              <div className="relative">
                <input
                  id="search-pacientes"
                  type="text"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Buscar por nombre, apellidos, RUT o correo..."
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
          </div>
        </div>

        {/* Contenido tabla */}
        <div className="px-4 pb-4 pt-2 bg-sky-25/40">
          {loading ? (
            <div className="flex justify-center py-10">
              <Spinner />
            </div>
          ) : (
            <div className="rounded-2xl border border-sky-50 bg-white/90 overflow-hidden">
              <div className="overflow-x-auto">
                <PatientsTable
                  rows={filteredRows}
                  onEdit={r => {
                    setEditing(r)
                    setModal(true)
                  }}
                  onDelete={handleDelete}
                />
              </div>

              {total === 0 && (
                <div className="py-8 text-center text-sky-400 text-sm">
                  No hay pacientes registrados. Crea uno con el botón
                  <span className="font-semibold"> “Nuevo paciente”</span>.
                </div>
              )}

              {total > 0 && filteredRows.length === 0 && (
                <div className="py-8 text-center text-sky-400 text-sm">
                  No encontramos pacientes que coincidan con tu búsqueda.
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modal de creación / edición */}
      {modal && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setModal(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl border border-sky-100/80"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-slate-100 bg-sky-25/60">
              <div>
                <h2 className="text-lg font-semibold text-sky-900">
                  {editing ? 'Editar paciente' : 'Nuevo paciente'}
                </h2>
              </div>
              <button
                type="button"
                className="text-slate-400 hover:text-slate-600 text-xl leading-none"
                onClick={() => setModal(false)}
                aria-label="Cerrar"
              >
                ×
              </button>
            </div>

            <div className="px-6 py-5">
              <PatientForm
                initial={editing || undefined}
                onSubmit={handleSave}
                onCancel={() => setModal(false)}
              />
            </div>
          </div>
        </div>
      )}

      <Toast message={message} onClose={() => setMessage('')} />
    </div>
  )
}
