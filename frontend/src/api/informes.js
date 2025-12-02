// src/api/informes.js
import api from "./client"

// ============================================================
// TRANSFORMAR RESPUESTA DEL backend → objeto listo para la UI
// ============================================================
const fromApi = (r) => ({
  id: r.id,
  estudio_id: r.estudio_id,

  // Datos del PACIENTE
  paciente_id: r.paciente_id ?? null,
  paciente_nombre: r.paciente_nombre ?? "",
  paciente_rut: r.paciente_rut ?? "",

  // Datos del MÉDICO
  medico_id: r.medico_id ?? null,
  medico_nombre: r.medico_nombre ?? "",

  // Datos del ESTUDIO
  titulo: r.titulo ?? "",
  fecha: r.fecha ?? null,

  // Datos del informe
  estado_id: r.estado_id,
  contenido: r.contenido ?? "",
  observaciones: r.observaciones ?? "",
  creado_en: r.creado_en ?? null,
  creado_por_id: r.creado_por_id ?? null,
})


// ============================================================
// LISTAR INFORMES con parámetros (admin, médico, paciente)
// ============================================================
export const listInformes = async (params = {}) => {
  const res = await api.get("/informes", { params })
  const data = Array.isArray(res.data) ? res.data : []
  return data.map(fromApi)
}


// ============================================================
// CREAR INFORME
// ============================================================
export const createInforme = async (payload) => {
  const res = await api.post("/informes", payload)
  return fromApi(res.data)
}


// ============================================================
// ACTUALIZAR INFORME
// ============================================================
export const updateInforme = async (id, payload) => {
  const res = await api.patch(`/informes/${id}`, payload)
  return fromApi(res.data)
}


// ============================================================
// ELIMINAR INFORME
// ============================================================
export const deleteInforme = async (id) => {
  await api.delete(`/informes/${id}`)
}
