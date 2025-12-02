import { useEffect, useMemo, useState } from 'react'

export default function StudyForm({ initial, onSubmit, medicos = [], pacientes = [] }) {
  // Estado del formulario
  const [form, setForm] = useState({
    paciente_id: '',
    titulo: '',
    fecha_estudio: '',
    medico_id: '',
    descripcion: '',
  })

  // Buscador de paciente
  const [pacienteSearch, setPacienteSearch] = useState('')

  // Cargar datos iniciales al editar
  useEffect(() => {
    if (initial) {
      setForm({
        paciente_id: initial.paciente_id ?? '',
        titulo: initial.titulo ?? '',
        fecha_estudio: initial.fecha_estudio
          ? String(initial.fecha_estudio).slice(0, 10)
          : '',
        medico_id: initial.medico_id ?? '',
        descripcion: initial.descripcion ?? '',
      })
    } else {
      setForm({
        paciente_id: '',
        titulo: '',
        fecha_estudio: '',
        medico_id: '',
        descripcion: '',
      })
    }
  }, [initial])

  const setField = (k, v) => {
    setForm(prev => ({ ...prev, [k]: v }))
  }

  // Lista de pacientes filtrados por buscador
  const pacientesFiltrados = useMemo(() => {
    const q = pacienteSearch.trim().toLowerCase()
    if (!q) return pacientes

    return pacientes.filter(p => {
      const rut = p.documento || ''
      const email = p.email || ''
      const nombre = [p.nombres, p.apellidos].filter(Boolean).join(' ')
      const full = `${nombre} ${rut} ${email}`.toLowerCase()
      return full.includes(q)
    })
  }, [pacientes, pacienteSearch])

  const handleSubmit = e => {
    e.preventDefault()

    const payload = {
      paciente_id: form.paciente_id ? Number(form.paciente_id) : null,
      medico_id: form.medico_id ? Number(form.medico_id) : null,
      titulo: form.titulo?.trim() || '',
      fecha_estudio: form.fecha_estudio || null,
      descripcion: form.descripcion?.trim() || '',
    }

    onSubmit(payload)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Primera fila: Paciente / Título / Fecha / Médico */}
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,2.3fr)_minmax(0,1.9fr)_minmax(0,1.1fr)_minmax(0,1.5fr)] gap-3">
        {/* Paciente */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-slate-600">
              Paciente
            </label>
            <span className="text-[10px] text-slate-400">
              Busca por nombre, RUT o email
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            {/* Buscador */}
            <input
              type="text"
              value={pacienteSearch}
              onChange={e => setPacienteSearch(e.target.value)}
              placeholder="Buscar por nombre, RUT o email..."
              className="rounded-xl border border-sky-100 bg-white px-3 py-1.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400/60 focus:border-sky-300"
            />

            {/* Select paciente */}
            <select
              value={form.paciente_id}
              onChange={e => setField('paciente_id', e.target.value)}
              className="rounded-xl border border-sky-100 bg-sky-25/60 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-400/60 focus:border-sky-300"
            >
              <option value="">Selecciona paciente</option>
              {pacientesFiltrados.map(p => {
                const nombre =
                  [p.nombres, p.apellidos].filter(Boolean).join(' ') ||
                  p.email ||
                  `#${p.id}`
                return (
                  <option key={p.id} value={p.id}>
                    {nombre} {p.documento ? `· ${p.documento}` : ''}
                  </option>
                )
              })}
            </select>
          </div>
        </div>

        {/* Título */}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-slate-600">
            Título del estudio
          </label>
          <input
            type="text"
            value={form.titulo}
            onChange={e => setField('titulo', e.target.value)}
            placeholder="Ej: Rx tórax PA y lateral"
            className="rounded-xl border border-sky-100 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400/60 focus:border-sky-300"
          />
        </div>

        {/* Fecha */}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-slate-600">
            Fecha del estudio
          </label>
          <input
            type="date"
            value={form.fecha_estudio}
            onChange={e => setField('fecha_estudio', e.target.value)}
            className="rounded-xl border border-sky-100 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-400/60 focus:border-sky-300"
          />
          <span className="text-[10px] text-slate-400">
            Formato: dd-mm-aaaa
          </span>
        </div>

        {/* Médico */}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-slate-600">
            Médico responsable
          </label>
          <select
            value={form.medico_id}
            onChange={e => setField('medico_id', e.target.value)}
            className="rounded-xl border border-sky-100 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-400/60 focus:border-sky-300"
          >
            <option value="">Sin médico</option>
            {medicos.map(m => (
              <option key={m.id} value={m.id}>
                {m.nombre || m.full_name || m.email || `#${m.id}`}
              </option>
            ))}
          </select>
          <span className="text-[10px] text-slate-400">
            Puedes asignarlo más adelante si aún no está definido.
          </span>
        </div>
      </div>

      {/* Segunda fila: Descripción */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <label className="text-xs font-medium text-slate-600">
            Descripción / Motivo del examen
          </label>
          <span className="text-[10px] text-slate-400">
            Opcional, pero recomendable
          </span>
        </div>
        <textarea
          rows={3}
          value={form.descripcion}
          onChange={e => setField('descripcion', e.target.value)}
          placeholder="Ej: Paciente con tos crónica, descartar TB pulmonar..."
          className="rounded-xl border border-sky-100 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400/60 focus:border-sky-300 resize-y"
        />
      </div>

      {/* Botón guardar */}
      <div className="flex items-center justify-end pt-1">
        <button
          type="submit"
          className="inline-flex items-center rounded-full bg-sky-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-400 focus:ring-offset-1"
        >
          Guardar
        </button>
      </div>
    </form>
  )
}
