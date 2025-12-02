// frontend/src/pages/Login.jsx
import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { parseApiError } from '../api/client'
import CustomLogin from '../components/CustomLogin'

// Imágenes
import bgWave from '../img/fondo.jpeg'
import docGirl from '../img/izquierda.png'
import docBoy  from '../img/derecha.png'

export default function Login() {
  const { user, login } = useAuth()
  const nav = useNavigate()
  const loc = useLocation()

  const from = useMemo(() => {
    const raw = loc.state?.from || '/analisis'
    if (typeof raw === 'string') return raw
    if (raw && typeof raw === 'object' && 'pathname' in raw) return raw.pathname || '/analisis'
    return '/analisis'
  }, [loc.state])

  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => { if (user) nav(from, { replace: true }) }, [user, from, nav])

  async function handleSubmit({ email, password }) {
    setErr(''); setLoading(true)
    try { await login(email, password) }
    catch (e) { setErr(parseApiError(e) || 'Error inesperado al iniciar sesión') }
    finally { setLoading(false) }
  }

  return (
    // Full-bleed (evita recortes del layout)
    <section className="relative w-screen max-w-none left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] min-h-[calc(100vh-56px)] overflow-visible">
      {/* Fondo */}
      <div className="fixed inset-0 z-0">
        <div className="absolute inset-0 bg-gradient-to-br from-sky-200 via-sky-100 to-indigo-200" />
        {!!bgWave && (
          <img
            src={bgWave}
            alt=""
            aria-hidden
            className="absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none select-none"
          />
        )}
      </div>

      {/* Personajes */}
      <div className="fixed inset-0 z-10 pointer-events-none select-none">
        <img
          src={docGirl}
          alt="Doctora con radiografía"
          className="hidden lg:block absolute top-1/2 -translate-y-1/2 left-[6vw] xl:left-[10vw] w-[280px] xl:w-[360px] drop-shadow-2xl"
        />
        <img
          src={docBoy}
          alt="Doctor saltando"
          className="hidden lg:block absolute top-1/2 -translate-y-1/2 right-[6vw] xl:right-[10vw] w-[280px] xl:w-[360px] drop-shadow-2xl"
        />
      </div>

      {/* SOLO el card del login, sin wrapper blanco grande */}
      <div className="relative z-20 w-full max-w-[540px] px-4 mx-auto py-10">
        <CustomLogin
          variant="card"
          brand={{ logoSrc: '', title: 'DiagnosticaDoc', subtitle: 'Accede para continuar' }}
          appearance={{
            bgImage: undefined,
            gradient: 'bg-transparent',
            accentClass: 'bg-sky-600 hover:bg-sky-700 border-sky-600',
            panelClass: 'rounded-2xl bg-white shadow-2xl ring-1 ring-black/5 p-6 sm:p-8',
            inputClass: '',
            logoRounded: true,
          }}
          fields={{
            emailLabel: 'Correo',
            passwordLabel: 'Contraseña',
            rememberLabel: 'Recordarme',
            submitText: loading ? 'Entrando…' : 'Entrar',
            emailPlaceholder: 'tu@email.com',
            passwordPlaceholder: '••••••••',
          }}
          links={{ forgotHref: '/forgot', registerHref: '/register' }}
          error={err}
          loading={loading}
          onSubmit={handleSubmit}
        />
      </div>
    </section>
  )
}
