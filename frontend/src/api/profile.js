// frontend/src/api/profile.js
import { api } from './client'

/**
 * API de perfil de usuario (DiagnosticaDoc)
 *
 * Funciones expuestas:
 *  - updateProfileAdaptive(payload, userId?)
 *  - changePasswordAdaptive({ current_password, new_password }, userId?)
 *
 * Backend real:
 *  - PATCH /auth/me              -> actualizar datos del usuario autenticado
 *  - POST  /auth/change-password -> cambiar contraseña del usuario autenticado
 *
 * Nota: el backend identifica al usuario por el token JWT,
 *       el userId que se pasa desde el frontend es opcional y no se usa aquí.
 */

/**
 * Actualiza el perfil del usuario autenticado.
 *
 * Campos soportados:
 *  - full_name?: string
 *  - avatar_url?: string
 *  - email?: string (si decides permitir cambiarlo)
 *
 * Ejemplo de uso (Profile.jsx):
 *   await updateProfileAdaptive(payload, user.id)
 */
export async function updateProfileAdaptive(payload = {}, userId) {
  // No usamos userId en este backend, se deja solo para compatibilidad
  void userId

  const body = {}

  // Nombre completo
  if (typeof payload.full_name === 'string') {
    const v = payload.full_name.trim()
    if (v) {
      body.full_name = v
    }
  }

  // Avatar (URL). Si quieres permitir limpiar el avatar enviando vacío,
  // puedes quitar el if(v) y enviar siempre aunque sea "".
  if (typeof payload.avatar_url === 'string') {
    const v = payload.avatar_url.trim()
    if (v) {
      body.avatar_url = v
    }
  }

  // Email (si alguna vez lo usas para editar)
  if (typeof payload.email === 'string') {
    const v = payload.email.trim().toLowerCase()
    if (v) {
      body.email = v
    }
  }

  const res = await api.patch('/auth/me', body)
  // El backend devuelve el usuario actualizado (UserOut)
  return res.data
}

/**
 * Cambia la contraseña del usuario autenticado.
 *
 * Backend:
 *  - POST /auth/change-password
 *    body: { current_password, new_password }
 *
 * Ejemplo (Profile.jsx):
 *   await changePasswordAdaptive(
 *     { current_password: pwdCurrent, new_password: pwdNew },
 *     user.id
 *   )
 */
export async function changePasswordAdaptive(
  { current_password, new_password },
  userId
) {
  // Tampoco usamos userId aquí, va por token
  void userId

  const body = { current_password, new_password }

  const res = await api.post('/auth/change-password', body)
  // Tu endpoint responde 204 (sin body), así que res.data será undefined.
  // No pasa nada: en el componente solo usamos que no haya error.
  return res.data
}
