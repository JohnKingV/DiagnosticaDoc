// src/pages/ReportsPage.jsx
import { useEffect, useState, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import Spinner from "../components/ui/Spinner"
import { Toast } from "../components/ui/Toast"

import {
  listInformes,
  createInforme,
  updateInforme,
  deleteInforme,
} from "../api/informes"
import { listEstudios } from "../api/estudios"
import { listPacientes } from "../api/pacientes"
import { parseApiError } from "../api/client"
import { useAuth } from "../auth/AuthContext"

// =======================================
// Helpers
// =======================================

function formatPct(value) {
  if (value == null) return null
  let num = Number(value)
  if (Number.isNaN(num)) return null
  if (num >= 0 && num <= 1) num = num * 100
  return `${Math.round(num)}%`
}

function formatContenidoResumen(raw) {
  if (!raw) return "Sin contenido"
  const trimmed = String(raw).trim()
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return trimmed

  try {
    const obj = JSON.parse(trimmed)
    const fuente = obj.fuente || obj.source || null
    const resumen = obj.resumen || obj.summary || null
    const res = obj.resultado || obj.result || {}
    const normal = res.normal
    const tb = res.tuberculosis ?? res.tb
    const parts = []

    if (fuente) parts.push(`Fuente: ${fuente}`)
    if (resumen) parts.push(resumen)
    if (normal != null || tb != null) {
      parts.push(`Normal: ${formatPct(normal)} · TB: ${formatPct(tb)}`)
    }

    if (parts.length > 0) return parts.join(" · ")

    const keys = Object.keys(obj)
    if (keys.length > 0) {
      return keys
        .slice(0, 3)
        .map((k) => `${k}: ${typeof obj[k] === "object" ? "[…]" : String(obj[k])}`)
        .join(" · ")
    }
    return trimmed
  } catch {
    return trimmed
  }
}

function formatDate(value) {
  if (!value) return "-"
  try {
    const d = new Date(value)
    if (Number.isNaN(d.getTime())) return String(value)
    return d.toLocaleString("es-CL", { dateStyle: "medium" })
  } catch {
    return String(value)
  }
}

function isSameDay(d1, d2) {
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  )
}

function estadoChip(estado) {
  switch (Number(estado)) {
    case 1:
      return { label: "Borrador", bg: "bg-gray-100 text-gray-600 border-gray-300" }
    case 2:
      return { label: "En revisión", bg: "bg-blue-100 text-blue-700 border-blue-300" }
    case 3:
      return { label: "Final", bg: "bg-emerald-100 text-emerald-700 border-emerald-300" }
    default:
      return {
        label: `Estado ${estado}`,
        bg: "bg-slate-100 text-slate-600 border-slate-300",
      }
  }
}

const EMPTY_FORM = {
  id: null,
  estudio_id: "",
  estado_id: 1,
  contenido: "",
  contenido_raw: null,
  observaciones: "",
}

// =======================================
// COMPONENTE PRINCIPAL
// =======================================

