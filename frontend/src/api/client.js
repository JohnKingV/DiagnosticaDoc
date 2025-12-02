// frontend/src/api/client.js
import axios from 'axios'
import {
  getEndpoint,
  setEndpoint as _setStore,
  clearEndpoint as _clearStore,
  normalizeBase,
} from '../lib/storage'

// ===============================
// Constantes base
// ===============================
const BASE_FALLBACK = 'http://127.0.0.1:8000'
const TOKEN_KEY = 'ACCESS_TOKEN' //clave unificada

// ===============================
// Utils de validación
// ===============================
function stripTrailingSlashes(s) {
  return typeof s === 'string' ? s.replace(/\/+$/, '') : s
}

function isLikelyValidBase(url) {
  if (!url || typeof url !== 'string') return false
  // Permitimos http(s) absolutos o ruta relativa tipo '/api' (para proxy de Vite)
  if (/^https?:\/\//i.test(url)) return true
  if (url.startsWith('/')) return true
  return false
}

function safePickBase(...candidatos) {
  for (const c of candidatos) {
    const clean = stripTrailingSlashes(c)
    if (isLikelyValidBase(clean)) return clean
  }
  return BASE_FALLBACK
}

// ===============================
// Base URL (prioridad: storage válido > .env > fallback)
// ===============================
const ENV_BASE_RAW = import.meta.env.VITE_API_URL
// Normalizamos un poco el ENV_BASE; si viene vacío, lo dejamos como ''
const ENV_BASE = stripTrailingSlashes(ENV_BASE_RAW) || ''

// Si en storage quedó un dominio inválido/expirado (p. ej. trycloudflare viejo),
// lo ignoramos automáticamente.
const SAVED_RAW = getEndpoint()
const SAVED_BASE = isLikelyValidBase(SAVED_RAW)
  ? stripTrailingSlashes(SAVED_RAW)
  : null

export const API_BASE = safePickBase(SAVED_BASE, ENV_BASE, BASE_FALLBACK)

// ===============================
// Axios instance
// ===============================
export const api = axios.create({
  baseURL: API_BASE,
  headers: {
    Accept: 'application/json',
    // ⛔️ NO fijar 'Content-Type' globalmente; así axios puede poner el boundary
    // 'Content-Type': 'application/json',
  },
  // /predict puede tardar más por el modelo -> subimos timeout
  timeout: 90000,
})

// === Request: agrega Authorization si hay token ===
api.interceptors.request.use((config) => {
  try {
    const token =
      localStorage.getItem(TOKEN_KEY) || localStorage.getItem('token') // compat
    if (token) {
      config.headers = config.headers || {}
      config.headers.Authorization = `Bearer ${token}`
    }
  } catch {}
  return config
})

// === Response: normaliza mensajes frecuentes ===
api.interceptors.response.use(
  (res) => res,
  (err) => {
    // Normalizamos algunos errores de red habituales
    if (err.code === 'ECONNABORTED') {
      err.parsedMessage = 'Tiempo de espera agotado (timeout)'
    } else if (err.message && /Network Error/i.test(err.message)) {
      err.parsedMessage =
        'Sin respuesta del servidor (¿URL correcta / servidor arriba?)'
    } else if (err?.request && !err.response) {
      // Casos como ERR_NAME_NOT_RESOLVED / DNS / CORS duro
      err.parsedMessage =
        'Sin respuesta del servidor (DNS/CORS/túnel caído o endpoint inválido)'
    } else if (err.response?.status === 401) {
      err.parsedMessage = '401: No autorizado'
      // Aquí podrías disparar un evento global y que AuthContext haga logout:
      // window.dispatchEvent(new CustomEvent('api:unauthorized'))
    } else if (err.response?.status === 403) {
      err.parsedMessage = '403: Acceso denegado'
    }
    return Promise.reject(err)
  }
)

// ===============================
// Errores uniformes
// ===============================
export function parseApiError(err) {
  if (!err) return 'Error desconocido'
  if (err.parsedMessage) return err.parsedMessage
  if (err.code === 'ECONNABORTED') return 'Tiempo de espera agotado (timeout)'

  // Axios: sin respuesta -> problema de red/DNS/CORS
  if (err.request && !err.response) {
    // Mensaje más explícito para dominios temporales caídos
    return 'Sin respuesta del servidor (DNS/CORS/túnel caído o endpoint inválido)'
  }

  if (err.response) {
    const { status, data } = err.response
    // Pydantic 422
    if (status === 422 && Array.isArray(data?.detail)) {
      const parts = data.detail.map((d) =>
        `${Array.isArray(d.loc) ? d.loc.join('.') : 'body'}: ${d.msg}`
      )
      return `Validación: ${parts.join(' | ')}`
    }
    // Mensajes típicos
    if (typeof data === 'string') return `${status}: ${data}`
    if (data?.detail) {
      return `${status}: ${
        typeof data.detail === 'string'
          ? data.detail
          : JSON.stringify(data.detail)
      }`
    }
    if (data?.message) {
      return `${status}: ${data.message}`
    }
    return `${status}: Error en la solicitud`
  }

  return err.message || 'Error desconocido'
}

// ===============================
// Helpers HTTP básicos
// ===============================
export async function apiGet(path, config) {
  try {
    const { data } = await api.get(path, config)
    return data
  } catch (err) {
    throw new Error(parseApiError(err))
  }
}

export async function apiPost(path, body, config) {
  try {
    const { data } = await api.post(path, body, config)
    return data
  } catch (err) {
    throw new Error(parseApiError(err))
  }
}

export async function apiPut(path, body, config) {
  try {
    const { data } = await api.put(path, body, config)
    return data
  } catch (err) {
    throw new Error(parseApiError(err))
  }
}

export async function apiDelete(path, config) {
  try {
    const { data } = await api.delete(path, config)
    return data
  } catch (err) {
    throw new Error(parseApiError(err))
  }
}

export async function apiPatch(path, body, config) {
  try {
    const { data } = await api.patch(path, body, config)
    return data
  } catch (err) {
    throw new Error(parseApiError(err))
  }
}

// ===============================
// Overrides de baseURL en runtime (seguros)
// ===============================
function _initialBase() {
  return API_BASE || BASE_FALLBACK
}

export function getApiBase() {
  try {
    return api?.defaults?.baseURL || _initialBase()
  } catch {
    return _initialBase()
  }
}

/**
 * Cambia el baseURL en caliente con validación.
 * Acepta 'http(s)://...' o '/api' (para proxy de Vite).
 */
export function setApiBase(url) {
  const normalized = normalizeBase(url)
  const clean = stripTrailingSlashes(normalized)

  if (clean && !isLikelyValidBase(clean)) {
    throw new Error('URL de API inválida. Usa http(s)://... o ruta relativa /api')
  }

  if (clean) _setStore(clean)
  else _clearStore()

  if (api?.defaults) {
    api.defaults.baseURL = clean || ENV_BASE || BASE_FALLBACK
  }
  return getApiBase()
}

export function clearApiBase() {
  _clearStore()
  if (api?.defaults) {
    api.defaults.baseURL = ENV_BASE || BASE_FALLBACK
  }
  return getApiBase()
}

// Ping de salud rápido (útil para diagnosticar DNS/túnel)
export async function pingHealth(timeoutMs = 4000) {
  try {
    const source = axios.CancelToken.source()
    const t = setTimeout(() => source.cancel('timeout'), timeoutMs)
    // Ajusta el endpoint de salud si tu backend no tiene /health
    const { status } = await api.get('/health', { cancelToken: source.token })
    clearTimeout(t)
    return status === 200
  } catch {
    return false
  }
}

// 🔧 Helpers de debugging en ventana
if (typeof window !== 'undefined') {
  window.__api = {
    getApiBase,
    setApiBase,
    clearApiBase,
    ENV_BASE,
    TOKEN_KEY,
    pingHealth,
    axios: api,
  }
}

// ===============================
// (Opcional) Auto-recovery para túneles trycloudflare caídos
// ===============================
;(async () => {
  try {
    const base = api?.defaults?.baseURL || ''
    if (typeof base === 'string' && base.includes('trycloudflare.com')) {
      const ok = await pingHealth(2500)
      if (!ok) {
        clearApiBase() // ya se encarga de restaurar ENV_BASE o fallback
        console.warn(
          '[API_BASE] trycloudflare caído. Volviendo a',
          ENV_BASE || BASE_FALLBACK
        )
      }
    }
  } catch {}
})()

// ===============================
// AUTH / PERFIL (alineado al backend)
// ===============================
export async function login(email, password) {
  const data = await apiPost('/auth/login', { email, password })
  // Guardar token y dejar Authorization preparado
  try {
    if (data?.access_token) {
      localStorage.setItem(TOKEN_KEY, data.access_token)
      if (api?.defaults?.headers) {
        api.defaults.headers.Authorization = `Bearer ${data.access_token}`
      }
    }
  } catch {}
  return data
}

export function logout() {
  try {
    localStorage.removeItem(TOKEN_KEY)
    // borramos también el legacy 'token' por si quedó de código viejo
    localStorage.removeItem('token')
  } catch {}
  if (api?.defaults?.headers) {
    delete api.defaults.headers.Authorization
  }
}

export async function getMe() {
  return apiGet('/auth/me')
}

export async function updateMyProfileJSON(payload) {
  return apiPatch('/auth/me', payload)
}

export async function changeMyPasswordJSON(payload) {
  await apiPost('/auth/change-password', payload)
  return true
}

export async function requestSetPassword(email) {
  return apiPost('/auth/request-set-password', { email })
}

export async function validateSetPassword(token) {
  return apiGet('/auth/validate-set-password', { params: { token } })
}

export async function setPassword({ token, new_password }) {
  return apiPost('/auth/set-password', { token, new_password })
}

// ===============================
// Recursos de dominio
// ===============================
export async function listarMedicos() {
  return apiGet('/medicos')
}

export async function crearMedico(payload) {
  return apiPost('/medicos', payload)
}

export async function listarEstudios() {
  return apiGet('/estudios')
}

export async function crearCita(payload) {
  return apiPost('/citas', payload)
}

// Export default por compatibilidad con imports antiguos
export default api
