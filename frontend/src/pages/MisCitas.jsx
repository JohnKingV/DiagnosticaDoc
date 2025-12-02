// src/pages/MisCitas.jsx
import { useEffect, useMemo, useState } from "react"
import { listCitas } from "../api/citas"
import { createPaciente } from "../api/pacientes"
import { useAuth } from "../auth/AuthContext"
import Spinner from "../components/ui/Spinner"

export default function MisCitas() {
  const { user } = useAuth() || {}
  const role = user?.role?.toLowerCase() ?? null

  const isAdmin = role === "admin"
  const isMedico = role === "medico"

  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")

  // ===========================
  // CARGAR CITAS
  // ===========================
  useEffect(() => {
    async function load() {
      try {
        const data = await listCitas()
        console.log("CITAS:", data)
        setRows(Array.isArray(data) ? data : [])
      } catch (e) {
        setError("No fue posible cargar las citas.")
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  // ===========================
  // FILTRAR SOLO HOY EN ADELANTE
  // ===========================
  const citasFiltradas = useMemo(() => {
    if (!rows.length) return []

    const hoy = new Date()
    hoy.setHours(0, 0, 0, 0)

    return rows.filter((c) => {
      if (!c.fecha) return false
      const f = new Date(c.fecha + "T00:00:00")
      return f >= hoy
    })
  }, [rows])

  // ===========================
  // CREAR PACIENTE DESDE CITA PUBLICA
  // ===========================
  async function handleCrearPaciente(cita) {
    try {
      const raw = (cita.contacto_nombre || "").trim()
      const partes = raw ? raw.split(" ").filter(Boolean) : []

      const nombres = partes[0] || `Paciente ${cita.id}`
      const apellidos = partes.slice(1).join(" ") || "Agendado"

      const payload = {
        nombres,
        apellidos,
        documento: null,
        telefono: cita.contacto_telefono || null,
        email: cita.contacto_email || null,
        fecha_nacimiento: null,
      }

      const nuevo = await createPaciente(payload)

      setMessage(
        `Paciente creado correctamente: ${nuevo.nombres} ${nuevo.apellidos} (ID: ${nuevo.id})`
      )
      setError("")
    } catch (e) {
      setError("No fue posible crear el paciente.")
      console.error(e)
    }
  }

  // ===========================
  // UI LOADING
  // ===========================
  if (loading) {
    return (
      <div className="p-10 flex justify-center">
        <Spinner />
      </div>
    )
  }

  if (error) {
    return <p className="p-4 text-red-500">{error}</p>
  }

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Mis Agendamientos</h1>

      {message && (
        <div className="p-3 bg-emerald-100 text-emerald-700 rounded">
          {message}
        </div>
      )}

      {/* CABECERA DE TABLA */}
      <div className="rounded-xl overflow-hidden border border-slate-200 shadow-sm">
        <table className="w-full border-collapse">
          <thead className="bg-sky-50 text-slate-500 text-xs uppercase">
            <tr>
              <th className="py-3 px-4 text-left">Paciente / Contacto</th>
              <th className="py-3 px-4 text-left">Médico</th>
              <th className="py-3 px-4 text-left">Fecha</th>
              <th className="py-3 px-4 text-left">Modalidad</th>
              <th className="py-3 px-4 text-left">Acciones</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200">
            {citasFiltradas.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="text-center py-6 text-slate-500 italic"
                >
                  No tienes citas próximas.
                </td>
              </tr>
            ) : (
              citasFiltradas.map((c) => (
                <tr key={c.id} className="bg-white hover:bg-slate-50">
                  {/* PACIENTE O CONTACTO */}
                  <td className="py-4 px-4">
                    <div className="flex flex-col">
                      <span className="font-semibold text-slate-900 flex items-center gap-1">
                        {c.paciente
                          ? `${c.paciente.nombres} ${c.paciente.apellidos}`
                          : c.contacto_nombre || "Paciente público"}
                      </span>

                      <span className="text-xs text-slate-500">
                        {c.paciente_id
                          ? `ID Paciente #${c.paciente_id}`
                          : "Cita pública"}
                      </span>
                    </div>
                  </td>

                  {/* MEDICO */}
                  <td className="py-4 px-4">
                    <div className="flex flex-col">
                      <span className="font-medium text-slate-800">
                        {c.medico?.nombre || "—"}
                      </span>
                      <span className="text-xs bg-emerald-100 text-emerald-700 rounded-full px-2 py-0.5 w-fit">
                        Médico asignado
                      </span>
                    </div>
                  </td>

                  {/* FECHA */}
                  <td className="py-4 px-4">
                    <span className="px-3 py-1 bg-sky-100 text-sky-700 rounded-full text-sm font-medium">
                      {new Date(c.fecha).toLocaleDateString("es-CL")} — {c.hora}
                    </span>
                  </td>

                  {/* MODALIDAD */}
                  <td className="py-4 px-4">
                    <span className="text-sm text-slate-700 capitalize">
                      {c.modalidad || "—"}
                    </span>
                  </td>

                  {/* ACCIONES */}
                  <td className="py-4 px-4 space-x-3">
                    {!c.paciente_id && (isAdmin || isMedico) && (
                      <button
                        onClick={() => handleCrearPaciente(c)}
                        className="px-3 py-1 text-xs bg-sky-600 text-white rounded-lg hover:bg-sky-700"
                      >
                        Crear paciente
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
