// src/pages/ImagesPage.jsx
import { useEffect, useRef, useState } from 'react'
import Spinner from '../components/ui/Spinner'
import { Toast } from '../components/ui/Toast'
import {
  listImagenes,
  createImagen,
  updateImagen,
  deleteImagen,
} from '../api/imagenes'
import { parseApiError } from '../api/client'
import { useAuth } from '../auth/AuthContext'

const MAX_BYTES = 10 * 1024 * 1024 // 10 MB
const ACCEPT = 'image/*'

function fmtBytes(n) {
  if (!n && n !== 0) return ''
  const u = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(n) / Math.log(1024))
  return `${(n / Math.pow(1024, i)).toFixed(1)} ${u[i]}`
}

const EMPTY_FORM = {
  estudio_id: '',
  filename: '',
  url: '',
  mimetype: '',
  size_bytes: '',
  file: null,
}

export default function ImagesPage() {
  const { user } = useAuth() || {}
  const role = user?.role || user?.rol || user?.tipo || null

  const [loading, setLoading] = useState(true)
  const [rows, setRows] = useState([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [editing, setEditing] = useState(null)

  const [form, setForm] = useState(EMPTY_FORM)
  const [sendingFile, setSendingFile] = useState(false)
  const [previewUrl, setPreviewUrl] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const fileInputRef = useRef(null)

  // ==========================
  // Carga inicial
  // ==========================
  useEffect(() => {
    let mounted = true

    async function load() {
      try {
        setLoading(true)
        const res = await listImagenes()
        if (!mounted) return
        const data = Array.isArray(res) ? res : res?.items || []
        setRows(data)
      } catch (err) {
        if (!mounted) return
        setError(parseApiError(err))
      } finally {
        if (mounted) setLoading(false)
      }
    }

    load()
    return () => {
      mounted = false
    }
  }, [])

  // ==========================
  // Helpers de formulario
  // ==========================

  function resetForm() {
    setForm(EMPTY_FORM)
    setSendingFile(false)
    setPreviewUrl('')
    setEditing(null)
    setError('')
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  function handleChange(e) {
    const { name, value } = e.target
    setForm(prev => ({
      ...prev,
      [name]: value,
    }))

    // Si el usuario escribe URL, asumimos modo URL (no archivo)
    if (name === 'url') {
      if (value && value.trim() !== '') {
        setSendingFile(false)
        setPreviewUrl(value.trim())
        setForm(prev => ({
          ...prev,
          file: null,
          filename: prev.filename,
          mimetype: prev.mimetype,
          size_bytes: prev.size_bytes,
        }))
        if (fileInputRef.current) {
          fileInputRef.current.value = ''
        }
      } else if (!sendingFile) {
        setPreviewUrl('')
      }
    }
  }

  function handleFileChange(e) {
    const file = e.target.files && e.target.files[0]
    if (!file) {
      setForm(prev => ({
        ...prev,
        file: null,
        size_bytes: '',
      }))
      if (!form.url) setPreviewUrl('')
      setSendingFile(false)
      return
    }

    // Validar tamaño
    if (file.size > MAX_BYTES) {
      setError(`El archivo supera el máximo permitido (${fmtBytes(MAX_BYTES)}).`)
      e.target.value = ''
      return
    }

    // Validar tipo mime
    if (ACCEPT === 'image/*' && !file.type.startsWith('image/')) {
      setError('Solo se permiten archivos de imagen.')
      e.target.value = ''
      return
    }

    const objectUrl = URL.createObjectURL(file)
    setPreviewUrl(objectUrl)
    setSendingFile(true)
    setError('')

    setForm(prev => ({
      ...prev,
      file,
      filename: prev.filename || file.name,
      mimetype: file.type || prev.mimetype,
      size_bytes: file.size,
      url: '',
    }))
  }

  function handleEdit(row) {
    setEditing(row)
    setSendingFile(false)
    setPreviewUrl(row.url || '')
    setError('')

    setForm({
      estudio_id: row.estudio_id ?? '',
      filename: row.filename ?? '',
      url: row.url ?? '',
      mimetype: row.mimetype ?? '',
      size_bytes: row.size_bytes ?? '',
      file: null,
    })

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  async function handleDelete(row) {
    if (!window.confirm('¿Eliminar esta imagen?')) return
    try {
      await deleteImagen(row.id)
      setRows(prev => prev.filter(r => r.id !== row.id))
      setMessage('Imagen eliminada correctamente.')
    } catch (err) {
      setError(parseApiError(err))
    }
  }

  // ==========================
  // Submit (create/update)
  // ==========================
  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setMessage('')

    // Validaciones simples
    if (!form.estudio_id || isNaN(Number(form.estudio_id))) {
      setError('Debe indicar un ID de estudio válido.')
      return
    }

    if (sendingFile) {
      if (!form.file) {
        setError('Debe seleccionar un archivo de imagen.')
        return
      }
    } else {
      if (!form.url || !form.url.trim()) {
        setError('Debe indicar una URL o seleccionar un archivo.')
        return
      }
    }

    setSubmitting(true)
    try {
      const estudioIdInt = Number(form.estudio_id)
      let saved

      if (editing) {
        // === UPDATE ===
        if (sendingFile && form.file) {
          const fd = new FormData()
          fd.append('estudio_id', String(estudioIdInt))
          fd.append('file', form.file)
          if (form.filename) fd.append('filename', form.filename)
          if (form.mimetype) fd.append('mimetype', form.mimetype)
          if (form.size_bytes) fd.append('size_bytes', String(form.size_bytes))

          saved = await updateImagen(editing.id, fd)
        } else {
          const payload = {
            estudio_id: estudioIdInt,
            filename: form.filename || undefined,
            url: form.url || undefined,
            mimetype: form.mimetype || undefined,
            size_bytes: form.size_bytes
              ? Number(form.size_bytes)
              : undefined,
          }
          saved = await updateImagen(editing.id, payload)
        }

        setRows(prev => prev.map(r => (r.id === saved.id ? saved : r)))
        setMessage('Imagen actualizada correctamente.')
      } else {
        // === CREATE ===
        if (sendingFile && form.file) {
          const fd = new FormData()
          fd.append('estudio_id', String(estudioIdInt))
          fd.append('file', form.file)
          if (form.filename) fd.append('filename', form.filename)
          if (form.mimetype) fd.append('mimetype', form.mimetype)
          if (form.size_bytes) fd.append('size_bytes', String(form.size_bytes))

          saved = await createImagen(fd)
        } else {
          const payload = {
            estudio_id: estudioIdInt,
            filename: form.filename || undefined,
            url: form.url || undefined,
            mimetype: form.mimetype || undefined,
            size_bytes: form.size_bytes
              ? Number(form.size_bytes)
              : undefined,
          }
          saved = await createImagen(payload)
        }

        setRows(prev => [saved, ...prev])
        setMessage('Imagen creada correctamente.')
      }

      resetForm()
    } catch (err) {
      setError(parseApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const isEditing = !!editing
  const total = rows.length

  // ==========================
  // Render
  // ==========================
  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
      {/* Header de página */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-sky-600 uppercase">
            Módulo de imágenes
          </p>
          <div className="flex items-center gap-2 mt-1">
            <h1 className="text-2xl font-semibold text-slate-900">
              Imágenes de estudios
            </h1>
            {total > 0 && (
              <span className="inline-flex items-center rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-medium text-sky-700 border border-sky-100">
                {total === 1 ? '1 imagen' : `${total} imágenes`}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500 max-w-xl">
            Sube y administra las imágenes asociadas a cada estudio. Puedes
            cargar archivos directamente o enlazar imágenes externas por URL.
          </p>
          {role && (
            <p className="mt-1 text-xs text-slate-400">
              Rol actual: <span className="font-semibold">{role}</span>
            </p>
          )}
        </div>
      </div>

      {/* Card formulario */}
      <div className="card bg-white/95 border border-sky-100/80 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 pt-4 pb-3 border-b border-sky-50 bg-sky-25/50 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-sky-900">
              {isEditing ? 'Editar imagen' : 'Nueva imagen'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 max-w-md">
              Indica el estudio al que pertenece la imagen y súbela desde tu
              equipo o mediante una URL.
            </p>
          </div>
          <div className="hidden sm:flex flex-col items-end text-[11px] text-slate-400">
            <span>1. Seleccionar estudio</span>
            <span>2. Cargar imagen o URL</span>
            <span>3. Guardar y revisar en la lista</span>
          </div>
        </div>

        <form
          className="px-5 py-4 bg-sky-25/30 space-y-4"
          onSubmit={handleSubmit}
        >
          {/* Primera fila: datos principales */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Estudio */}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                ID de estudio <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                name="estudio_id"
                value={form.estudio_id}
                onChange={handleChange}
                className="w-full rounded-xl border border-sky-100 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400/60 focus:border-sky-300"
                placeholder="Ej: 1"
              />
              <p className="mt-1 text-[11px] text-slate-400">
                Debe corresponder a un estudio existente.
              </p>
            </div>

            {/* Nombre archivo */}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Nombre de archivo (opcional)
              </label>
              <input
                type="text"
                name="filename"
                value={form.filename}
                onChange={handleChange}
                className="w-full rounded-xl border border-sky-100 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400/60 focus:border-sky-300"
                placeholder="nombre_opcional.png"
              />
            </div>

            {/* Tipo MIME */}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Tipo MIME (opcional)
              </label>
              <input
                type="text"
                name="mimetype"
                value={form.mimetype}
                onChange={handleChange}
                className="w-full rounded-xl border border-sky-100 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400/60 focus:border-sky-300"
                placeholder="image/png, image/jpeg..."
              />
            </div>
          </div>

          {/* Segunda fila: URL / archivo */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* URL */}
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                URL de la imagen (si no subes archivo)
              </label>
              <input
                type="url"
                name="url"
                value={form.url}
                onChange={handleChange}
                className="w-full rounded-xl border border-sky-100 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400/60 focus:border-sky-300"
                placeholder="https://ejemplo.com/imagen.png"
              />
              <p className="mt-1 text-[11px] text-slate-400">
                Si indicas una URL, no es necesario subir archivo.
              </p>
            </div>

            {/* Archivo */}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Archivo de imagen
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPT}
                onChange={handleFileChange}
                className="block w-full text-xs text-slate-600 file:mr-2 file:px-3 file:py-1.5 file:rounded-full file:border-0 file:text-xs file:font-medium file:bg-sky-100 file:text-sky-700 hover:file:bg-sky-200"
              />
              {form.size_bytes && (
                <p className="text-[11px] text-slate-400 mt-1">
                  Tamaño: {fmtBytes(form.size_bytes)} (máx. {fmtBytes(MAX_BYTES)})
                </p>
              )}
              <button
                type="button"
                onClick={resetForm}
                className="mt-2 text-[11px] text-slate-500 hover:text-slate-700 underline"
              >
                Limpiar formulario
              </button>
            </div>
          </div>

          {/* Preview */}
          {previewUrl && (
            <div className="mt-2">
              <p className="text-xs font-medium text-slate-600 mb-1.5">
                Vista previa
              </p>
              <div className="inline-flex rounded-2xl border border-sky-100 bg-white p-2 shadow-xs max-h-64">
                {/* eslint-disable-next-line jsx-a11y/img-redundant-alt */}
                <img
                  src={previewUrl}
                  alt="Vista previa"
                  className="max-h-56 rounded-xl object-contain"
                />
              </div>
            </div>
          )}

          {/* Botón guardar */}
          <div className="pt-2 flex items-center justify-end gap-3">
            <p className="text-[11px] text-slate-400 hidden sm:block">
              Verifica que el estudio y la imagen sean correctos antes de guardar.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center rounded-full bg-sky-700 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-sky-800 focus:outline-none focus:ring-2 focus:ring-sky-400 focus:ring-offset-1 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {submitting
                ? 'Guardando...'
                : isEditing
                ? 'Guardar cambios'
                : 'Guardar imagen'}
            </button>
          </div>
        </form>
      </div>

      {/* Card lista de imágenes */}
      <div className="card bg-white/95 border border-sky-100/80 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 pt-4 pb-3 border-b border-sky-50 bg-sky-25/50 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-sky-900">
              Lista de imágenes
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Revisa las imágenes ya cargadas, edítalas o elimínalas si es necesario.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {loading && <Spinner />}
          </div>
        </div>

        <div className="px-4 pb-4 pt-2 bg-sky-25/40">
          {total === 0 && !loading && (
            <div className="py-8 text-center text-sky-400 text-sm">
              No hay imágenes registradas. Crea una usando el formulario de arriba.
            </div>
          )}

          {total > 0 && (
            <div className="rounded-2xl border border-sky-50 bg-white/90 overflow-hidden">
              <div className="overflow-x-auto">
                <table
                  className="min-w-full text-xs sm:text-sm"
                  aria-label="Tabla de imágenes"
                >
                  <thead className="bg-sky-50/90">
                    <tr>
                      {['ID', 'Estudio', 'Archivo', 'URL', 'Tamaño', 'Acciones'].map(
                        h => (
                          <th
                            key={h}
                            className="px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-sky-900/80"
                          >
                            {h}
                          </th>
                        )
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sky-50">
                    {rows.map(r => (
                      <tr
                        key={r.id}
                        className="hover:bg-sky-50/60 transition-colors"
                      >
                        <td className="px-3 py-2 align-top text-slate-700">
                          #{r.id}
                        </td>
                        <td className="px-3 py-2 align-top text-slate-700">
                          Estudio {r.estudio_id}
                        </td>
                        <td className="px-3 py-2 align-top text-slate-700">
                          {r.filename || (
                            <span className="text-slate-400 italic">
                              Sin nombre
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 align-top max-w-xs">
                          {r.url ? (
                            <a
                              href={r.url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-sky-700 underline break-all"
                            >
                              {r.url}
                            </a>
                          ) : (
                            <span className="text-slate-400 italic">
                              Sin URL
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 align-top text-slate-700">
                          {r.size_bytes != null ? fmtBytes(r.size_bytes) : ''}
                        </td>
                        <td className="px-3 py-2 align-top">
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => handleEdit(r)}
                              className="text-xs text-sky-700 hover:text-sky-900 underline"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(r)}
                              className="text-xs text-rose-600 hover:text-rose-800 underline"
                            >
                              Eliminar
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Toasts */}
      {(message || error) && (
        <Toast
          message={message || error}
          onClose={() => {
            setMessage('')
            setError('')
          }}
        />
      )}
    </div>
  )
}