export default function ReportsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [rows, setRows] = useState([])
  const [estudios, setEstudios] = useState([])
  const [pacientes, setPacientes] = useState([])

  const [form, setForm] = useState(EMPTY_FORM)
  const [editingId, setEditingId] = useState(null)

  const [error, setError] = useState("")
  const [message, setMessage] = useState("")
  const [search, setSearch] = useState("")
  const [filterEstado, setFilterEstado] = useState("todos")
  const [filterMode, setFilterMode] = useState("all")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")
  const [submitting, setSubmitting] = useState(false)

  const [panelOpen, setPanelOpen] = useState(false)

  // Roles
  const role = user?.role ? String(user.role).toLowerCase() : null
  const isMedico = role === "medico"
  const isAdmin = role === "admin"
  const puedeEditar = isMedico
  const puedeBorrar = isMedico || isAdmin

  // Obtener medicoId
  const medicoId = useMemo(() => {
    if (!isMedico || !user) return null
    return (
      user.medico_id ??
      user.medico?.id ??
      user.medicoId ??
      user.profile?.medico_id ??
      null
    )
  }, [user, isMedico])

  useEffect(() => {
    if (isMedico && !medicoId) {
      setError()
    }
  }, [isMedico, medicoId])

  // ===============================
  // CARGA INICIAL CORREGIDA
  // ===============================

  useEffect(() => {
    let cancel = false

    async function load() {
      try {
        setLoading(true)

        const [est, pac] = await Promise.all([
          listEstudios(),
          listPacientes(),
        ])

        let inf = []

        if (isAdmin) {
          inf = await listInformes()
        } else if (isMedico && user?.id) {
          inf = await listInformes({ creado_por_id: user.id })
        } else {
          inf = await listInformes()
        }

        if (cancel) return

        setRows(inf || [])
        setEstudios(est || [])
        setPacientes(pac || [])
      } catch (e) {
        if (!cancel) setError(parseApiError(e))
      } finally {
        if (!cancel) setLoading(false)
      }
    }

    load()
    return () => (cancel = true)
  }, [isMedico, isAdmin, user])

  // ===============================
  // Maps auxiliares
  // ===============================

  const pacientesMap = useMemo(() => {
    const m = new Map()
    pacientes.forEach((p) => {
      m.set(
        p.id,
        [p.nombres, p.apellidos].filter(Boolean).join(" ").trim() ||
          p.nombre_completo ||
          p.full_name ||
          `Paciente #${p.id}`
      )
    })
    return m
  }, [pacientes])

  // ===============================
  // Handlers
  // ===============================

  const handleChange = (f, v) => setForm((p) => ({ ...p, [f]: v }))

  const handleNew = () => {
    setForm(EMPTY_FORM)
    setEditingId(null)
    setPanelOpen(true)
  }

  const handleEdit = (row) => {
    setEditingId(row.id)
    // Mostrar contenido legible en el textarea (no JSON crudo)
    const contenidoLegible = formatContenidoResumen(row.contenido) || ""
    setForm({
      id: row.id,
      estudio_id: row.estudio_id || "",
      estado_id: row.estado_id || 1,
      contenido: contenidoLegible,
      // Preservar JSON original para enviar al guardar
      contenido_raw: row.contenido || null,
      observaciones: row.observaciones || "",
    })
    setPanelOpen(true)
  }

  async function handleDelete(row) {
    if (!window.confirm("¿Eliminar informe?")) return

    try {
      await deleteInforme(row.id)
      setRows((prev) => prev.filter((x) => x.id !== row.id))
      if (editingId === row.id) handleNew()
      setMessage("Informe eliminado.")
    } catch (e) {
      setError(parseApiError(e))
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (submitting) return
    setSubmitting(true)

    try {
      // Si existe contenido_raw (JSON original), preservarlo al enviar.
      const contenidoParaEnviar = form.contenido_raw ? form.contenido_raw : form.contenido.trim()

      const payload = {
        estudio_id: form.estudio_id ? Number(form.estudio_id) : null,
        estado_id: Number(form.estado_id),
        contenido: contenidoParaEnviar,
        observaciones: form.observaciones?.trim() || null,
      }

      let saved
      if (editingId) {
        saved = await updateInforme(editingId, payload)
        setRows((prev) => prev.map((x) => (x.id === editingId ? saved : x)))
        setMessage("Informe actualizado.")
      } else {
        saved = await createInforme(payload)
        setRows((prev) => [saved, ...prev])
        setMessage("Informe creado.")
      }

      setEditingId(saved.id)
      // Mantener la vista del contenido en versión legible, pero preservar el raw
      setForm({
        id: saved.id,
        estudio_id: saved.estudio_id || "",
        estado_id: saved.estado_id || 1,
        contenido: formatContenidoResumen(saved.contenido) || "",
        contenido_raw: saved.contenido || null,
        observaciones: saved.observaciones || "",
      })
      setPanelOpen(false)
    } catch (e) {
      setError(parseApiError(e))
    } finally {
      setSubmitting(false)
    }
  }

  // ===============================
  // Derivados filtrados
  // ===============================

  const rowsScoped = useMemo(() => {
    if (!isMedico || !medicoId) return rows
    return rows.filter((r) => {
      const est = estudios.find((x) => x.id === r.estudio_id)
      return !est || est.medico_id === medicoId
    })
  }, [rows, estudios, isMedico, medicoId])

  const rowsEnriquecidos = useMemo(() => {
    return rowsScoped.map((r) => {
      const est = estudios.find((e) => e.id === r.estudio_id)
      const pacienteNombre =
        est?.paciente_id && pacientesMap.get(est.paciente_id)
          ? pacientesMap.get(est.paciente_id)
          : "Paciente desconocido"

      return {
        ...r,
        estudioTitulo: est?.titulo || "Sin título",
        pacienteNombre,
        fechaCreado: formatDate(r.creado_en),
      }
    })
  }, [rowsScoped, estudios, pacientesMap])

  const rowsEstado = useMemo(() => {
    if (filterEstado === "todos") return rowsEnriquecidos
    return rowsEnriquecidos.filter(
      (r) => Number(r.estado_id) === Number(filterEstado)
    )
  }, [rowsEnriquecidos, filterEstado])

  const rowsFecha = useMemo(() => {
    if (filterMode === "all") return rowsEstado
    const hoy = new Date()

    if (filterMode === "today") {
      return rowsEstado.filter((r) => {
        const d = new Date(r.creado_en)
        return isSameDay(d, hoy)
      })
    }

    if (filterMode === "range") {
      let from = dateFrom ? new Date(dateFrom) : null
      let to = dateTo ? new Date(dateTo + "T23:59:59") : null

      return rowsEstado.filter((r) => {
        const d = new Date(r.creado_en)
        if (from && d < from) return false
        if (to && d > to) return false
        return true
      })
    }

    return rowsEstado
  }, [rowsEstado, filterMode, dateFrom, dateTo])

  const rowsBuscados = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return rowsFecha

    return rowsFecha.filter((r) => {
      const idStr = String(r.id)
      const estudio = r.estudioTitulo.toLowerCase()
      const paciente = r.pacienteNombre.toLowerCase()
      const resumen = formatContenidoResumen(r.contenido).toLowerCase()
      return (
        idStr.includes(q) ||
        estudio.includes(q) ||
        paciente.includes(q) ||
        resumen.includes(q)
      )
    })
  }, [rowsFecha, search])

  // ===============================
  // RENDER
  // ===============================

  if (loading) {
    return (
      <div className="py-20 flex justify-center">
        <Spinner />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl p-8 pb-24 space-y-12 text-slate-900">

      {/* TITULO */}
      <header className="pb-6 border-b border-slate-200">
        <h1 className="text-3xl font-bold text-slate-900">Informes Clínicos</h1>
        <p className="text-slate-600 mt-1 text-sm">
          Revisa, filtra y gestiona informes generados por profesionales médicos.
        </p>
      </header>

      {/* ALERTAS */}
      {(error || message) && (
        <div className="space-y-3">
          {error && <Toast type="error" message={error} onClose={() => setError("")} />}
          {message && <Toast type="success" message={message} onClose={() => setMessage("")} />}
        </div>
      )}

      {/* BUSCADOR Y FILTROS */}
      <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-8">

        {/* Buscador */}
        <div className="flex flex-col md:flex-row justify-between gap-4 md:items-center">
          <input
            type="text"
            placeholder="Buscar por paciente, estudio, resumen o ID..."
            className="w-full md:max-w-md px-4 py-2.5 rounded-xl border border-slate-300 shadow-sm focus:ring-2 focus:ring-sky-300 outline-none"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <span className="px-4 py-1.5 rounded-full bg-slate-50 border border-slate-200 text-slate-600 text-sm">
            {rowsBuscados.length} informe{rowsBuscados.length !== 1 && "s"} encontrado
          </span>
        </div>

        {/* Filtros */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">

          {/* Estado */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-500">Estado del informe</label>
            <div className="flex flex-wrap gap-2">
              {[{ v: "todos", label: "Todos" }, { v: "1", label: "Borrador" }, { v: "2", label: "En revisión" }, { v: "3", label: "Final" }].map((f) => (
                <button
                  key={f.v}
                  onClick={() => setFilterEstado(f.v)}
                  className={
                    "px-4 py-1.5 rounded-full text-sm border transition " +
                    (filterEstado === f.v
                      ? "bg-sky-600 text-white border-sky-600 shadow-sm"
                      : "bg-white text-slate-600 border-slate-300 hover:bg-slate-50")
                  }
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Fecha */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-500">Fecha de creación</label>

            <div className="flex gap-2 text-xs">
              {[{ v: "all", label: "Todas" }, { v: "today", label: "Hoy" }, { v: "range", label: "Rango" }].map((f) => (
                <button
                  key={f.v}
                  onClick={() => setFilterMode(f.v)}
                  className={
                    "px-3 py-1.5 rounded-full border transition " +
                    (filterMode === f.v
                      ? "bg-sky-600 text-white border-sky-600 shadow-sm"
                      : "bg-white text-slate-600 border-slate-300 hover:bg-slate-50")
                  }
                >
                  {f.label}
                </button>
              ))}
            </div>

            {filterMode === "range" && (
              <div className="flex gap-4 mt-2">
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm w-full"
                />
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm w-full"
                />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* BOTÓN NUEVO INFORME */}
      <div className="flex justify-end">
        {puedeEditar && (
          <button
            onClick={handleNew}
            className="px-5 py-2.5 rounded-xl bg-sky-600 text-white shadow hover:bg-sky-700 transition"
          >
            + Nuevo Informe
          </button>
        )}
      </div>

      {/* LISTA DE INFORMES */}
      <section className="space-y-5">
        <h2 className="text-lg font-semibold text-slate-800">Informes registrados</h2>

        {rowsBuscados.length === 0 ? (
          <p className="text-slate-500 text-sm">No hay informes que coincidan.</p>
        ) : (
          rowsBuscados.map((r) => {
            const chip = estadoChip(r.estado_id)

            return (
              <div
                key={r.id}
                className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm hover:shadow transition"
              >
                <div className="flex flex-col md:flex-row justify-between gap-6">

                  {/* Izquierda */}
                  <div className="flex-1 space-y-1">
                    <p className="font-semibold text-lg text-slate-900">{r.pacienteNombre}</p>
                    <p className="text-sky-700 font-semibold text-sm">{r.estudioTitulo}</p>
                    <p className="text-xs text-slate-400">
                      Estudio #{r.estudio_id} · Informe #{r.id}
                    </p>
                  </div>

                  {/* Centro */}
                  <div className="flex flex-col items-center gap-2 min-w-[150px]">
                    <span className="px-3 py-1 rounded-full bg-sky-50 border border-sky-200 text-sky-700 text-xs">
                      {r.fechaCreado}
                    </span>
                    <span className={"px-3 py-1 rounded-full border text-xs " + chip.bg}>
                      {chip.label}
                    </span>
                  </div>

                  {/* Derecha */}
                  <div className="flex flex-col gap-2 items-start md:items-end">
                    <button
                      onClick={() => navigate(`/ver-informe/${r.estudio_id}`)}
                      className="text-sky-700 text-sm font-medium hover:underline"
                    >
                      Ver informe
                    </button>

                    <>
                      {isMedico && (
                        <button
                          onClick={() => handleEdit(r)}
                          className="text-slate-600 text-sm hover:text-slate-800"
                        >
                          Editar
                        </button>
                      )}

                      {puedeBorrar && (
                        <button
                          onClick={() => handleDelete(r)}
                          className="bg-red-500 text-white text-sm px-3 py-1 rounded-full hover:bg-red-600"
                        >
                          Borrar
                        </button>
                      )}
                    </>
                  </div>
                </div>
              </div>
            )
          })
        )}
      </section>

      {/* PANEL */}
      {panelOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50">
          <div className="w-full max-w-xl bg-white rounded-2xl shadow-2xl p-10 max-h-[90vh] overflow-y-auto animate-fadeIn">

            {/* HEADER */}
            <div className="flex justify-between items-center border-b pb-4">
              <h2 className="text-xl font-semibold text-slate-900">
                {editingId ? `Editar Informe #${editingId}` : "Nuevo Informe"}
              </h2>

              <button
                onClick={() => setPanelOpen(false)}
                className="text-slate-500 hover:text-slate-700 text-xl"
              >
                ✕
              </button>
            </div>

            {/* FORM */}
            {isMedico ? (
              <form onSubmit={handleSubmit} className="space-y-8 mt-8">

                {/* Estudio */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
                    Estudio asociado
                  </label>
                  <select
                    value={form.estudio_id}
                    onChange={(e) => handleChange("estudio_id", e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 shadow-sm focus:ring-2 focus:ring-sky-300"
                  >
                    <option value="">— Sin estudio —</option>
                    {estudios.map((e) => (
                      <option key={e.id} value={e.id}>
                        #{e.id} · {e.titulo}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Estado */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
                    Estado del informe
                  </label>
                  <select
                    value={form.estado_id}
                    onChange={(e) => handleChange("estado_id", e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 shadow-sm focus:ring-2 focus:ring-sky-300"
                  >
                    <option value={1}>Borrador</option>
                    <option value={2}>En revisión</option>
                    <option value={3}>Final</option>
                  </select>
                </div>

                {/* Contenido */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
                    Contenido del informe
                  </label>
                  <textarea
                    rows={6}
                    value={form.contenido}
                    onChange={(e) => handleChange("contenido", e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 shadow-sm focus:ring-2 focus:ring-sky-300"
                    placeholder="Escribe aquí los hallazgos, impresiones diagnósticas..."
                  />
                </div>

                {/* Observaciones */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
                    Observaciones
                  </label>
                  <textarea
                    rows={3}
                    value={form.observaciones}
                    onChange={(e) => handleChange("observaciones", e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 shadow-sm focus:ring-2 focus:ring-sky-300"
                    placeholder="Notas opcionales del profesional"
                  />
                </div>

                {/* Botones */}
                <div className="flex justify-end gap-3 pt-6 border-t">
                  <button
                    type="button"
                    onClick={handleNew}
                    className="px-4 py-2 rounded-xl border border-slate-300 hover:bg-slate-100"
                  >
                    Limpiar
                  </button>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 shadow-md"
                  >
                    {editingId ? "Guardar cambios" : "Crear informe"}
                  </button>
                </div>

              </form>
            ) : (
              <p className="text-sm text-slate-500 mt-8">
                Tu rol no permite crear o editar informes.
              </p>
            )}
          </div>
        </div>
      )}

    </div>
  )
}
