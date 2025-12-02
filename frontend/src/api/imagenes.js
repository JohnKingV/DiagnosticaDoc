// src/api/imagenes.js
import { api } from './client'

// ===============================
// Helpers locales
// ===============================
function isBlank(v) {
  return v === null || v === undefined || String(v).trim() === ''
}

function toIntOrNull(v) {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  return Number.isNaN(n) ? null : n
}

function parseDateOrNull(v) {
  if (!v) return null
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? null : d
}

// Base de la API (para construir URLs absolutas de media)
const API_BASE =
  (api.defaults &&
    api.defaults.baseURL &&
    api.defaults.baseURL.replace(/\/+$/, '')) ||
  ''

function toAbsoluteUrl(url) {
  if (!url) return ''
  if (/^https?:\/\//i.test(url)) return url
  if (!API_BASE) return url
  const path = url.startsWith('/') ? url : `/${url}`
  return `${API_BASE}${path}`
}

// ===============================
// Helpers de mapeo
// ===============================
const fromApi = (r) => {
  const rawUrl = r.url ?? ''
  const resolvedUrl = toAbsoluteUrl(rawUrl)

  return {
    id: r.id,
    estudio_id: r.estudio_id,
    filename: r.filename ?? '',
    url: resolvedUrl,
    mimetype: r.mimetype ?? '',
    size_bytes: r.size_bytes ?? null,
    // Soportamos ambos nombres por si el schema usa creado_en
    created_at: parseDateOrNull(r.created_at || r.creado_en),
    updated_at: parseDateOrNull(r.updated_at || r.actualizado_en),
  }
}

const toApiCreate = (i) => ({
  estudio_id: toIntOrNull(i.estudio_id),
  filename: isBlank(i.filename) ? undefined : String(i.filename).trim(),
  url: isBlank(i.url) ? null : String(i.url).trim(),
  mimetype: isBlank(i.mimetype) ? null : String(i.mimetype).trim(),
  size_bytes: toIntOrNull(i.size_bytes),
})

const toApiUpdate = (i) => {
  const out = {}
  if ('estudio_id' in i) out.estudio_id = toIntOrNull(i.estudio_id)
  if ('filename' in i)
    out.filename = isBlank(i.filename) ? undefined : String(i.filename).trim()
  if ('url' in i) out.url = isBlank(i.url) ? null : String(i.url).trim()
  if ('mimetype' in i)
    out.mimetype = isBlank(i.mimetype) ? null : String(i.mimetype).trim()
  if ('size_bytes' in i) out.size_bytes = toIntOrNull(i.size_bytes)
  return out
}

// ===============================
// API pública
// ===============================

export const listImagenes = async (params = {}) => {
  const res = await api.get('/imagenes', { params })
  const data = res.data ?? []
  return {
    items: data.map(fromApi),
    total: data.length,
  }
}

export const createImagen = async (payload) => {
  // FormData -> upload real con archivo
  if (payload instanceof FormData) {
    const res = await api.post('/imagenes/upload', payload, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return fromApi(res.data)
  }

  // JSON plano
  const res = await api.post('/imagenes', toApiCreate(payload))
  return fromApi(res.data)
}

export const updateImagen = async (id, partial) => {
  if (partial instanceof FormData) {
    const res = await api.patch(`/imagenes/${id}/upload`, partial, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return fromApi(res.data)
  }

  const res = await api.patch(`/imagenes/${id}`, toApiUpdate(partial))
  return fromApi(res.data)
}

export const deleteImagen = async (id) => {
  await api.delete(`/imagenes/${id}`)
}
