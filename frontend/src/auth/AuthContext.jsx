// frontend/src/auth/AuthContext.jsx
import { createContext, useContext, useEffect, useState } from 'react'
import { api, parseApiError } from '../api/client'
import { login as apiLogin } from '../api/client' // helper de login (guarda ACCESS_TOKEN)

const AuthCtx = createContext(null)
export const useAuth = () => useContext(AuthCtx)

const TOKEN_KEY = 'ACCESS_TOKEN'
const LS_USER  = 'me'

// Normaliza usuario del backend
function shapeUser(raw) {
  if (!raw) return null
  const fullName =
    raw.full_name ||
    raw.nombre ||
    [raw.nombres, raw.apellidos].filter(Boolean).join(' ').trim() ||
    raw.name || ''
  return {
    id: raw.id ?? raw.user_id ?? raw.ID,
    email: raw.email ?? '',
    role: (raw.role || raw.rol || 'paciente').toString().toLowerCase(),
    avatar_url:
      raw.avatar_url ||
      raw.avatarUrl  ||
      raw.avatar     ||
      raw.profile_image ||
      raw.foto       ||
      raw.image      ||
      null,
    full_name: fullName || raw.email || 'Usuario',
  }
}

// setea usuario en estado + localStorage
function setAndCacheUser(setter, raw) {
  const shaped = shapeUser(raw)
  try {
    const cached = JSON.parse(localStorage.getItem(LS_USER) || 'null')
    if (shaped && !shaped.avatar_url && cached?.avatar_url) {
      shaped.avatar_url = cached.avatar_url
    }
  } catch {}
  setter(shaped)
  if (shaped) {
    localStorage.setItem(LS_USER, JSON.stringify(shaped))
    window.dispatchEvent(new CustomEvent('auth:user-updated', { detail: { when: Date.now() } }))
  } else {
    localStorage.removeItem(LS_USER)
  }
  return shaped
}

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(LS_USER) || 'null')
    } catch {
      return null
    }
  })
  const [loading, setLoading] = useState(true)

  // Interceptor 401
  useEffect(() => {
    const id = api.interceptors.response.use(
      (res) => res,
      (err) => {
        if (err?.response?.status === 401) {
          try { localStorage.removeItem(TOKEN_KEY) } catch {}
          try { localStorage.removeItem(LS_USER) } catch {}
          delete api.defaults.headers.common.Authorization
          setUser(null)
        }
        return Promise.reject(err)
      }
    )
    return () => api.interceptors.response.eject(id)
  }, [])

  // Carga inicial de sesión
  useEffect(() => {
    const t = localStorage.getItem(TOKEN_KEY)
    if (t) {
      api.defaults.headers.common.Authorization = `Bearer ${t}`
      api.get('/auth/me')
        .then(({ data }) => setAndCacheUser(setUser, data))
        .catch(() => {
          try { localStorage.removeItem(TOKEN_KEY) } catch {}
          setAndCacheUser(setUser, null)
        })
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [])

  // === login ===
  async function login(email, password) {
    let em = (email || '').trim()
    let pw = password || ''

    if (!em || !pw) {
      throw new Error('Debes ingresar correo y contraseña.')
    }

    try {
      const data = await apiLogin(em, pw)
      if (data?.user) {
        return setAndCacheUser(setUser, data.user)
      } else {
        const r = await api.get('/auth/me')
        return setAndCacheUser(setUser, r.data)
      }
    } catch (err) {
      throw new Error(parseApiError(err))
    }
  }

  // === register ===
  async function register(payload) {
    const fullName = (payload.full_name || '').trim()
    const email = (payload.email || '').trim()
    const password = payload.password || ''
    const role = (payload.role || 'paciente').toString().toLowerCase()

    if (!fullName) throw new Error('El nombre completo es obligatorio.')
    if (!email) throw new Error('El correo es obligatorio.')
    const emailRegex = /^\S+@\S+\.\S+$/
    if (!emailRegex.test(email)) throw new Error('El correo no es válido.')
    if (password.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.')
    if (!['admin', 'medico', 'paciente'].includes(role)) {
      throw new Error('Rol no permitido.')
    }

    const body = { full_name: fullName, email, password, role }

    try {
      await api.post('/auth/register', body)
      await login(email, password)
      return true
    } catch (err) {
      throw new Error(parseApiError(err))
    }
  }

  // === logout ===
  function logout() {
    try { localStorage.removeItem(TOKEN_KEY) } catch {}
    try { localStorage.removeItem(LS_USER) } catch {}
    delete api.defaults.headers.common.Authorization
    setUser(null)
  }

  // actualizar user general
  function updateUser(patch) {
    setUser((u) => {
      const merged = { ...(u || {}), ...(patch || {}) }
      localStorage.setItem(LS_USER, JSON.stringify(merged))
      window.dispatchEvent(new CustomEvent('auth:user-updated', { detail: { when: Date.now() } }))
      return merged
    })
  }

  // actualizar solo avatar
  function updateUserAvatar(urlOrNull) {
    updateUser({ avatar_url: urlOrNull || null })
  }

  // refrescar desde /auth/me
  async function refreshUser() {
    const { data } = await api.get('/auth/me')
    setAndCacheUser(setUser, data)
  }

  return (
    <AuthCtx.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        updateUser,
        updateUserAvatar,
        refreshUser,
      }}
    >
      {children}
    </AuthCtx.Provider>
  )
}
