// frontend/src/pages/Profile.jsx
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import AvatarCircle from '../components/AvatarCircle'

export default function Profile() {
  const auth = useAuth() || {}
  const { user, loading } = auth

  const role = useMemo(
    () => (user?.role || user?.rol || '').toLowerCase(),
    [user]
  )

  if (loading) {
    return (
      <div className="min-h-[60vh] grid place-items-center text-slate-500">
        Cargando…
      </div>
    )
  }

  if (!user) {
    return (
      <div className="min-h-[60vh] grid place-items-center">
        <div className="text-slate-600">
          Debes iniciar sesión para ver tu perfil.
        </div>
      </div>
    )
  }

  const fullName =
    user.full_name || user.nombre || user.name || user.email || 'Usuario'
  const email = user.email || ''
  const avatarUrl = user.avatar_url || ''

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold mb-1">Mi perfil</h1>
          <p className="text-sm text-slate-500">
            Vista general de tu cuenta en DiagnosticaDoc.
          </p>
        </div>

        {/* Botón para ir a editar perfil */}
        <Link
          to="/perfil/editar"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border bg-sky-600 text-white text-sm font-medium hover:bg-sky-700 border-sky-600 transition"
        >
          Editar perfil
        </Link>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {/* Panel avatar + nombre */}
        <aside className="md:col-span-1 bg-white border rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex flex-col items-center text-center gap-3">
            <AvatarCircle name={fullName || email} src={avatarUrl} size={96} />
            <div>
              <div className="font-semibold text-lg">{fullName}</div>
              <div className="text-slate-600 text-sm break-all">{email}</div>
            </div>
            <span className="inline-flex items-center px-3 py-1 rounded-full border bg-slate-50 text-slate-700 text-xs">
              Rol:{' '}
              <strong className="ml-1 capitalize">
                {role || '—'}
              </strong>
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Tu avatar se muestra en distintas vistas del sistema (encabezado,
            informes, agenda, etc.).
          </p>
        </aside>

        {/* Panel de detalles */}
        <section className="md:col-span-2 bg-white border rounded-2xl p-5 shadow-sm space-y-5">
          <div>
            <h2 className="font-medium mb-2">Datos básicos</h2>
            <div className="grid sm:grid-cols-2 gap-4 text-sm">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium text-slate-500 tracking-wide uppercase">
                  Nombre completo
                </span>
                <span className="text-sm font-semibold text-slate-900">
                  {fullName || '—'}
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium text-slate-500 tracking-wide uppercase">
                  Correo electrónico
                </span>
                <span className="text-sm font-semibold text-slate-900 break-all">
                  {email || '—'}
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium text-slate-500 tracking-wide uppercase">
                  Rol
                </span>
                <span className="text-sm font-semibold text-slate-900 capitalize">
                  {role || '—'}
                </span>
              </div>
            </div>
          </div>

          <div className="border-t pt-4">
            <h2 className="font-medium mb-2">Seguridad y configuración</h2>
            <p className="text-sm text-slate-600 mb-3">
              Desde la pantalla de edición de perfil puedes cambiar tu avatar y
              actualizar tu contraseña.
            </p>
            <Link
              to="/perfil/editar"
              className="inline-flex items-center gap-2 text-sm text-sky-700 hover:underline"
            >
              Ir a editar perfil y contraseña
            </Link>
          </div>
        </section>
      </div>
    </div>
  )
}
