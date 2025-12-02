// src/pages/Register.jsx
import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { parseApiError } from '../api/client'

import bgWave from '../img/fondo.jpeg'
import docGirl from '../img/izquierda.png'
import docBoy from '../img/derecha.png'

export default function Register() {
  const { register } = useAuth()
  const nav = useNavigate()

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    role: 'paciente',
    documento: '',
    telefono: '',
    fecha_nacimiento: '',
  })

  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(false)

  const splitName = (full) => {
    const parts = full.trim().split(' ')
    if (parts.length === 1) {
      return { nombres: parts[0], apellidos: '' }
    }
    return {
      nombres: parts.slice(0, -1).join(' '),
      apellidos: parts.slice(-1).join(' ')
    }
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    setErr('')

    const email = form.email.trim()
    const full_name = form.full_name.trim()
    const password = (form.password || '').slice(0, 72)

    if (!email || !/^\S+@\S+\.\S+$/.test(email))
      return setErr('Ingresa un email válido.')
    if (password.length < 6)
      return setErr('La contraseña debe tener al menos 6 caracteres.')
    if (!full_name)
      return setErr('Ingresa tu nombre completo.')

    const { nombres, apellidos } = splitName(full_name)

    const payload = {
      role: "paciente",
      email,
      full_name,
      password,
      nombres,
      apellidos,
      documento: form.documento || null,
      telefono: form.telefono || null,
      fecha_nacimiento: form.fecha_nacimiento || null,
    }

    setLoading(true)
    try {
      await register(payload)
      nav('/analisis')
    } catch (e) {
      setErr(parseApiError(e) || 'No se pudo crear la cuenta')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="relative w-screen max-w-none left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] min-h-[calc(100vh-56px)] overflow-visible">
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

      <div className="fixed inset-0 z-10 pointer-events-none select-none">
        <img
          src={docGirl}
          alt=""
          className="hidden lg:block absolute top-1/2 -translate-y-1/2 left-[6vw] xl:left-[10vw] w-[280px] xl:w-[360px] drop-shadow-2xl"
        />
        <img
          src={docBoy}
          alt=""
          className="hidden lg:block absolute top-1/2 -translate-y-1/2 right-[6vw] xl:right-[10vw] w-[280px] xl:w-[360px] drop-shadow-2xl"
        />
      </div>

      <div className="relative z-20 w-full max-w-[540px] px-4 mx-auto py-10">
        <div className="rounded-2xl bg-white shadow-2xl ring-1 ring-black/5 p-6 sm:p-8">
          <h1 className="text-2xl font-bold mb-1 text-slate-900">Crear cuenta</h1>
          <p className="text-slate-600 mb-4">Regístrate para continuar</p>

          {err && (
            <div className="p-2 bg-red-50 text-red-700 rounded mb-3">
              {err}
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-3">
            <label className="block">
              <span className="block text-sm font-medium text-slate-700">
                Nombre completo
              </span>
              <input
                className="mt-1 w-full border p-2 rounded focus:outline-none focus:ring-2 focus:ring-sky-300"
                placeholder="Nombre completo"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                autoComplete="name"
                required
              />
            </label>

            <label className="block">
              <span className="block text-sm font-medium text-slate-700">
                Email
              </span>
              <input
                className="mt-1 w-full border p-2 rounded focus:outline-none focus:ring-2 focus:ring-sky-300"
                placeholder="Email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                autoComplete="email"
                required
              />
            </label>

            <label className="block">
              <span className="block text-sm font-medium text-slate-700">
                Contraseña (6–72)
              </span>
              <input
                className="mt-1 w-full border p-2 rounded focus:outline-none focus:ring-2 focus:ring-sky-300"
                placeholder="Contraseña"
                type="password"
                value={form.password}
                onChange={(e) =>
                  setForm({
                    ...form,
                    password: e.target.value.slice(0, 72)
                  })
                }
                autoComplete="new-password"
                minLength={6}
                maxLength={72}
                required
              />
            </label>

            {/* CAMPOS EXTRA SI QUIERES MOSTRARLOS ALGÚN DÍA */}
            {/* por ahora no se muestran, pero se envían */}
            {/* 
            <input placeholder="RUT" onChange={(e)=>setForm({...form,documento:e.target.value})}/>
            */}

            <button
              className="w-full p-2 rounded bg-sky-600 text-white hover:bg-sky-700 transition disabled:opacity-60"
              disabled={loading}
              type="submit"
            >
              {loading ? 'Creando cuenta…' : 'Registrarme'}
            </button>
          </form>

          <p className="mt-3 text-sm text-slate-700">
            ¿Ya tienes cuenta?{' '}
            <Link className="text-sky-700 hover:underline" to="/login">
              Entrar
            </Link>
          </p>
        </div>
      </div>
    </section>
  )
}
