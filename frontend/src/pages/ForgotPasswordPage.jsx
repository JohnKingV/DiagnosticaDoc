// frontend/src/pages/ForgotPasswordPage.jsx
import { useState } from "react"
import { requestSetPassword } from "../api/client"

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("")
  const [msg, setMsg] = useState("")
  const [busy, setBusy] = useState(false)

  async function onSubmit(e) {
    e.preventDefault()
    setMsg("")

    const trimmed = email.trim()
    if (!trimmed) return setMsg("Ingresa tu correo electrónico.")

    const regex = /^\S+@\S+\.\S+$/
    if (!regex.test(trimmed)) return setMsg("Formato de correo inválido.")

    try {
      setBusy(true)
      // 🔥 Usa tu helper real de client.js
      await requestSetPassword(trimmed)

      setMsg(
        "Si el correo está registrado, te enviaremos un enlace para restablecer tu contraseña."
      )
    } catch {
      setMsg(
        "Si el correo está registrado, te enviaremos un enlace para restablecer tu contraseña."
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page flex items-center justify-center">
      <div className="max-w-md w-full rounded-2xl border bg-white p-6 shadow-sm">
        <h1 className="title-page mb-2">Recuperar contraseña</h1>
        <p className="text-sm text-slate-600 mb-4">
          Ingresa tu correo y te enviaremos un enlace.
        </p>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="block text-sm mb-1">Correo electrónico</label>
            <input
              type="email"
              className="input w-full"
              placeholder="tucorreo@ejemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <button
            type="submit"
            className="btn-primary w-full justify-center"
            disabled={busy}
          >
            {busy ? "Enviando…" : "Enviar enlace"}
          </button>

          {msg && (
            <p className="text-xs text-slate-600 mt-2 text-center">
              {msg}
            </p>
          )}
        </form>
      </div>
    </div>
  )
}
