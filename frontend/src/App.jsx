// src/App.jsx
import { useEffect, useMemo, useState, useCallback } from 'react'
import { NavLink, Outlet, Link } from 'react-router-dom'
import { useAuth } from './auth/AuthContext'
import AvatarCircle from './components/AvatarCircle'
import RouteTransition from './components/RouteTransition'

// Helpers para el avatar (robustos)
function toAbsolute(url) {
  if (!url || typeof url !== 'string') return null
  if (/^https?:\/\//i.test(url)) return url
  if (url.startsWith('/')) return url
  const base =
    typeof import.meta !== 'undefined' &&
    import.meta.env &&
    typeof import.meta.env.VITE_API_URL === 'string'
      ? import.meta.env.VITE_API_URL
      : ''
  const api = base.replace(/\/$/, '')
  return api ? `${api}/${url.replace(/^\/+/, '')}` : `/${url.replace(/^\/+/, '')}`
}

function bustCache(url) {
  if (!url || typeof url !== 'string') return null
  const sep = url.includes('?') ? '&' : '?'
  return `${url}${sep}v=${Date.now()}`
}

function Navbar() {
  const { user, logout } = useAuth()
  const [avatarSrc, setAvatarSrc] = useState(null)

  const link = useCallback(
    ({ isActive }) =>
      `px-3 py-1.5 rounded-xl border transition shadow-sm ${
        isActive
          ? 'bg-sky-600 text-white border-sky-600'
          : 'bg-white hover:bg-sky-50 border-sky-200'
      }`,
    []
  )

  const roleLower = user?.role ? String(user.role).toLowerCase() : ''
  const isAdmin = roleLower === 'admin'
  const isMedico = roleLower === 'medico'
  const isPaciente = roleLower === 'paciente'
  const hidePublicTabs = isAdmin || isMedico

  const fullName = useMemo(
    () => user?.full_name || user?.email || 'Usuario',
    [user?.full_name, user?.email]
  )

  const roleUpper = useMemo(
    () => (user?.role ? String(user.role).toUpperCase() : 'PACIENTE'),
    [user?.role]
  )

  useEffect(() => {
    try {
      const abs = toAbsolute(user?.avatar_url)
      setAvatarSrc(abs ? bustCache(abs) : null)
    } catch {
      setAvatarSrc(null)
    }
  }, [user?.avatar_url])

  useEffect(() => {
    const h = () => {
      try {
        const abs = toAbsolute(user?.avatar_url)
        setAvatarSrc(abs ? bustCache(abs) : null)
      } catch {
        setAvatarSrc(null)
      }
    }
    window.addEventListener('auth:user-updated', h)
    return () => window.removeEventListener('auth:user-updated', h)
  }, [user?.avatar_url])

  return (
    <header className="px-6 py-4 border-b bg-white/80 backdrop-blur shadow-sm sticky top-0 z-30">
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">

        {/* LOGO */}
        <h1 className="text-xl font-bold">
          <Link to="/" className="flex items-center gap-1 hover:opacity-90 transition">
            <span className="text-sky-600">Diagnóstica</span>
            <span className="text-sky-900">Doc</span>
          </Link>
        </h1>

        {/* NAV ITEMS */}
        <nav className="flex items-center gap-2 flex-wrap">

          {/* NO LOGUEADO */}
          {!user && (
            <>
              <NavLink to="/" className={link} end>Inicio</NavLink>
              <NavLink to="/sobre" className={link}>Quiénes somos</NavLink>
            </>
          )}

          {/* PACIENTE */}
          {user && isPaciente && (
            <>
              <NavLink to="/" className={link} end>Inicio</NavLink>
              <NavLink to="/informes" className={link}>Informes</NavLink>
            </>
          )}

          {/* MÉDICO / ADMIN */}
          {user && !isPaciente && (
            <>
              {!hidePublicTabs && (
                <>
                  <NavLink to="/" className={link} end>Inicio</NavLink>
                  <NavLink to="/sobre" className={link}>Quiénes somos</NavLink>
                </>
              )}

              <NavLink to="/analisis" className={link}>Análisis RX</NavLink>
              <NavLink to="/pacientes" className={link}>Pacientes</NavLink>

              {isAdmin && (
                <NavLink to="/medicos" className={link}>Médicos</NavLink>
              )}

              <NavLink to="/estudios" className={link}>Estudios</NavLink>
              <NavLink to="/imagenes" className={link}>Imágenes</NavLink>
              <NavLink to="/informes" className={link}>Informes</NavLink>

              {/* ⭐ NUEVO: DIRECTORIO MÉDICOS (SOLO MÉDICO) ⭐ */}
              {isMedico && (
                <NavLink to="/directorio-medicos" className={link}>
                  Directorio Médicos
                </NavLink>
              )}

              {/* ⭐ MIS CITAS (MÉDICO + ADMIN) ⭐ */}
              {(isMedico || isAdmin) && (
                <NavLink to="/mis-citas" className={link}>
                  Mis Citas
                </NavLink>
              )}
            </>
          )}
        </nav>

        {/* PERFIL + SALIR */}
        <div className="flex items-center gap-3">
          {!user ? (
            <>
              <NavLink to="/login" className={link}>Entrar</NavLink>
              <NavLink to="/register" className={link}>Crear cuenta</NavLink>
            </>
          ) : (
            <>
              <Link
                to="/perfil"
                className="flex items-center gap-3 px-2 py-1.5 rounded-lg hover:bg-slate-50 transition group"
              >
                <AvatarCircle name={fullName} src={avatarSrc || ''} size={36} />
                <div className="hidden sm:block leading-tight">
                  <div className="text-slate-900 font-semibold text-sm truncate max-w-[28ch]">
                    {fullName}
                  </div>
                  <div className="text-sky-700 text-xs tracking-wide">
                    {roleUpper}
                  </div>
                </div>
              </Link>

              <button
                onClick={logout}
                className="px-3 py-1.5 rounded-xl border bg-white hover:bg-rose-50 border-slate-200 text-rose-600"
              >
                Salir
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  )
}

export default function App() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50 to-white text-sky-900">
      <Navbar />
      <main className="container-desktop p-6">
        <RouteTransition>
          <Outlet />
        </RouteTransition>
      </main>
    </div>
  )
}
