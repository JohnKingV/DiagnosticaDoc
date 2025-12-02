import { useEffect, useState, useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Spinner from '../components/ui/Spinner'
import StudyForm from '../components/estudios/StudyForm'
import { getEstudio, updateEstudio } from '../api/estudios'
import { listMedicos } from '../api/medicos'
import { listPacientes } from '../api/pacientes'
import { parseApiError } from '../api/client'

export default function EditStudyPage() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [initial, setInitial] = useState(null)
  const [medicos, setMedicos] = useState([])
  const [pacientes, setPacientes] = useState([])
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [est, medRes, pacRes] = await Promise.all([
        getEstudio(id),
        listMedicos(),
        listPacientes(),
      ])
      setInitial(est)
      setMedicos(Array.isArray(medRes) ? medRes : medRes?.items || [])
      setPacientes(Array.isArray(pacRes) ? pacRes : pacRes?.items || [])
    } catch (e) {
      setError(parseApiError(e))
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  async function handleSave(form) {
    try {
      await updateEstudio(id, form)
      navigate('/estudios', {
        state: { message: '✓ Estudio actualizado correctamente' },
      })
    } catch (e) {
      setError(parseApiError(e))
    }
  }

  if (loading) {
    return (
      <div className="py-16 flex justify-center">
        <Spinner />
      </div>
    )
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto p-6">
        <div className="p-4 bg-red-100 text-red-700 rounded-lg border border-red-300">
          Error: {error}
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-8">
      
      {/* Encabezado tipo mockup */}
      <div className="space-y-1">
        <span className="inline-flex items-center px-3 py-1 rounded-full bg-sky-50 text-sky-700 text-xs border border-sky-100">
          Paso 1 · Registro
        </span>
        <h1 className="text-3xl font-semibold text-slate-900">Editar estudio</h1>
        <p className="text-sm text-slate-500 max-w-xl">
          Completa los datos básicos del estudio. Los archivos de imágenes y los
          informes clínicos se gestionan más adelante desde la vista del estudio.
        </p>
      </div>

      {/* Card principal del formulario */}
      <div className="bg-white rounded-2xl shadow-lg border border-slate-200">
        <div className="p-8 border-b border-slate-100">
          <h2 className="text-lg font-medium text-slate-900">
            Información básica del estudio
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Datos administrativos y clínicos necesarios para registrar el examen.
          </p>
        </div>

        <div className="p-8 bg-slate-50/30">
          <StudyForm
            initial={initial}
            onSubmit={handleSave}
            medicos={medicos}
            pacientes={pacientes}
          />
        </div>
      </div>
    </div>
  )
}
