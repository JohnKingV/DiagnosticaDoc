// frontend/src/pages/SetPasswordPage.jsx
import { useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import {
  validateSetPassword,
  setPassword,
  parseApiError,
} from "../api/client"

export default function SetPasswordPage() {
  const [params] = useSearchParams()
  const token = params.get("token")

  const [email, setEmail] = useState("")
  const [valid, setValid] = useState(false)
  const [pwd1, setPwd1] = useState("")
  const [pwd2, setPwd2] = useState("")
  const [msg, setMsg] = useState("")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Validar token al cargar
  useEffect(() => {
    async function run() {
      try {
        if (!token) {
          setMsg("Falta el token en el enlace.")
          setValid(false)
          return
        }

        const { email, valid } = await validateSetPassword(token)
        setEmail(email)
        setValid(valid)
        if (!valid) {
          setMsg("El enlace es inválido o expiró.")
        }
      } catch (err) {
        setMsg(parseApiError(err))
        setValid(false)
      } finally {
        setLoading(false)
      }
    }

    run()
  }, [token])

  async function onSubmit(e) {
    e.preventDefault()
    setMsg("")

    if (pwd1 !== pwd2) {
      setMsg("Las contraseñas no coinciden.")
      return
    }
    if (pwd1.length < 8) {
      setMsg("La contraseña debe tener al menos 8 caracteres.")
      return
    }

    try {
      setSaving(true)
      await setPassword({ token, new_password: pwd1 })
      setMsg(" Contraseña guardada. Ya puedes iniciar sesión.")
      setPwd1("")
      setPwd2("")
    } catch (err) {
      setMsg(parseApiError(err))
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="page flex items-center justify-center">
        <div className="text-sm text-slate-500">Validando enlace…</div>
      </div>
    )
  }

  if (!valid) {
    return (
      <div className="page flex items-center justify-center">
        <div className="max-w-md w-full rounded-2xl border bg-white p-6 shadow-sm">
          <h1 className="text-lg font-semibold mb-2">Enlace no válido</h1>
          <p className="text-sm text-red-600 mb-2">
            {msg || "El enlace es inválido o ha expirado."}
          </p>
          <p className="text-xs text-slate-500">
            Solicita un nuevo enlace de restablecimiento desde la opción
            <b> “¿Olvidaste tu contraseña?”</b> en la pantalla de inicio de sesión.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="page flex items-center justify-center">
      <div className="max-w-md w-full rounded-2xl border bg-white p-6 shadow-sm">
        <h1 className="title-page mb-1 text-lg">Establecer contraseña</h1>
        <p className="text-sm text-slate-600 mb-4">
          Cuenta: <b>{email}</b>
        </p>

        <form onSubmit={onSubmit} className="space-y-3">
          <div>
            <label className="block text-sm mb-1">Nueva contraseña</label>
            <input
              type="password"
              className="input w-full"
              value={pwd1}
              onChange={(e) => setPwd1(e.target.value)}
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Mínimo 8 caracteres.
            </p>
          </div>

          <div>
            <label className="block text-sm mb-1">Repetir contraseña</label>
            <input
              type="password"
              className="input w-full"
              value={pwd2}
              onChange={(e) => setPwd2(e.target.value)}
            />
          </div>

          <button
            type="submit"
            className="btn-primary w-full justify-center"
            disabled={saving}
          >
            {saving ? "Guardando..." : "Guardar contraseña"}
          </button>

          {msg && (
            <p
              className={`text-sm mt-2 ${
                msg.startsWith("✅") ? "text-emerald-600" : "text-slate-600"
              }`}
            >
              {msg}
            </p>
          )}
        </form>
      </div>
    </div>
  )
}
