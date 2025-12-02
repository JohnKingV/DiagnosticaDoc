// frontend/src/api/pacientes.js
import { api } from "./client"

function calcularEdad(fechaNacimiento) {
  if (!fechaNacimiento) return null
  const d = new Date(fechaNacimiento)
  if (Number.isNaN(d.getTime())) return null
  const hoy = new Date()
  let edad = hoy.getFullYear() - d.getFullYear()
  const m = hoy.getMonth() - d.getMonth()
  if (m < 0 || (m === 0 && hoy.getDate() < d.getDate())) {
    edad--
  }
  return edad
}

function fromApi(p) {
  if (!p) return null

  const edad = calcularEdad(p.fecha_nacimiento)

  // backend actual: p.nombres, p.apellidos, p.documento, telefono, email, fecha_nacimiento, creado_en
  const nombres = p.nombres ?? ""
  const apellidos = p.apellidos ?? ""
  const documento = p.documento ?? ""

  return {
    id: p.id,

    // 🔹 NUEVOS CAMPOS (alineados con backend/tablas)
    nombres,
    apellidos,
    documento,
    fecha_nacimiento: p.fecha_nacimiento || null,
    edad,
    telefono: p.telefono || "",
    email: p.email || "",
    creado_en: p.creado_en || null,

    // 🔹 CAMPOS LEGACY (por si algún componente viejo aún los usa)
    nombre: nombres,                              // antes se usaba nombre
    apellido: apellidos,                          // y apellido
    rut: documento,                               // y rut
    sexo: p.sexo || "",                           // no viene del backend actual, queda vacío
    telefono2: p.telefono2 || "",
    direccion: p.direccion || "",
    ciudad: p.ciudad || "",
    comuna: p.comuna || "",
  }
}

// =========================
// LISTAR (PÚBLICO)
// =========================
export async function listPacientes() {
  const { data } = await api.get("/pacientes/public")
  if (!Array.isArray(data)) return []
  return data.map(fromApi).filter(Boolean)
}

// =========================
// CRUD INTERNO
// =========================
export async function getPaciente(id) {
  const { data } = await api.get(`/pacientes/${id}`)
  return fromApi(data)
}

export async function createPaciente(payload) {
  const { data } = await api.post("/pacientes", payload)
  return fromApi(data)
}

export async function updatePaciente(id, payload) {
  const { data } = await api.put(`/pacientes/${id}`, payload)
  return fromApi(data)
}

export async function deletePaciente(id) {
  await api.delete(`/pacientes/${id}`)
}
