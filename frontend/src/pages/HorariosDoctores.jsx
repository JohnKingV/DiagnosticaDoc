// src/pages/HorariosDoctores.jsx
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { listMedicos } from "../api/medicos"

/* ====== Tokens de color (igual que en AgendarCita / Landing) ====== */
function DXTheme() {
  return (
    <style>{`
      :root{
        --dx-primary-700:#0B6AA3;
        --dx-primary-800:#075985;
        --dx-accent:#0EA5E9;
        --dx-grad-start:#EAF4FF;
        --dx-grad-end:#FFFFFF;
        --dx-border:#CFE8FF;
      }
      .btn-primary{ background:var(--dx-primary-700); color:#fff }
      .btn-primary:hover{ background:var(--dx-primary-800) }
      .btn-ghost{ border:1px solid var(--dx-border); color:var(--dx-primary-700); background:#fff }
      .btn-ghost:hover{ background:#f8fafc }
      .input, .select, .textarea{
        border:1px solid var(--dx-border); background:#fff; border-radius:12px; padding:10px 12px;
      }
      .label{ font-size:.875rem; color:#334155; font-weight:500; }
      .helper{ font-size:.75rem; color:#64748b }
      .err{ color:#dc2626; font-size:.75rem }
      .chip{ border:1px solid var(--dx-border); border-radius:12px; padding:.45rem .75rem; }
      .chip[aria-pressed="true"]{
        background: color-mix(in_srgb, var(--dx-grad-start) 70%, #fff);
        border-color: var(--dx-primary-700); color: var(--dx-primary-700); font-weight:600;
      }
    `}</style>
  )
}

// Helper para mostrar "Agendar con Dr. Ramírez"
function shortLastName(nombreCompleto) {
  if (!nombreCompleto) return ""
  const partes = nombreCompleto.trim().split(" ")
  if (partes.length < 2) return partes[0]
  return partes[1] // segundo token
}

export default function HorariosDoctores() {
  const [especialidad, setEspecialidad] = useState("todas")
  const [doctores, setDoctores] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  // 1) Cargar médicos reales desde el backend
  useEffect(() => {
    let alive = true

    async function fetchMedicos() {
      setLoading(true)
      setError("")

      try {
        const data = await listMedicos()
        // data = [{ id, nombre, email, especialidad, registro_colegio, creado_en, horarios: [...] }, ...]

        if (!alive) return

        // Nos quedamos con todos los médicos; la tabla interna ya muestra si no tienen horarios
        setDoctores(Array.isArray(data) ? data : [])
      } catch (err) {
        console.error("Error cargando médicos:", err)
        if (!alive) return
        setError("No se pudieron cargar los horarios médicos en este momento.")
      } finally {
        if (alive) setLoading(false)
      }
    }

    fetchMedicos()
    return () => {
      alive = false
    }
  }, [])

  // 2) Sacar lista de especialidades distintas para el combo
  const especialidadesUnicas = Array.from(
    new Set(doctores.map((d) => d.especialidad).filter(Boolean))
  )

  // 3) Filtro por especialidad
  const filtrados =
    especialidad === "todas"
      ? doctores
      : doctores.filter((d) => d.especialidad === especialidad)

  return (
    <div className="min-h-screen bg-[color-mix(in_srgb,var(--dx-grad-start) 60%,#ffffff)]/70 py-10">
      <DXTheme />

      <div className="max-w-6xl mx-auto px-6">
        <h1 className="text-3xl font-bold text-[var(--dx-primary-700)] mb-2 text-center">
          Horarios de atención médica
        </h1>
        <p className="text-center text-slate-600 mb-8">
          Revisa los horarios disponibles por especialidad y agenda tu cita en línea.
        </p>

        {/* Estado de carga / error */}
        {loading && (
          <p className="text-center text-slate-500 mb-4">
            Cargando horarios de los médicos…
          </p>
        )}

        {error && (
          <p className="text-center text-rose-600 mb-4">
            {error}
          </p>
        )}

        {/* Filtro por especialidad */}
        <div className="flex justify-center mb-8">
          <select
            value={especialidad}
            onChange={(e) => setEspecialidad(e.target.value)}
            className="border border-[var(--dx-border)] rounded-xl px-3 py-2 bg-white text-slate-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-[var(--dx-primary-700)]"
          >
            <option value="todas">Todas las especialidades</option>
            {especialidadesUnicas.map((esp) => (
              <option key={esp} value={esp}>
                {esp}
              </option>
            ))}
          </select>
        </div>

        {/* Cards de doctores */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtrados.map((d) => (
            <div
              key={d.id}
              className="rounded-2xl border border-[var(--dx-border)] bg-white/70 backdrop-blur p-5 shadow-sm hover:shadow-md transition"
            >
              <div className="flex flex-col items-center text-center">
                {/* Avatar placeholder */}
                <div className="w-28 h-28 rounded-full bg-sky-100 flex items-center justify-center mb-4 border-4 border-[var(--dx-border)] shadow-sm">
                  <span className="text-2xl font-semibold text-[var(--dx-primary-700)]">
                    {d.nombre?.[0] ?? "D"}
                  </span>
                </div>

                <h3 className="font-semibold text-slate-900 text-lg">
                  {d.nombre}
                </h3>

                <p className="text-[var(--dx-primary-700)] font-medium text-sm mb-3">
                  {d.especialidad || "Especialidad no definida"}
                </p>

                {/* Horarios reales desde la BD */}
                <table className="text-sm text-slate-700 w-full border-t border-[var(--dx-border)] mt-3">
                  <tbody>
                    {Array.isArray(d.horarios) && d.horarios.length > 0 ? (
                      d.horarios.map((h) => (
                        <tr key={h.id}>
                          <td className="py-1">{h.dia_semana}</td>
                          <td className="py-1 text-right">
                            {h.hora_inicio} - {h.hora_fin}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          className="py-2 text-center text-slate-400"
                          colSpan={2}
                        >
                          Sin horarios definidos aún
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>

                <Link
                  to="/agendar"
                  className="mt-5 inline-flex items-center justify-center gap-2 rounded-full bg-[var(--dx-primary-700)] hover:bg-[var(--dx-primary-800)] text-white px-4 py-2 text-sm font-medium shadow-sm"
                >
                  Agendar con {shortLastName(d.nombre)}
                </Link>
              </div>
            </div>
          ))}

          {!loading && !error && filtrados.length === 0 && (
            <p className="col-span-full text-center text-slate-500">
              No hay médicos para esta especialidad todavía.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
