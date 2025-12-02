// src/components/pacientes/PatientsTable.jsx
export default function PatientsTable({ rows = [], onEdit, onDelete }) {
  return (
    <table className="min-w-full text-sm" aria-label="Tabla de pacientes">
      <thead className="bg-sky-50/90">
        <tr>
          {['Paciente', 'Documento', 'Teléfono', 'Email', 'Edad', 'Acciones'].map(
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
        {rows.map(p => {
          const fullName =
            [p.nombres, p.apellidos].filter(Boolean).join(' ').trim() ||
            p.nombre ||
            p.full_name ||
            p.email ||
            `Paciente #${p.id}`

          const hasDocumento = Boolean(p.documento)
          const telefono = p.telefono || '—'
          const email = p.email || '—'
          const edad = typeof p.edad === 'number' ? p.edad : null

          return (
            <tr
              key={p.id}
              className="transition-colors hover:bg-sky-50/80"
            >
              {/* Paciente */}
              <td className="px-4 py-3 align-top">
                <div className="flex items-start gap-2">
                  <span
                    className={
                      'mt-1 h-2.5 w-2.5 rounded-full ' +
                      (hasDocumento ? 'bg-emerald-400' : 'bg-amber-400')
                    }
                  />
                  <div>
                    <div className="font-medium text-sky-900">
                      {fullName}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      ID paciente #{p.id}
                    </div>
                  </div>
                </div>
              </td>

              {/* Documento */}
              <td className="px-4 py-3 align-top">
                {hasDocumento ? (
                  <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800 border border-emerald-100">
                    {p.documento}
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 border border-amber-100">
                    Sin documento
                  </span>
                )}
              </td>

              {/* Teléfono */}
              <td className="px-4 py-3 align-top text-slate-800">
                {telefono}
              </td>

              {/* Email */}
              <td className="px-4 py-3 align-top max-w-xs">
                {email === '—' ? (
                  <span className="text-slate-400">—</span>
                ) : (
                  <span className="text-sky-800 break-all line-clamp-2">
                    {email}
                  </span>
                )}
              </td>

              {/* Edad */}
              <td className="px-4 py-3 align-top">
                <span className="inline-flex items-center rounded-full border border-sky-100 bg-sky-50/60 px-2.5 py-1 text-xs font-medium text-sky-800">
                  {edad !== null ? `${edad} años` : '—'}
                </span>
              </td>

              {/* Acciones */}
              <td className="px-4 py-3 align-top">
                <div className="flex flex-wrap items-center gap-2 justify-end">
                  <button
                    className="btn-ghost text-xs"
                    type="button"
                    onClick={() => onEdit && onEdit(p)}
                  >
                    Editar
                  </button>
                  <button
                    className="btn-danger text-xs"
                    type="button"
                    onClick={() => onDelete && onDelete(p)}
                  >
                    Borrar
                  </button>
                </div>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
