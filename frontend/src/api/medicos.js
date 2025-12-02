// frontend/src/api/medicos.js
import { api } from "./client"

// Normaliza un médico que viene del backend
function fromApi(m) {
  if (!m) return null
  return {
    id: m.id,
    nombre: m.nombre || "",
    avatar_url: m.avatar_url || null,
    rut: m.rut || "",
    especialidad: m.especialidad || "",
    registro_colegio: m.registro_colegio || "",
    telefono: m.telefono || "",
    telefono2: m.telefono2 || "",
    email: m.email || m.user_email || "",
    user_id: m.user_id ?? null,
    horarios: Array.isArray(m.horarios) ? m.horarios : [],
    creado_en: m.creado_en || null,
  }
}

// =========================
// LISTAR (PÚBLICO)
// =========================
export async function listMedicos() {
  // Ruta correcta según tu backend (prefix="/medicos")
  const { data } = await api.get("/medicos")
  if (!Array.isArray(data)) return []
  return data.map(fromApi).filter(Boolean)
}

// =========================
// CRUD INTERNO
// =========================
export async function getMedico(id) {
  const { data } = await api.get(`/medicos/${id}`)
  return fromApi(data)
}

export async function createMedico(payload) {
  const { data } = await api.post("/medicos", payload)
  return fromApi(data)
}

export async function updateMedico(id, payload) {
  const { data } = await api.put(`/medicos/${id}`, payload)
  return fromApi(data)
}

export async function deleteMedico(id) {
  await api.delete(`/medicos/${id}`)
}
