// frontend/src/components/medicos/DoctorForm.jsx
import { useState, useEffect } from 'react'

const DIAS_SEMANA = [
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo',
]

const empty = {
  nombre: '',
  email: '',
  especialidad: '',
  registro_colegio: '', // 👉 en UI se muestra como "Egresado de"
  password: '',
  horarios: [],
}

export default function DoctorForm({ initial, onSubmit, saving, onCancel }) {
  // Función para obtener el estado inicial del formulario
  const getInitialForm = (init) => {
    if (init?.id) {
      // Edición: usar datos del médico pero sin contraseña
      return {
        nombre: init.nombre || '',
        email: init.email || '',
        especialidad: init.especialidad || '',
        registro_colegio: init.registro_colegio || '',
        password: '', // Siempre vacío al editar
        horarios:
          init.horarios && Array.isArray(init.horarios)
            ? [...init.horarios]
            : [],
      }
    }
    // Nuevo médico: valores vacíos
    return { ...empty }
  }

  const [form, setForm] = useState(() => getInitialForm(initial))
  const [showPassword, setShowPassword] = useState(false)

  // Resetear formulario cuando cambia el ID del médico
  useEffect(() => {
    const newForm = getInitialForm(initial)
    setForm(newForm)
    setShowPassword(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial?.id])

  function handle(e) {
    const { name, value } = e.target
    setForm((s) => ({ ...s, [name]: value }))
  }

  function handleHorario(index, field, value) {
    setForm((s) => ({
      ...s,
      horarios: s.horarios.map((h, i) =>
        i === index ? { ...h, [field]: value } : h
      ),
    }))
  }

  function addHorario() {
    setForm((s) => ({
      ...s,
      horarios: [
        ...s.horarios,
        { dia_semana: 'Lunes', hora_inicio: '09:00', hora_fin: '13:00' },
      ],
    }))
  }

  function removeHorario(index) {
    setForm((s) => ({
      ...s,
      horarios: s.horarios.filter((_, i) => i !== index),
    }))
  }

  function submit(e) {
    e.preventDefault()
    // Limpiar contraseña vacía antes de enviar
    const dataToSubmit = { ...form }
    if (!dataToSubmit.password || dataToSubmit.password.trim() === '') {
      delete dataToSubmit.password
    }
    // Limpiar horarios vacíos
    dataToSubmit.horarios = (dataToSubmit.horarios || []).filter(
      (h) => h.dia_semana && h.hora_inicio && h.hora_fin
    )
    onSubmit?.(dataToSubmit)
  }

  const isEditing = Boolean(initial?.id)

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Nombre */}
        <div>
          <label className="block text-sm font-medium text-sky-900 mb-1">
            Nombre *
          </label>
          <input
            name="nombre"
            placeholder="Nombre completo"
            className="input w-full"
            value={form.nombre}
            onChange={handle}
            required
          />
        </div>

        {/* Email */}
        <div>
          <label className="block text-sm font-medium text-sky-900 mb-1">
            Email
          </label>
          <input
            name="email"
            placeholder="email@ejemplo.com"
            className="input w-full"
            value={form.email}
            onChange={handle}
            type="email"
          />
        </div>

        {/* Especialidad */}
        <div>
          <label className="block text-sm font-medium text-sky-900 mb-1">
            Especialidad
          </label>
          <input
            name="especialidad"
            placeholder="Especialidad médica"
            className="input w-full"
            value={form.especialidad}
            onChange={handle}
          />
        </div>

        {/* Egresado de (registro_colegio en backend) */}
        <div>
          <label className="block text-sm font-medium text-sky-900 mb-1">
            Egresado de
          </label>
          <input
            name="registro_colegio"
            placeholder="Universidad / institución de egreso"
            className="input w-full"
            value={form.registro_colegio}
            onChange={handle}
          />
        </div>

        {/* Contraseña */}
        <div className="md:col-span-2 md:max-w-md">
          <label className="block text-sm font-medium text-sky-900 mb-1">
            Contraseña {!isEditing && '*'}
          </label>
          <div className="relative">
            <input
              name="password"
              placeholder={
                isEditing
                  ? 'Dejar vacío para no cambiar'
                  : 'Mínimo 8 caracteres'
              }
              className="input w-full pr-16"
              value={form.password}
              onChange={handle}
              type={showPassword ? 'text' : 'password'}
              required={!isEditing}
              minLength={8}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-sky-600 hover:text-sky-800 text-xs"
            >
              {showPassword ? 'Ocultar' : 'Mostrar'}
            </button>
          </div>
          {isEditing && (
            <p className="text-xs text-sky-600 mt-1">
              Dejar vacío para mantener la contraseña actual.
            </p>
          )}
        </div>
      </div>

      {/* Sección de Horarios */}
      <div className="border-t pt-4">
        <div className="flex justify-between items-center mb-3">
          <label className="block text-sm font-medium text-sky-900">
            Horarios de atención
          </label>
          <button
            type="button"
            onClick={addHorario}
            className="btn-ghost text-sm"
          >
            + Agregar horario
          </button>
        </div>

        {form.horarios && form.horarios.length > 0 ? (
          <div className="space-y-3">
            {form.horarios.map((horario, index) => (
              <div
                key={index}
                className="grid grid-cols-1 md:grid-cols-4 gap-3 p-3 bg-sky-50 rounded-lg"
              >
                <div>
                  <label className="block text-xs font-medium text-sky-900 mb-1">
                    Día
                  </label>
                  <select
                    className="input w-full"
                    value={horario.dia_semana || ''}
                    onChange={(e) =>
                      handleHorario(index, 'dia_semana', e.target.value)
                    }
                  >
                    {DIAS_SEMANA.map((dia) => (
                      <option key={dia} value={dia}>
                        {dia}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-sky-900 mb-1">
                    Hora inicio
                  </label>
                  <input
                    type="time"
                    className="input w-full"
                    value={horario.hora_inicio || ''}
                    onChange={(e) =>
                      handleHorario(index, 'hora_inicio', e.target.value)
                    }
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-sky-900 mb-1">
                    Hora fin
                  </label>
                  <input
                    type="time"
                    className="input w-full"
                    value={horario.hora_fin || ''}
                    onChange={(e) =>
                      handleHorario(index, 'hora_fin', e.target.value)
                    }
                  />
                </div>

                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => removeHorario(index)}
                    className="btn-danger w-full text-sm"
                  >
                    Eliminar
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-sky-600 italic">
            No hay horarios configurados. Agrega al menos uno si corresponde.
          </p>
        )}
      </div>

      {/* Botones */}
      <div className="flex justify-end gap-3 pt-4 border-t">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="btn-ghost"
            disabled={saving}
          >
            Cancelar
          </button>
        )}
        <button
          type="submit"
          className="btn-primary"
          disabled={saving}
        >
          {saving ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </form>
  )
}
