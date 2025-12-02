// src/pages/Medicos.jsx
import { useEffect, useMemo, useState } from "react"
import { useAuth } from "../auth/AuthContext"
import { parseApiError } from "../api/client"
import {
  listMedicos,
  createMedico,
  updateMedico,
  deleteMedico,
} from "../api/medicos" // 👈 ajusta si tus nombres son distintos
import Spinner from "../components/ui/Spinner"
import { Toast } from "../components/ui/Toast"
import DoctorForm from "../components/medicos/DoctorForm"

export default function Medicos() {
  const auth = useAuth() || {}
  const user = auth.user || null
  const role = user?.role || user?.rol || user?.tipo || null
  const isAdmin = role === "admin"

  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState("")
  const [search, setSearch] = useState("")

  // Estado para formulario (crear / editar)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null) // null = crear, objeto = editar
  const [saving, setSaving] = useState(false)

  // Cargar médicos desde backend
  useEffect(() => {
    async function load() {
      setLoading(true)
      try {
        const res = await listMedicos()

        let data = []
        if (Array.isArray(res)) {
          data = res
        } else if (Array.isArray(res?.items)) {
          data = res.items
        } else if (Array.isArray(res?.data)) {
          data = res.data
        }

        data.sort((a, b) => (b.id || 0) - (a.id || 0))
        setRows(data)
      } catch (e) {
        console.error("Error cargando médicos:", e)
        setMessage(`Error: ${parseApiError(e)}`)
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [])

  const total = rows.length

  // Búsqueda (nombre, especialidad, egresado, email)
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return rows

    return rows.filter((m) => {
      const nombre = (m.nombre || m.full_name || "").toLowerCase()
      const email = (m.email || "").toLowerCase()
      const especialidad = (m.especialidad || "").toLowerCase()
      const egresado =
        (m.registro_colegio || m.egresado_de || "").toLowerCase()

      return (
        nombre.includes(q) ||
        email.includes(q) ||
        especialidad.includes(q) ||
        egresado.includes(q)
      )
    })
  }, [rows, search])

  const totalFiltrado = filteredRows.length

  // Abrir formulario en modo CREAR
  function openCreate() {
    setEditing(null)
    setShowForm(true)
  }

  // Abrir formulario en modo EDITAR
  function openEdit(medico) {
    setEditing(medico)
    setShowForm(true)
  }

  // Cerrar formulario
  function handleCancelForm() {
    setShowForm(false)
    setEditing(null)
  }

  // Guardar (crear o editar) desde DoctorForm
  async function handleSubmitForm(payload) {
    setSaving(true)
    try {
      if (editing && editing.id) {
        // EDITAR
        const updated = await updateMedico(editing.id, payload)
        setRows((rs) => rs.map((r) => (r.id === updated.id ? updated : r)))
        setMessage("✓ Médico actualizado correctamente")
      } else {
        // CREAR
        const created = await createMedico(payload)
        setRows((rs) => [created, ...rs])
        setMessage("✓ Médico creado correctamente")
      }
      setShowForm(false)
      setEditing(null)
    } catch (e) {
      console.error("Error guardando médico:", e)
      setMessage(`Error: ${parseApiError(e)}`)
    } finally {
      setSaving(false)
    }
  }

  // Eliminar médico
  async function handleDelete(id) {
    if (
      !window.confirm(
        "¿Estás seguro de que deseas eliminar este médico? Esta acción no se puede deshacer."
      )
    ) {
      return
    }

    try {
      await deleteMedico(id)
      setRows((rs) => rs.filter((r) => r.id !== id))
      setMessage("✓ Médico eliminado correctamente")
    } catch (e) {
      console.error("Error eliminando médico:", e)
      setMessage(`Error: ${parseApiError(e)}`)
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
      {/* Header página */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-sky-600 uppercase">
            Módulo de médicos
          </p>
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            <h1 className="text-2xl font-semibold text-slate-900">
              Médicos registrados
            </h1>
            {total > 0 && (
              <span className="inline-flex items-center rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-medium text-sky-700 border border-sky-100">
                {total} {total === 1 ? "médico" : "médicos"}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500 max-w-xl">
            Visualiza y gestiona el equipo médico registrado en DiagnosticaDoc.
            Como administrador puedes crear, editar y eliminar médicos.
          </p>
        </div>

        {/* Botón crear médico (solo admin) */}
        {isAdmin && (
          <div className="flex sm:items-center">
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white px-4 py-2.5 text-sm font-medium shadow-sm transition"
            >
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-sky-600/80 text-xs">
                +
              </span>
              <span>Crear médico</span>
            </button>
          </div>
        )}
      </div>

      {/* Card con DoctorForm (crear/editar) */}
      {isAdmin && showForm && (
        <div className="bg-white/95 rounded-2xl shadow-sm border border-sky-100/80 overflow-hidden">
          <div className="px-5 pt-4 pb-3 border-b border-sky-50 flex items-center justify-between gap-2 bg-sky-25/60">
            <div>
              <div className="inline-flex items-center rounded-full bg-sky-25 px-2.5 py-0.5 text-[11px] font-medium text-sky-700 border border-sky-100">
                <span className="mr-1 h-1.5 w-1.5 rounded-full bg-sky-500" />
                {editing ? "Editar médico" : "Nuevo médico"}
              </div>
              <h2 className="text-sm font-semibold text-slate-900 mt-1">
                {editing
                  ? editing.nombre || `Médico #${editing.id}`
                  : "Registro básico de médico"}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 max-w-xl">
                Completa los datos del profesional. Puedes definir
                especialidad, egreso y horarios de atención.
              </p>
            </div>

            <button
              type="button"
              onClick={handleCancelForm}
              className="text-xs text-slate-500 hover:text-slate-700"
            >
              Cerrar
            </button>
          </div>

          <div className="px-5 py-4 bg-sky-25/30">
            <DoctorForm
              initial={editing || undefined}
              onSubmit={handleSubmitForm}
              saving={saving}
              onCancel={handleCancelForm}
            />
          </div>
        </div>
      )}

      {/* Filtros / búsqueda */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full sm:max-w-md">
          <label className="sr-only" htmlFor="search-medicos">
            Buscar médicos
          </label>
          <div className="relative">
            <input
              id="search-medicos"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre, especialidad, egresado o email..."
              className="w-full rounded-xl border border-sky-100 bg-white/90 px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400/60 focus:border-sky-300"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-slate-400 hover:text-slate-600"
              >
                Limpiar
              </button>
            )}
          </div>
        </div>

        {total > 0 && (
          <span className="inline-flex items-center rounded-full bg-white/80 px-3 py-1 text-[11px] font-medium text-sky-700 border border-sky-100 shadow-xs">
            {totalFiltrado === total
              ? `${total} ${
                  total === 1 ? "médico visible" : "médicos visibles"
                }`
              : `${totalFiltrado} de ${total} médicos filtrados`}
          </span>
        )}
      </div>

      {/* Tabla / listado */}
      <div className="bg-white/95 border border-sky-100/80 rounded-2xl shadow-sm overflow-hidden">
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
                    aria-label="Tabla de médicos"
                  >
                    <thead className="bg-sky-50/90">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-sky-900/80">
                          Nombre
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-sky-900/80">
                          Especialidad
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-sky-900/80">
                          Egresado de
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-sky-900/80">
                          Email
                        </th>
                        {isAdmin && (
                          <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-sky-900/80">
                            Acciones
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sky-50">
                      {filteredRows.map((m) => (
                        <tr
                          key={m.id}
                          className="hover:bg-sky-50/80 transition-colors"
                        >
                          {/* Nombre */}
                          <td className="px-4 py-3 align-top">
                            <div className="flex flex-col">
                              <span className="font-medium text-slate-900">
                                {m.nombre || m.full_name || "Sin nombre"}
                              </span>
                              {m.id && (
                                <span className="text-[11px] text-slate-400">
                                  ID médico #{m.id}
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Especialidad */}
                          <td className="px-4 py-3 align-top">
                            {m.especialidad ? (
                              <span className="inline-flex items-center rounded-full bg-sky-50 px-2.5 py-1 text-[11px] font-medium text-sky-800 border border-sky-100">
                                {m.especialidad}
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400 italic">
                                Sin especialidad registrada
                              </span>
                            )}
                          </td>

                          {/* Egresado de */}
                          <td className="px-4 py-3 align-top">
                            {m.registro_colegio || m.egresado_de ? (
                              <span className="text-sm text-slate-800">
                                {m.registro_colegio || m.egresado_de}
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400 italic">
                                No informado
                              </span>
                            )}
                          </td>

                          {/* Email */}
                          <td className="px-4 py-3 align-top">
                            {m.email ? (
                              <a
                                href={`mailto:${m.email}`}
                                className="text-sm text-sky-700 hover:text-sky-900 underline underline-offset-2"
                              >
                                {m.email}
                              </a>
                            ) : (
                              <span className="text-xs text-slate-400 italic">
                                Sin correo
                              </span>
                            )}
                          </td>

                          {/* Acciones (solo admin) */}
                          {isAdmin && (
                            <td className="px-4 py-3 align-top">
                              <div className="flex flex-wrap items-center gap-2 justify-end">
                                <button
                                  type="button"
                                  className="btn-ghost text-xs"
                                  onClick={() => openEdit(m)}
                                >
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  className="btn-danger text-xs"
                                  onClick={() => handleDelete(m.id)}
                                >
                                  Eliminar
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-10 text-center text-sky-400">
                  {total === 0 ? (
                    <div className="max-w-md mx-auto space-y-1">
                      <p className="text-base mb-1 font-medium text-slate-800">
                        No hay médicos registrados
                      </p>
                      <p className="text-sm text-slate-500">
                        {isAdmin
                          ? "Como administrador, puedes crear médicos usando el botón “Crear médico”."
                          : "Contacta al administrador para registrar nuevos médicos en la plataforma."}
                      </p>
                    </div>
                  ) : (
                    <div className="max-w-md mx-auto space-y-1">
                      <p className="text-base mb-1 font-medium text-slate-800">
                        No encontramos médicos que coincidan
                      </p>
                      <p className="text-sm text-slate-500">
                        Ajusta el texto de búsqueda para ver más resultados.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {message && <Toast message={message} onClose={() => setMessage("")} />}
    </div>
  )
}
