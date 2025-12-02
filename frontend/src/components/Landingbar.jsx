// src/components/ui/LandingNavbar.jsx
import { useState, useMemo } from 'react'
import { NavLink, Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext' // cambia a ../../auth/AuthContext si corresponde
import AvatarCircle from '../AvatarCircle'
import Logo from '../../img/Logo.png' // ⬅️ logo

function cx(...classes) { return classes.filter(Boolean).join(' ') }

function MenuItem({ to, children, onClick }) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={({ isActive }) =>
        cx(
          "px-3 py-2 rounded-md text-sm transition",
          isActive
            ? "text-sky-700 bg-sky-50"
            : "text-slate-700 hover:text-sky-700 hover:bg-sky-50"
        )
      }
    >
      {children}
    </NavLink>
  )
}

export default function LandingNavbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [openMobile, setOpenMobile] = useState(false)
  const [openServicios, setOpenServicios] = useState(false)
  const [openGestion, setOpenGestion] = useState(false)

  const fullName = useMemo(
    () => user?.full_name || user?.nombre || user?.name || user?.email || 'Usuario',
    [user]
  )

  const closeAll = () => {
    setOpenMobile(false)
    setOpenServicios(false)
    setOpenGestion(false)
  }

  const goEditProfile = () => navigate('/perfil/editar')

  return (
    <header className="sticky top-0 z-40 bg-white/85 backdrop-blur border-b">
      <div className="max-w-7xl mx-auto px-4">
        <div className="h-16 flex items-center justify-between">
          {/* Izquierda: Logo */}
          <div className="flex items-center gap-3">
            <Link to="/" onClick={closeAll} className="flex items-center gap-2">
              {/* Imagen de logo */}
              <img
                src={Logo}
                alt="DiagnosticaDoc"
                className="h-9 w-auto rounded-md select-none"
                draggable="false"
              />
              <div className="leading-tight">
                <div className="text-slate-900 font-bold tracking-wide">DiagnosticaDoc</div>
                <div className="text-[11px] text-slate-500 uppercase">Plataforma clínica</div>
              </div>
            </Link>
          </div>

          {/* Centro: Menú (desktop) */}
          <nav className="hidden md:flex items-center gap-1">
            <MenuItem to="/">Inicio</MenuItem>

            {/* Dropdown Servicios */}
            <div
              className="relative"
              onMouseEnter={() => setOpenServicios(true)}
              onMouseLeave={() => setOpenServicios(false)}
            >
              <button
                className={cx(
                  "px-3 py-2 rounded-md text-sm flex items-center gap-1",
                  openServicios ? "text-sky-700 bg-sky-50" : "text-slate-700 hover:text-sky-700 hover:bg-sky-50"
                )}
                onClick={() => setOpenServicios(v => !v)}
              >
                Servicios <span className="text-xs">▾</span>
              </button>
              {openServicios && (
                <div className="absolute left-0 mt-2 w-56 rounded-xl border bg-white shadow-lg p-2">
                  <MenuItem to="/analisis">Análisis RX</MenuItem>
                  <MenuItem to="/estudios">Estudios</MenuItem>
                  <MenuItem to="/informes">Informes</MenuItem>
                </div>
              )}
            </div>

            {/* Dropdown Gestión */}
            <div
              className="relative"
              onMouseEnter={() => setOpenGestion(true)}
              onMouseLeave={() => setOpenGestion(false)}
            >
              <button
                className={cx(
                  "px-3 py-2 rounded-md text-sm flex items-center gap-1",
                  openGestion ? "text-sky-700 bg-sky-50" : "text-slate-700 hover:text-sky-700 hover:bg-sky-50"
                )}
                onClick={() => setOpenGestion(v => !v)}
              >
                Gestión <span className="text-xs">▾</span>
              </button>
              {openGestion && (
                <div className="absolute left-0 mt-2 w-56 rounded-xl border bg-white shadow-lg p-2">
                  <MenuItem to="/pacientes">Pacientes</MenuItem>
                  <MenuItem to="/medicos">Médicos</MenuItem>
                </div>
              )}
            </div>

            <MenuItem to="/ayuda">Información al paciente</MenuItem>
            <MenuItem to="/profesionales">Mundo Profesional</MenuItem>
          </nav>

          {/* Derecha: Usuario (desktop) */}
          <div className="hidden md:flex items-center gap-3">
            {user ? (
              <div className="flex items-center gap-3">
                <button
                  onClick={goEditProfile}
                  className="flex items-center gap-3 px-2 py-1.5 rounded-lg hover:bg-slate-50 transition group"
                  title="Editar perfil"
                >
                  <AvatarCircle
                    src={user?.avatar_url}
                    name={fullName}
                    size={36}
                  />
                  <div className="text-sm leading-tight text-left">
                    <div className="font-medium text-slate-900 group-hover:underline">
                      {fullName}
                    </div>
                    {user?.role && (
                      <div className="text-slate-500">{String(user.role).toUpperCase()}</div>
                    )}
                  </div>
                </button>

                <button
                  onClick={logout}
                  className="px-3 py-1.5 rounded-lg border text-sm hover:bg-slate-50"
                >
                  Salir
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="px-3 py-1.5 rounded-lg border text-sm hover:bg-slate-50"
                >
                  Ingresar
                </Link>
                <Link
                  to="/register"
                  className="px-3 py-1.5 rounded-lg bg-sky-600 text-white text-sm hover:bg-sky-700"
                >
                  Crear cuenta
                </Link>
              </div>
            )}
          </div>

          {/* Móvil: botón hamburguesa */}
          <button
            className="md:hidden p-2 rounded-lg border text-slate-700"
            onClick={() => setOpenMobile(v => !v)}
            aria-label="Abrir menú"
          >
            ☰
          </button>
        </div>
      </div>

      {/* Móvil: panel */}
      {openMobile && (
        <div className="md:hidden border-t bg-white">
          <div className="max-w-7xl mx-auto px-4 py-2 flex flex-col gap-1">
            <MenuItem to="/" onClick={closeAll}>Inicio</MenuItem>

            <button
              className="px-3 py-2 rounded-md text-sm text-slate-700 text-left hover:bg-sky-50"
              onClick={() => setOpenServicios(v => !v)}
            >
              Servicios ▾
            </button>
            {openServicios && (
              <div className="pl-2 flex flex-col">
                <MenuItem to="/analisis" onClick={closeAll}>Análisis RX</MenuItem>
                <MenuItem to="/estudios" onClick={closeAll}>Estudios</MenuItem>
                <MenuItem to="/informes" onClick={closeAll}>Informes</MenuItem>
              </div>
            )}

            <button
              className="px-3 py-2 rounded-md text-sm text-slate-700 text-left hover:bg-sky-50"
              onClick={() => setOpenGestion(v => !v)}
            >
              Gestión ▾
            </button>
            {openGestion && (
              <div className="pl-2 flex flex-col">
                <MenuItem to="/pacientes" onClick={closeAll}>Pacientes</MenuItem>
                <MenuItem to="/medicos" onClick={closeAll}>Médicos</MenuItem>
              </div>
            )}

            <MenuItem to="/ayuda" onClick={closeAll}>Información al paciente</MenuItem>
            <MenuItem to="/profesionales" onClick={closeAll}>Mundo Profesional</MenuItem>

            <div className="pt-2 border-t mt-2">
              {user ? (
                <div className="flex items-center justify-between">
                  <button
                    onClick={() => { closeAll(); goEditProfile() }}
                    className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-50"
                    title="Editar perfil"
                  >
                    <AvatarCircle src={user?.avatar_url} name={fullName} size={36} />
                    <div className="text-sm">
                      <div className="font-medium underline">{fullName}</div>
                      {user?.role && <div className="text-slate-500">{String(user.role).toUpperCase()}</div>}
                    </div>
                  </button>
                  <button
                    onClick={() => { logout(); closeAll() }}
                    className="px-3 py-1.5 rounded-lg border text-sm hover:bg-slate-50"
                  >
                    Salir
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Link to="/login" onClick={closeAll} className="px-3 py-1.5 rounded-lg border text-sm hover:bg-slate-50">
                    Ingresar
                  </Link>
                  <Link to="/register" onClick={closeAll} className="px-3 py-1.5 rounded-lg bg-sky-600 text-white text-sm hover:bg-sky-700">
                    Crear cuenta
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
