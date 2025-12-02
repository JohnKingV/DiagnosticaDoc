// src/components/ReportView.jsx
import React from "react"

/**
 * Etiqueta genérica para mostrar pares label/valor
 */
function GridLabel({ label, value }) {
  const displayValue =
    value === null || value === undefined || value === "" ? "—" : value

  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-medium text-gray-500 tracking-wide uppercase">
        {label}
      </span>
      <span className="text-sm font-semibold text-gray-900">
        {displayValue}
      </span>
    </div>
  )
}

function formatDate(value) {
  if (!value) return "—"
  try {
    const d = new Date(value)
    if (Number.isNaN(d.getTime())) return value
    const hasTime = typeof value === "string" && value.includes("T")
    return d.toLocaleString("es-CL", {
      dateStyle: "short",
      timeStyle: hasTime ? "short" : undefined,
    })
  } catch {
    return value
  }
}

/**
 * Badge de estado del informe/estudio
 */
function BadgeEstado({ estado }) {
  const safeEstado = (estado || "").toString().trim()

  const map = {
    Borrador: {
      classes: "bg-yellow-50 text-yellow-800 border-yellow-200",
      label: "Borrador",
    },
    "En Revisión": {
      classes: "bg-blue-50 text-blue-800 border-blue-200",
      label: "En revisión",
    },
    Final: {
      classes: "bg-emerald-50 text-emerald-800 border-emerald-200",
      label: "Final",
    },
    Finalizado: {
      classes: "bg-emerald-50 text-emerald-800 border-emerald-200",
      label: "Finalizado",
    },
  }

  const config = map[safeEstado] || {
    classes: "bg-gray-50 text-gray-700 border-gray-200",
    label: safeEstado || "Sin estado",
  }

  return (
    <span
      className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium border ${config.classes}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {config.label}
    </span>
  )
}

/**
 * Contenedor de sección con título + icono
 */
function SectionCard({ title, icon, rightSlot, children }) {
  return (
    <section className="bg-white border rounded-2xl p-4 sm:p-5 shadow-sm break-inside-avoid print:shadow-none print:border-gray-300">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          {icon && (
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-gray-100 text-gray-500">
              {icon}
            </span>
          )}
          <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
        </div>
        {rightSlot}
      </div>
      {children}
    </section>
  )
}

export default function ReportView({
  paciente,
  medico,
  estudio,
  ia,
  notas,
  firmaBase64,
  adjuntos = [],
  logoBase64,
  estado = "Borrador",
}) {
  return (
    <div className="w-full max-w-5xl mx-auto space-y-6 print:space-y-4">
      {/* Datos del caso */}
      <SectionCard
        title="Datos del caso"
        icon={
          <svg
            className="w-4 h-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
            />
          </svg>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <GridLabel label="Paciente" value={paciente?.nombre} />
          <GridLabel label="RUT" value={paciente?.rut} />

          {paciente?.email && (
            <GridLabel label="Email" value={paciente.email} />
          )}

          {paciente?.telefono && (
            <GridLabel label="Teléfono" value={paciente.telefono} />
          )}

          <GridLabel label="Médico responsable" value={medico?.nombre} />
          {medico?.especialidad && (
            <GridLabel label="Especialidad" value={medico.especialidad} />
          )}
        </div>
      </SectionCard>

      {/* Resultado IA */}
      <SectionCard
        title="Resultado IA"
        icon={
          <svg
            className="w-4 h-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"
            />
          </svg>
        }
        rightSlot={
          ia?.resumen && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-blue-50 text-blue-800 border border-blue-100">
              Informe generado por IA
            </span>
          )
        }
      >
        <div className="bg-blue-50/70 border border-blue-100 rounded-xl p-4">
          <p className="text-sm leading-7 text-gray-800 whitespace-pre-wrap">
            {ia?.resumen || "Sin resultado generado por IA."}
          </p>
        </div>
        <p className="mt-2 text-[11px] text-blue-900/70">
          Este análisis automatizado tiene carácter orientativo y debe ser
          interpretado y validado por un profesional de la salud.
        </p>
      </SectionCard>

      {/* Notas */}
      {notas && notas !== "-" && (
        <SectionCard
          title="Notas del profesional"
          icon={
            <svg
              className="w-4 h-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
              />
            </svg>
          }
        >
          <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
            <p className="text-sm leading-7 text-gray-800 whitespace-pre-wrap">
              {notas}
            </p>
          </div>
        </SectionCard>
      )}
      {/* Aquí ya no hay botón de PDF */}
    </div>
  )
}
