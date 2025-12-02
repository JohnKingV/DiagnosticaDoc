// frontend/src/pages/AnalisisRxPage.jsx
import React, { useEffect, useMemo, useState } from 'react'
import { predictXRay } from '../api/analisis'
import Spinner from '../components/ui/Spinner'
import { Toast } from '../components/ui/Toast'
import { listEstudios } from '../api/estudios'
import { createInforme } from '../api/informes'
import { createImagen } from '../api/imagenes'
import { parseApiError } from '../api/client'
import { useAuth } from '../auth/AuthContext'

const ACCEPTED = ['image/jpeg', 'image/png']
const MAX_MB = 25

export default function AnalisisRxPage() {
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [busyPredict, setBusyPredict] = useState(false)
  const [busySave, setBusySave] = useState(false)
  const [error, setError] = useState('')
  const [okMsg, setOkMsg] = useState('')
  const [raw, setRaw] = useState(null)

  const [normalPct, setNormalPct] = useState('–')
  const [tbPct, setTbPct] = useState('–')
  const [progress, setProgress] = useState(0)
  const [normalVal, setNormalVal] = useState(0)
  const [tbVal, setTbVal] = useState(0)

  const [estudios, setEstudios] = useState([])
  const [estudioId, setEstudioId] = useState('')
  const [estadoId, setEstadoId] = useState(1)
  const [observaciones, setObservaciones] = useState('')

  // ============================
  // Auth / roles
  // ============================
  const { user } = useAuth() || {}
  const role = user?.role
  const isMedico = role === 'medico'
  const isAdmin = role === 'admin'
  const canUseIA = isMedico || isAdmin

  // ============================
  // Derivados
  // ============================
  const hasResult = useMemo(
    () =>
      typeof normalVal === 'number' &&
      typeof tbVal === 'number' &&
      (normalVal > 0 || tbVal > 0),
    [normalVal, tbVal]
  )

  const canPredict = useMemo(
    () => !!file && !busyPredict && canUseIA,
    [file, busyPredict, canUseIA]
  )

  const canSave = useMemo(
    () => !!raw && !!estudioId && hasResult && !busySave && canUseIA,
    [raw, estudioId, hasResult, busySave, canUseIA]
  )

  const mainLabel = useMemo(() => {
    if (!hasResult) return 'Sin resultado'
    if (tbVal >= 60) return 'Alta probabilidad de TB (IA)'
    if (tbVal >= 30) return 'Probabilidad intermedia de TB (IA)'
    return 'Baja probabilidad de TB (IA)'
  }, [hasResult, tbVal])

  const mainLabelTone = useMemo(() => {
    if (!hasResult) return 'bg-slate-100 text-slate-700 ring-slate-200'
    if (tbVal >= 60) return 'bg-rose-50 text-rose-700 ring-rose-200'
    if (tbVal >= 30) return 'bg-amber-50 text-amber-700 ring-amber-200'
    return 'bg-emerald-50 text-emerald-700 ring-emerald-200'
  }, [hasResult, tbVal])

  const selectedStudy = useMemo(
    () => estudios.find((e) => String(e.id) === String(estudioId)) || null,
    [estudios, estudioId]
  )

  // Interpretación textual por porcentaje
  const interpretation = useMemo(() => {
    if (!hasResult) {
      return {
        title: 'Aún no hay interpretación',
        body:
          'Sube una radiografía de tórax y presiona “Analizar con IA” para obtener un resultado orientativo.',
      }
    }

    if (tbVal >= 80) {
      return {
        title: 'Muy alta probabilidad de tuberculosis según IA',
        body:
          'El patrón analizado por la IA es altamente sugerente de tuberculosis pulmonar. ' +
          'Se recomienda una evaluación médica prioritaria, correlacionar con síntomas clínicos y ' +
          'solicitar estudios complementarios según protocolos locales. Este resultado es orientativo y no reemplaza el juicio clínico.',
      }
    }

    if (tbVal >= 60) {
      return {
        title: 'Alta probabilidad de tuberculosis según IA',
        body:
          'La IA estima una probabilidad alta de tuberculosis. Es recomendable una valoración médica cercana, ' +
          'revisar antecedentes del paciente y complementar con exámenes diagnósticos adicionales. ' +
          'Este resultado debe ser siempre interpretado por un profesional.',
      }
    }

    if (tbVal >= 40) {
      return {
        title: 'Probabilidad intermedia de tuberculosis según IA',
        body:
          'La IA no muestra un patrón claramente normal ni claramente compatible con TB, sino una zona intermedia. ' +
          'Se sugiere correlacionar estrechamente con la clínica, antecedentes y otros exámenes de imagen o laboratorio, ' +
          'y considerar una segunda lectura por especialista.',
      }
    }

    if (tbVal >= 20) {
      return {
        title: 'Probabilidad baja–intermedia de tuberculosis según IA',
        body:
          'La IA estima una probabilidad relativamente baja de TB, aunque no la descarta por completo. ' +
          'Si el paciente presenta síntomas o factores de riesgo, se recomienda mantener vigilancia clínica ' +
          'y considerar estudios adicionales según criterio médico.',
      }
    }

    if (tbVal >= 0 && tbVal < 20) {
      if (normalVal >= 80) {
        return {
          title:
            'Patrón mayormente compatible con radiografía sin hallazgos sugerentes de TB',
          body:
            'La IA muestra una probabilidad muy baja de tuberculosis y una alta probabilidad de imagen considerada “normal”. ' +
            'Esto sugiere ausencia de hallazgos evidentes de TB en la radiografía analizada. ' +
            'De todas formas, debe interpretarse junto a la historia clínica y el examen físico.',
        }
      }

      return {
        title: 'Muy baja probabilidad de tuberculosis según IA',
        body:
          'La probabilidad estimada de TB es muy baja. La radiografía no muestra patrones fuertemente sugerentes de tuberculosis según el modelo. ' +
          'Si persisten síntomas o dudas clínicas, corresponde al profesional decidir si requiere otros estudios o seguimiento.',
      }
    }

    return {
      title: 'Interpretación no disponible',
      body:
        'Ocurrió un valor fuera de rango en las probabilidades. Vuelve a ejecutar el análisis o revisa la imagen de origen.',
    }
  }, [hasResult, tbVal, normalVal])

  // ============================
  // Cargar estudios (médico y admin)
  // ============================
  useEffect(() => {
    if (!canUseIA) return

    ;(async () => {
      try {
        const data = await listEstudios()
        setEstudios(data)
      } catch (e) {
        setError(parseApiError(e))
      }
    })()
  }, [canUseIA])

  // ============================
  // Preview imagen
  // ============================
  useEffect(() => {
    if (!file) {
      setPreview(null)
      return
    }
    const url = URL.createObjectURL(file)
    setPreview(url)

    return () => URL.revokeObjectURL(url)
  }, [file])

  // ============================
  // Seleccionar archivo
  // ============================
  function onPick(e) {
    const f = e.target.files?.[0]
    if (!f) return

    if (!ACCEPTED.includes(f.type)) {
      setFile(null)
      setPreview(null)
      setOkMsg('')
      return setError('Formato no soportado. Usa JPG o PNG.')
    }

    if (f.size > MAX_MB * 1024 * 1024) {
      setFile(null)
      setPreview(null)
      setOkMsg('')
      return setError(`El archivo supera ${MAX_MB}MB`)
    }

    // Reinicia todo el estado anterior
    setError('')
    setOkMsg('')
    setFile(f)
    setPreview(null)
    setRaw(null)

    setNormalPct('–')
    setTbPct('–')
    setNormalVal(0)
    setTbVal(0)
    setProgress(0)
    setObservaciones('')
  }

  // ============================
  // Ejecutar IA
  // ============================
  async function onPredict() {
    if (!canUseIA) {
      return setError(
        'Este módulo de análisis de IA está disponible solo para usuarios con rol médico o administrador.'
      )
    }
    if (!file) return setError('Selecciona una imagen')

    setBusyPredict(true)
    setError('')
    setOkMsg('')
    setProgress(0)

    try {
      const data = await predictXRay(file, (p) => {
        if (typeof p === 'number') setProgress(p)
      })

      const n = Math.round((data?.normal || 0) * 100)
      const t = Math.round((data?.tuberculosis || 0) * 100)

      setRaw(data?.raw || data)
      setNormalPct(`${n}%`)
      setTbPct(`${t}%`)
      setNormalVal(n)
      setTbVal(t)

      const obsLines = [
        'Informe IA automático:',
        `- Probabilidad de imagen Normal: ${n}%`,
        `- Probabilidad de Tuberculosis: ${t}%`,
        '',
        'Este resultado es orientativo y debe ser confirmado por un profesional de la salud.',
      ].join('\n')

      setObservaciones(obsLines)
      setOkMsg('Análisis IA completado correctamente')
    } catch (e) {
      setError(parseApiError(e))
    } finally {
      setBusyPredict(false)
    }
  }

  // ============================
  // Guardar informe IA + imagen
  // (admin y médico usan el mismo flujo)
  // ============================
  async function onSaveInforme() {
    if (!canUseIA) {
      return setError(
        'Solo usuarios con rol médico o administrador pueden guardar informes.'
      )
    }
    if (!raw) return setError('Primero ejecuta el análisis IA')
    if (!estudioId) return setError('Selecciona un estudio')

    setBusySave(true)
    setError('')
    setOkMsg('')

    const contenido = JSON.stringify(
      {
        fuente: 'IA',
        resumen: mainLabel,
        resultado: {
          normal: raw?.normal ?? null,
          tuberculosis: raw?.tuberculosis ?? null,
          predictions: raw?.predictions ?? null,
        },
        interpretacion_textual: interpretation,
      },
      null,
      2
    )

    try {
      await createInforme({
        estudio_id: Number(estudioId),
        contenido,
        estado_id: Number(estadoId),
        observaciones: observaciones?.trim() || null,
      })

      if (file) {
        const fd = new FormData()
        fd.append('estudio_id', String(estudioId))
        fd.append('file', file)
        fd.append('filename', file.name)
        fd.append('mimetype', file.type || 'image/png')
        fd.append('size_bytes', String(file.size))

        await createImagen(fd)
      }

      setOkMsg('Informe IA y imagen guardados correctamente')
    } catch (e) {
      setError(parseApiError(e))
    } finally {
      setBusySave(false)
    }
  }

  // ============================
  // Bloqueo total si no es admin ni médico
  // ============================
  if (!canUseIA) {
    return (
      <div className="page p-6">
        <div className="max-w-xl mx-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
          <h2 className="text-base font-semibold text-slate-800">
            Acceso restringido al módulo de IA
          </h2>
          <p className="text-sm text-slate-600">
            El módulo de análisis de Rayos X con IA está disponible solo para usuarios con
            rol <span className="font-semibold">médico</span> o{' '}
            <span className="font-semibold">administrador</span>.
          </p>
        </div>

        {error && (
          <div className="mt-4">
            <Toast type="error" message={error} onClose={() => setError('')} />
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="page space-y-6 bg-gradient-to-b from-slate-50 via-sky-50/40 to-slate-50 rounded-3xl p-5 md:p-7 shadow-[0_24px_60px_rgba(15,23,42,0.10)] border border-sky-100/70">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full bg-sky-100/80 px-3 py-1 text-xs font-semibold text-sky-800 ring-1 ring-sky-300/80">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
            Módulo · Análisis de Rayos X con IA
          </div>
          <div>
            <h2 className="title-page text-slate-900">Análisis de Rayos X con IA</h2>
            <p className="text-sm text-slate-500 max-w-2xl">
              Carga una radiografía de tórax y obtén un análisis automático de probabilidad
              de normalidad y Tuberculosis.
            </p>
          </div>

          <div className="inline-flex flex-wrap items-center gap-2 rounded-full bg-white/80 backdrop-blur px-3 py-1 text-[11px] font-medium text-sky-800 ring-1 ring-sky-100/80">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
            <span>Subir imagen</span>
            <span className="mx-1 text-sky-300">•</span>
            <span>Analizar con IA</span>
            <span className="mx-1 text-sky-300">•</span>
            <span>Guardar informe en estudio</span>
          </div>
        </div>

        <div className="flex flex-col items-start md:items-end gap-2 text-xs text-slate-500">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/80 px-2.5 py-1 shadow-sm ring-1 ring-slate-100">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            <span className="font-medium text-slate-700">Normal</span>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full bg-white/80 px-2.5 py-1 shadow-sm ring-1 ring-slate-100">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
            <span className="font-medium text-slate-700">Tuberculosis</span>
          </div>
        </div>
      </div>

      {/* Steps */}
      <div className="grid gap-3 text-xs text-slate-600 md:grid-cols-3">
        <div className="flex items-center gap-3 rounded-2xl border border-sky-100 bg-white/90 backdrop-blur shadow-sm shadow-sky-100/40 px-3.5 py-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-sky-100 text-xs font-semibold text-sky-700 ring-1 ring-sky-200">
            1
          </div>
          <div>
            <p className="font-semibold text-slate-800">Subir radiografía</p>
            <p>Imagen JPG o PNG.</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-sky-100 bg-white/90 backdrop-blur shadow-sm shadow-sky-100/40 px-3.5 py-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-sky-100 text-xs font-semibold text-sky-700 ring-1 ring-sky-200">
            2
          </div>
          <div>
            <p className="font-semibold text-slate-800">Analizar con IA</p>
            <p>Calcula probabilidad.</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-sky-100 bg-white/90 backdrop-blur shadow-sm shadow-sky-100/40 px-3.5 py-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-sky-100 text-xs font-semibold text-sky-700 ring-1 ring-sky-200">
            3
          </div>
          <div>
            <p className="font-semibold text-slate-800">Guardar informe</p>
            <p>Asocia a un estudio.</p>
          </div>
        </div>
      </div>

      {/* Bloque principal */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.95fr)]">
        {/* Columna izquierda: carga + preview + resultados */}
        <div className="space-y-4">
          {/* Subir imagen */}
          <div className="rounded-2xl border border-slate-100 bg-white/95 backdrop-blur p-4 shadow-[0_18px_40px_rgba(15,23,42,0.06)]">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-sm font-semibold text-slate-800">
                1. Subir imagen
              </h3>
              {file && (
                <span className="rounded-full bg-slate-50 px-2.5 py-1 text-[11px] text-slate-500 ring-1 ring-slate-100">
                  Archivo seleccionado
                </span>
              )}
            </div>
            <p className="mb-3 text-xs text-slate-500">
              JPG o PNG · Máx. {MAX_MB} MB
            </p>

            <div className="flex flex-col gap-3 md:flex-row md:items-center">
              <label className="flex flex-1 cursor-pointer items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 px-4 py-6 text-center text-xs text-slate-500 hover:bg-slate-100 transition-colors">
                <div className="space-y-1">
                  <p className="font-medium text-slate-700">
                    Haz clic para seleccionar una imagen
                  </p>
                  {file && (
                    <p className="mt-1 text-[11px] text-slate-500">
                      Seleccionado:{' '}
                      <span className="font-medium truncate max-w-[180px] inline-block align-bottom">
                        {file.name}
                      </span>
                    </p>
                  )}
                  {!file && (
                    <p className="text-[11px] text-slate-400">
                      También puedes arrastrar y soltar el archivo aquí.
                    </p>
                  )}
                </div>
                <input
                  type="file"
                  accept={ACCEPTED.join(',')}
                  onChange={onPick}
                  className="hidden"
                />
              </label>

              <button
                className="btn-primary min-w-[170px] justify-center shadow-[0_12px_30px_rgba(56,189,248,0.45)]"
                disabled={!canPredict}
                onClick={onPredict}
              >
                {busyPredict ? <Spinner /> : 'Analizar con IA'}
              </button>
            </div>

            {busyPredict && (
              <div className="mt-3 flex items-center gap-2 text-xs text-slate-600">
                <div className="h-1.5 flex-1 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-sky-400 via-sky-500 to-emerald-400 transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <span className="min-w-[40px] text-right font-medium">
                  {progress}%
                </span>
              </div>
            )}

            {preview && (
              <div className="mt-4">
                <p className="mb-1 text-xs font-medium text-slate-600">
                  Vista previa
                </p>
                <div className="flex justify-center">
                  <div className="rounded-2xl border border-slate-100 bg-slate-950/5 p-2 shadow-inner max-w-md">
                    <img
                      src={preview}
                      alt="Vista previa radiografía"
                      className="max-h-80 rounded-xl bg-black/80 object-contain mx-auto"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Resultados IA */}
          <div className="rounded-2xl border border-slate-100 bg-white/95 backdrop-blur p-4 shadow-[0_18px_40px_rgba(15,23,42,0.06)]">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-slate-800">
                2. Resultados IA
              </h3>

              <div
                className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-medium ring-1 ${mainLabelTone}`}
              >
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-current/70" />
                <span className="line-clamp-1">{mainLabel}</span>
              </div>
            </div>

            <div className="mb-4 flex flex-wrap gap-6 text-sm">
              <div className="space-y-1">
                <p className="text-xs text-slate-500">Normal</p>
                <p className="text-xl font-semibold text-emerald-600">
                  {normalPct}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-slate-500">Tuberculosis</p>
                <p className="text-xl font-semibold text-rose-600">{tbPct}</p>
              </div>
            </div>

            <div className="space-y-4">
              {/* Barra Normal */}
              <div>
                <div className="mb-1 flex justify-between text-[11px] text-slate-500">
                  <span>Normal</span>
                  <span>{normalPct}</span>
                </div>
                <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-400 to-emerald-500 transition-all duration-500"
                    style={{ width: `${normalVal}%` }}
                  />
                </div>
              </div>

              {/* Barra TB */}
              <div>
                <div className="mb-1 flex justify-between text-[11px] text-slate-500">
                  <span>Tuberculosis</span>
                  <span>{tbPct}</span>
                </div>
                <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-rose-400 to-rose-500 transition-all duration-500"
                    style={{ width: `${tbVal}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Interpretación textual según porcentajes */}
            <div className="mt-4 rounded-xl bg-slate-50/80 px-3.5 py-3 border border-slate-100">
              <p className="text-xs font-semibold text-slate-700 mb-1">
                Interpretación del resultado
              </p>
              <p className="text-[11px] font-medium text-slate-700 mb-0.5">
                {interpretation.title}
              </p>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                {interpretation.body}
              </p>
            </div>

            <p className="mt-3 text-[11px] text-slate-500">
              Este módulo de IA entrega un apoyo orientativo. El diagnóstico y las
              decisiones clínicas siempre deben ser realizados por un profesional de la
              salud.
            </p>
          </div>
        </div>

        {/* Columna derecha: guardar */}
        <div className="rounded-2xl border border-slate-100 bg-white/95 backdrop-blur p-4 shadow-[0_18px_40px_rgba(15,23,42,0.06)] flex flex-col gap-4">
          <div>
            <h3 className="mb-1 text-sm font-semibold text-slate-800">
              3. Guardar informe en estudio
            </h3>
            <p className="text-xs text-slate-500">
              Asocia el resultado a un estudio del paciente.
            </p>
          </div>

          <div className="grid gap-3 text-sm flex-1">
            {/* Estudio */}
            <div className="space-y-1">
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Estudio
              </label>
              <select
                className="input"
                value={estudioId}
                onChange={(e) => setEstudioId(e.target.value)}
              >
                <option value="">— Selecciona un estudio —</option>
                {estudios.map((e) => (
                  <option key={e.id} value={e.id}>
                    #{e.id} · {e.titulo || 'Sin título'}
                  </option>
                ))}
              </select>
              {selectedStudy && (
                <p className="text-[11px] text-slate-500">
                  Estudio {String(selectedStudy.id)} seleccionado.
                </p>
              )}
            </div>

            {/* Estado informe */}
            <div className="space-y-1">
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Estado
              </label>
              <select
                className="input"
                value={estadoId}
                onChange={(e) => setEstadoId(e.target.value)}
              >
                <option value={1}>Borrador</option>
                <option value={2}>En revisión</option>
                <option value={3}>Final</option>
              </select>
            </div>

            {/* Observaciones */}
            <div className="space-y-1">
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Observaciones
              </label>
              <textarea
                className="input min-h-28 text-sm whitespace-pre-wrap"
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                placeholder="Notas clínicas o comentarios…"
              />
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between gap-3">
            <p className="text-[11px] text-slate-500 max-w-xs">
              Se guardará el informe IA, la interpretación y la imagen asociada al estudio
              seleccionado.
            </p>
            <button
              className="btn-primary min-w-[190px] justify-center shadow-[0_12px_30px_rgba(56,189,248,0.45)]"
              disabled={!canSave}
              onClick={onSaveInforme}
            >
              {busySave ? <Spinner /> : 'Guardar informe IA'}
            </button>
          </div>
        </div>
      </div>

      {/* Notificaciones */}
      {error && (
        <Toast
          type="error"
          message={error}
          onClose={() => setError('')}
        />
      )}

      {okMsg && (
        <Toast
          type="success"
          message={okMsg}
          onClose={() => setOkMsg('')}
        />
      )}
    </div>
  )
}
