// src/api/citas.js
import api from "./client"
import axios from "axios"

// ======================================================
// Crear cita SIN TOKEN (modo público o modo mixto)
// ======================================================
export async function crearCitaApi(payload) {
  // 👉 usamos axios “crudo” sin interceptor para NO enviar Authorization
  const axiosSinAuth = axios.create({
    baseURL: api.defaults.baseURL,
    headers: {
      "Content-Type": "application/json",
    },
  })

  const res = await axiosSinAuth.post("/citas", payload)
  return res.data
}

// ======================================================
// Horas ocupadas
// ======================================================
export async function getHorasOcupadas({ medico_id, fecha }) {
  const res = await api.get("/citas/ocupadas", {
    params: { medico_id, fecha },
  })
  return Array.isArray(res.data) ? res.data : []
}

// ======================================================
// Listar citas (requiere login)
// ======================================================
export async function listCitas() {
  const res = await api.get("/citas")
  return Array.isArray(res.data) ? res.data : []
}

// ======================================================
// Obtener una cita (requiere login)
// ======================================================
export async function getCita(id) {
  const res = await api.get(`/citas/${id}`)
  return res.data
}

// ======================================================
// Eliminar cita (requiere login)
// ======================================================
export async function deleteCita(id) {
  await api.delete(`/citas/${id}`)
}
