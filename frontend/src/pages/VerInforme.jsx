// src/pages/VerInforme.jsx
import { useEffect, useState, useMemo, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'

import { getEstudio } from '../api/estudios'
import { getPaciente } from '../api/pacientes'
import { getMedico } from '../api/medicos'
import { listInformes } from '../api/informes'
import { api } from '../api/client'
import ReportView from '../components/ReportView'
import Spinner from '../components/ui/Spinner'
import PdfButton from '../components/PdfButton'

// ===============================
// Helpers puros
// ===============================

const API_BASE = (api.defaults?.baseURL || '').replace(/\/+$/, '')

function toAbsoluteUrl(url) {
  if (!url) return ''
  if (/^https?:\/\//i.test(url)) return url
  const path = url.startsWith('/') ? url : `/${url}`
  return API_BASE ? `${API_BASE}${path}` : path
}

function formatDate(value, options = {}) {
  if (!value) return '—'
  try {
    const d = new Date(value)
    if (Number.isNaN(d.getTime())) return String(value)
    const hasTime = typeof value === 'string' && value.includes('T')
    return d.toLocaleString('es-CL', {
      dateStyle: 'short',
      timeStyle: hasTime ? 'short' : undefined,
      ...options,
    })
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

function parseIAResult(content) {
  let data = null
  let text = null

  try {
    const obj = typeof content === 'string' ? JSON.parse(content) : content

    if (obj) {
      text =
        obj.resumen ||
        obj.comentario ||
        (typeof content === 'string' ? content : null)

      if (obj.resultado) {
        const { normal: n, tuberculosis: t } = obj.resultado
        data = {
          normal:
            n != null ? (n <= 1 ? Math.round(n * 100) : Math.round(n)) : null,
          tb: t != null ? (t <= 1 ? Math.round(t * 100) : Math.round(t)) : null,
        }
      }
    }
  } catch {
    if (typeof content === 'string') text = content
  }

  const hasMetrics = data && data.normal != null && data.tb != null
  const resumen = hasMetrics
    ? `Probabilidad Normal: ${data.normal}% • Probabilidad TBC: ${data.tb}%`
    : text || 'Sin análisis automático disponible.'

  return {
    raw: data,
    resumen,
    normalPct: data?.normal ?? null,
    tbPct: data?.tb ?? null,
  }
}

// ===============================
// Componente
// ===============================

export default function VerInforme() {
  const { id } = useParams()
  const navigate = useNavigate()

  const estudioId = Number(id)

  const [loading, setLoading] = useState(true)
  const [loadingInformes, setLoadingInformes] = useState(true)
  const [error, setError] = useState('')

  const [estudio, setEstudio] = useState(null)
  const [paciente, setPaciente] = useState(null)
  const [medico, setMedico] = useState(null)

  const [informes, setInformes] = useState([])
  const [informeSeleccionadoId, setInformeSeleccionadoId] = useState(null)

  const [pdfBusy, setPdfBusy] = useState(false)

  // Imagen seleccionada
  const [imagenSeleccionadaId, setImagenSeleccionadaId] = useState(null)

  // Filtros
  const [filterMode, setFilterMode] = useState('today')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  // ===============================
  // Cargar datos principales
  // ===============================
  useEffect(() => {
    if (!estudioId) return

    let cancelado = false

    async function loadCore() {
      try {
        setLoading(true)
        setError('')

        const est = await getEstudio(estudioId)
        if (cancelado) return

        setEstudio(est)

        const [pac, med] = await Promise.all([
          est.paciente_id ? getPaciente(est.paciente_id) : Promise.resolve(null),
          est.medico_id ? getMedico(est.medico_id) : Promise.resolve(null),
        ])

        if (cancelado) return

        setPaciente(pac)
        setMedico(med)
      } catch (e) {
        console.error(e)
        setError('No fue posible cargar los datos del estudio.')
      } finally {
        if (!cancelado) setLoading(false)
      }
    }

    loadCore()
    return () => {
      cancelado = true
    }
  }, [estudioId])

  // ===============================
  // Carga historial informes
  // ===============================
  useEffect(() => {
    if (!estudioId) return

    let cancelado = false

    async function loadInformes() {
      try {
        setLoadingInformes(true)
        setError('')

        const data = await listInformes({ estudio_id: estudioId })
        if (cancelado) return

        const ordenados = [...data].sort(
          (a, b) => new Date(b.creado_en) - new Date(a.creado_en),
        )

        setInformes(ordenados)
        if (ordenados.length > 0) {
          setInformeSeleccionadoId(ordenados[0].id)
        }
      } catch (e) {
        console.error(e)
        setError('No fue posible cargar los informes del estudio.')
      } finally {
        if (!cancelado) setLoadingInformes(false)
      }
    }

    loadInformes()
    return () => {
      cancelado = true
    }
  }, [estudioId])

  // ===============================
  // Imágenes
  // ===============================
  const tituloEstudio = estudio?.titulo || `Estudio #${estudioId}`

  const imagenesEstudio = useMemo(
    () => (Array.isArray(estudio?.imagenes) ? estudio.imagenes : []),
    [estudio],
  )

  useEffect(() => {
    if (!imagenesEstudio.length) {
      setImagenSeleccionadaId(null)
      return
    }

    setImagenSeleccionadaId((prev) => {
      const existe = prev && imagenesEstudio.some((img) => img.id === prev)
      return existe ? prev : imagenesEstudio[0].id
    })
  }, [imagenesEstudio])

  const imagenPrincipal = useMemo(() => {
    if (!imagenesEstudio.length) return null
    if (imagenSeleccionadaId == null) return imagenesEstudio[0]
    return (
      imagenesEstudio.find((img) => img.id === imagenSeleccionadaId) ||
      imagenesEstudio[0]
    )
  }, [imagenesEstudio, imagenSeleccionadaId])

  const otrasImagenes = useMemo(
    () =>
      imagenPrincipal
        ? imagenesEstudio.filter((img) => img.id !== imagenPrincipal.id)
        : imagenesEstudio,
    [imagenesEstudio, imagenPrincipal],
  )

  const handleVolver = useCallback(() => {
    navigate(-1)
  }, [navigate])

  // ===============================
  // Filtro informes
  // ===============================
  const filteredInformes = useMemo(() => {
    if (!informes || informes.length === 0) return []

    if (filterMode === 'all') return informes

    if (filterMode === 'today') {
      const hoy = new Date()
      return informes.filter((inf) => {
        const d = new Date(inf.creado_en)
        if (Number.isNaN(d.getTime())) return false
        return isSameDay(d, hoy)
      })
    }

    if (filterMode === 'range') {
      if (!dateFrom && !dateTo) return informes

      let fromDate = null
      let toDate = null

      if (dateFrom) {
        const d = new Date(dateFrom + 'T00:00:00')
        if (!Number.isNaN(d.getTime())) fromDate = d
      }

      if (dateTo) {
        const d = new Date(dateTo + 'T23:59:59')
        if (!Number.isNaN(d.getTime())) toDate = d
      }

      return informes.filter((inf) => {
        const d = new Date(inf.creado_en)
        if (Number.isNaN(d.getTime())) return false

        if (fromDate && d < fromDate) return false
        if (toDate && d > toDate) return false
        return true
      })
    }

    return informes
  }, [informes, filterMode, dateFrom, dateTo])

  useEffect(() => {
    if (!filteredInformes || filteredInformes.length === 0) {
      setInformeSeleccionadoId(null)
      return
    }

    setInformeSeleccionadoId((prev) => {
      const existe = prev && filteredInformes.some((inf) => inf.id === prev)
      return existe ? prev : filteredInformes[0].id
    })
  }, [filteredInformes, filterMode])

  const informeActual = useMemo(
    () =>
      filteredInformes.find((i) => i.id === informeSeleccionadoId) || null,
    [filteredInformes, informeSeleccionadoId],
  )

  const iaData = useMemo(() => {
    if (!informeActual) return {}
    return parseIAResult(informeActual.contenido)
  }, [informeActual])

  const notas = useMemo(
    () => (informeActual?.observaciones?.trim() || '-'),
    [informeActual],
  )

  // ===============================
  // Render principal
  // ===============================
  if (loading && !estudio) {
    return (
      <div className="p-6">
        <Spinner />
      </div>
    )
  }

  if (error && !estudio) {
    return (
      <div className="p-6 max-w-3xl mx-auto">
        <div className="mb-4">
          <button
            type="button"
            onClick={handleVolver}
            className="text-sm text-sky-700 hover:underline"
          >
            Volver
          </button>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">

      {/* ENCABEZADO */}
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={handleVolver}
            className="text-xs text-sky-700 hover:underline mb-1"
          >
            Volver
          </button>

          <h1 className="text-xl font-semibold text-slate-900">
            Informe de estudio
          </h1>

          <p className="text-xs text-slate-500">
            Estudio #{estudioId} · {tituloEstudio}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[260px,minmax(0,1fr)] max-h-[75vh] overflow-hidden">

        {/* PANEL IZQUIERDO */}
        <aside className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col h-full max-h-[75vh]">

          <div className="flex items-center justify-between gap-2 mb-2">
            <h2 className="text-sm font-semibold text-slate-800">
              Historial de informes
            </h2>
          </div>

          {/* Filtros */}
          {informes.length > 0 && (
            <div className="mb-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500">Filtro de fecha</span>

                <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-0.5">
                  <button
                    type="button"
                    onClick={() => setFilterMode('today')}
                    className={
                      'px-2 py-0.5 text-[11px] rounded-full ' +
                      (filterMode === 'today'
                        ? 'bg-sky-500 text-white'
                        : 'text-slate-600 hover:bg-white')
                    }
                  >
                    Hoy
                  </button>

                  <button
                    type="button"
                    onClick={() => setFilterMode('all')}
                    className={
                      'px-2 py-0.5 text-[11px] rounded-full ' +
                      (filterMode === 'all'
                        ? 'bg-sky-500 text-white'
                        : 'text-slate-600 hover:bg-white')
                    }
                  >
                    Todos
                  </button>

                  <button
                    type="button"
                    onClick={() => setFilterMode('range')}
                    className={
                      'px-2 py-0.5 text-[11px] rounded-full ' +
                      (filterMode === 'range'
                        ? 'bg-sky-500 text-white'
                        : 'text-slate-600 hover:bg-white')
                    }
                  >
                    Rango
                  </button>
                </div>
              </div>

              {filterMode === 'range' && (
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-slate-500 uppercase tracking-wide">
                      Desde
                    </label>
                    <input
                      type="date"
                      className="rounded-lg border border-slate-200 px-2 py-1 text-[11px]"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-slate-500 uppercase tracking-wide">
                      Hasta
                    </label>
                    <input
                      type="date"
                      className="rounded-lg border border-slate-200 px-2 py-1 text-[11px]"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Listado de informes */}
          {loadingInformes ? (
            <div className="flex-1 flex items-center justify-center">
              <Spinner />
            </div>
          ) : informes.length === 0 ? (
            <div className="flex-1 flex items-center">
              <p className="text-xs text-slate-500">
                Este estudio aún no tiene informes registrados.
              </p>
            </div>
          ) : filteredInformes.length === 0 ? (
            <div className="flex-1 flex items-center">
              <p className="text-xs text-slate-500">
                No hay informes para el filtro seleccionado.
              </p>
            </div>
          ) : (
            <div className="mt-1 flex-1 overflow-y-auto pr-1 -mr-1">
              <ul className="space-y-2">
                {filteredInformes.map((inf) => {
                  const isActive = inf.id === informeSeleccionadoId

                  let fuente = 'Manual'
                  try {
                    const obj = JSON.parse(inf.contenido || '{}')
                    if (obj.fuente === 'IA') fuente = 'IA'
                  } catch {}

                  return (
                    <li key={inf.id}>
                      <button
                        type="button"
                        onClick={() => setInformeSeleccionadoId(inf.id)}
                        className={
                          'w-full text-left rounded-xl border px-3 py-2 text-xs transition ' +
                          (isActive
                            ? 'bg-sky-50 border-sky-300 text-sky-800'
                            : 'bg-white border-slate-200 hover:bg-slate-50')
                        }
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold">
                            {fuente === 'IA' ? 'Informe IA' : 'Informe clínico'}
                          </span>

                          <span className="text-[10px] uppercase tracking-wide text-slate-500">
                            #{inf.id}
                          </span>
                        </div>

                        <div className="mt-1 text-[11px] text-slate-500">
                          {formatDate(inf.creado_en)}
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </aside>

        {/* PANEL DERECHO */}
        <section className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-4 h-full max-h-[75vh] overflow-y-auto">

          {/* IMÁGENES */}
          {imagenesEstudio.length > 0 && (
            <div className="mb-4">
              <h2 className="text-sm font-semibold text-slate-800 mb-3">
                Imágenes asociadas al estudio
              </h2>

              <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-start">

                {imagenPrincipal && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <p className="text-[11px] text-slate-500 mb-2">Vista principal</p>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex justify-center">
                      <img
                        src={toAbsoluteUrl(imagenPrincipal.url)}
                        alt={imagenPrincipal.filename || `Imagen #${imagenPrincipal.id}`}
                        className="max-h-[420px] w-full max-w-2xl object-contain rounded-lg"
                      />
                    </div>

                    {imagenPrincipal.filename && (
                      <p className="mt-2 text-[11px] text-slate-500 truncate">
                        {imagenPrincipal.filename}
                      </p>
                    )}
                  </div>
                )}

                {otrasImagenes.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] text-slate-500">Otras imágenes del estudio</p>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {otrasImagenes.map((img) => (
                        <figure
                          key={img.id}
                          className="rounded-xl border border-slate-200 bg-white p-2 cursor-pointer hover:border-sky-300 hover:bg-sky-50 transition"
                          onClick={() => setImagenSeleccionadaId(img.id)}
                        >
                          <div className="rounded-lg bg-slate-50 overflow-hidden">
                            <img
                              src={toAbsoluteUrl(img.url)}
                              alt={img.filename || `Imagen #${img.id}`}
                              className="aspect-[4/5] w-full object-contain"
                            />
                          </div>

                          <figcaption className="mt-1 text-[10px] text-slate-500 truncate">
                            {img.filename || `Imagen #${img.id}`}
                          </figcaption>
                        </figure>
                      ))}
                    </div>
                  </div>
                )}

              </div>
            </div>
          )}

          {/* INFORME + BOTÓN PDF */}
          {informeActual ? (
            <>
              <ReportView
                paciente={paciente}
                medico={medico}
                estudio={estudio}
                ia={iaData}
                notas={notas}
                imagenes={imagenesEstudio}
              />

              <div className="mt-6 flex justify-end">
                <PdfButton
                  payload={{
                    paciente,
                    medico,
                    estudio,
                    informe: informeActual,
                    ia: iaData,
                    imagenes: imagenesEstudio,
                  }}
                  nombreArchivo={`informe_estudio_${estudioId}.pdf`}
                />
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-600">
              Selecciona un informe del historial para ver el detalle.
            </p>
          )}

        </section>
      </div>
    </div>
  )
}
