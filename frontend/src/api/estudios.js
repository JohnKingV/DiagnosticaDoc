// src/api/estudios.js
import api from './client'

// ===============================
// Helpers simples
// ===============================
function toIntOrNull(v) {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  return Number.isNaN(n) ? null : n
}

function isBlank(v) {
  return v === null || v === undefined || String(v).trim() === ''
}

// Formatea fecha a YYYY-MM-DD (lo que espera FastAPI/Pydantic)
function toDateOrNull(v) {
  if (!v) return null
  if (v instanceof Date) {
    return v.toISOString().slice(0, 10)
  }
  // si viene como "2025-10-09" lo dejamos tal cual
  const s = String(v).slice(0, 10)
  return s || null
}

// ===============================
// Mapeo desde/hacia API
// ===============================

// 👇 Aquí es CLAVE: copiamos también r.imagenes
const fromApi = (r) => ({
  id: r.id,
  paciente_id: r.paciente_id,
  medico_id: r.medico_id ?? null,
  titulo: r.titulo ?? '',
  descripcion: r.descripcion ?? '',
  fecha_estudio: r.fecha_estudio ?? null,
  creado_en: r.creado_en ?? null,

  // Campos enriquecidos que a veces devuelve el backend
  paciente_nombre: r.paciente_nombre,
  paciente_rut: r.paciente_rut,
  medico_nombre: r.medico_nombre,
  resultado_ia: r.resultado_ia,
  observaciones: r.observaciones,
  estado: r.estado,

  // 👇 IMPORTANTE: pasamos las imágenes tal cual vienen del backend
  imagenes: Array.isArray(r.imagenes) ? r.imagenes : [],

  // Por si en el futuro vienen otros adjuntos
  adjuntos: Array.isArray(r.adjuntos) ? r.adjuntos : [],
})

const toApiCreate = (e) => ({
  paciente_id: toIntOrNull(e.paciente_id),
  titulo: String(e.titulo || '').trim(),
  descripcion: isBlank(e.descripcion) ? null : String(e.descripcion),
  fecha_estudio: toDateOrNull(e.fecha_estudio),
  medico_id: toIntOrNull(e.medico_id),
})

const toApiUpdate = (e) => {
  const out = {}
  if ('paciente_id' in e) out.paciente_id = toIntOrNull(e.paciente_id)
  if ('titulo' in e)
    out.titulo = isBlank(e.titulo) ? null : String(e.titulo).trim()
  if ('descripcion' in e)
    out.descripcion = isBlank(e.descripcion) ? null : String(e.descripcion)
  if ('fecha_estudio' in e) out.fecha_estudio = toDateOrNull(e.fecha_estudio)
  if ('medico_id' in e) out.medico_id = toIntOrNull(e.medico_id)
  return out
}

// ===============================
// API pública
// ===============================

export const listEstudios = async (params = {}) => {
  const res = await api.get('/estudios', { params })

  // Por si mañana devuelves { items: [...] } o { data: [...] }
  const raw = res.data
  let data = []
  if (Array.isArray(raw)) {
    data = raw
  } else if (Array.isArray(raw?.items)) {
    data = raw.items
  } else if (Array.isArray(raw?.data)) {
    data = raw.data
  }

  return data.map(fromApi)
}

export const getEstudio = async (id) => {
  const res = await api.get(`/estudios/${id}`)
  return fromApi(res.data)
}

export const createEstudio = async (payload) => {
  const res = await api.post('/estudios', toApiCreate(payload))
  return fromApi(res.data)
}

// 👇 AQUÍ EL CAMBIO IMPORTANTE: patch → put
export const updateEstudio = async (id, partial) => {
  const res = await api.put(`/estudios/${id}`, toApiUpdate(partial))
  return fromApi(res.data)
}

export const deleteEstudio = async (id) => {
  await api.delete(`/estudios/${id}`)
}
