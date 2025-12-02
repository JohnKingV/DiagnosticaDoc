// frontend/src/components/CustomLogin.jsx
import { useMemo, useState } from "react"

/**
 * Login personalizable (solo UI). No conoce tu API.
 * Llama a onSubmit({ email, password, remember }) que tú le pases.
 *
 * Props:
 * - variant: "card" | "split"
 * - brand: { logoSrc?, title?, subtitle? }
 * - appearance: {
 *     bgImage?, gradient?, accentClass?, cardClass?, panelClass?, inputClass?, logoRounded?
 *   }
 * - fields: { emailLabel?, passwordLabel?, rememberLabel?, submitText?, emailPlaceholder?, passwordPlaceholder? }
 * - links: { forgotHref?, registerHref? }
 * - social?: Array<{ label: string, onClick: ()=>void }>
 * - error?: string
 * - loading?: boolean
 * - onSubmit: async ({ email, password, remember }) => void
 */
export default function CustomLogin({
  variant = "card",
  brand = {},
  appearance = {},
  fields = {},
  links = {},
  social = [],
  error = "",
  loading = false,
  onSubmit,
}) {
  const {
    logoSrc,
    title = "DiagnosticaDoc",
    subtitle = "Accede para continuar",
  } = brand

  const {
    bgImage,
    gradient = "bg-gradient-to-br from-sky-50 to-white",
    accentClass = "bg-sky-600 hover:bg-sky-700 border-sky-600",
    cardClass = "",
    panelClass = "",
    inputClass = "",
    logoRounded = true,
  } = appearance

  const {
    emailLabel = "Correo",
    passwordLabel = "Contraseña",
    rememberLabel = "Recordarme",
    submitText = "Entrar",
    emailPlaceholder = "tu@email.com",
    passwordPlaceholder = "••••••••",
  } = fields

  const { forgotHref = "", registerHref = "" } = links

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [remember, setRemember] = useState(true)
  const [showPwd, setShowPwd] = useState(false)
  const canSubmit = useMemo(
    () => /^\S+@\S+\.\S+$/.test(email) && password.length >= 4,
    [email, password]
  )

  async function handleSubmit(e) {
    e.preventDefault()
    if (!onSubmit) return
    if (!canSubmit) return
    await onSubmit({ email, password, remember })
  }

  const Form = (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Email */}
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">{emailLabel}</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={emailPlaceholder}
          className={`w-full rounded-xl border px-3 py-2 outline-none focus:ring-4 focus:ring-sky-100 focus:border-sky-300 ${inputClass}`}
          autoComplete="email"
          required
        />
      </div>

      {/* Password */}
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">{passwordLabel}</label>
        <div className="relative">
          <input
            type={showPwd ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={passwordPlaceholder}
            className={`w-full rounded-xl border px-3 py-2 pr-10 outline-none focus:ring-4 focus:ring-sky-100 focus:border-sky-300 ${inputClass}`}
            autoComplete="current-password"
            required
          />
          <button
            type="button"
            onClick={() => setShowPwd((s) => !s)}
            className="absolute inset-y-0 right-0 px-3 text-slate-500 hover:text-slate-700"
            aria-label={showPwd ? "Ocultar contraseña" : "Mostrar contraseña"}
          >
            {showPwd ? "" : ""} {/*Aqui podriamos poner un icono ojo cerrado/abierto*/}
          </button>
        </div>
      </div>

      {/* Remember + links */}
      <div className="flex items-center justify-between">
        <label className="inline-flex items-center gap-2 text-sm select-none">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="rounded border-slate-300"
          />
          <span>{rememberLabel}</span>
        </label>
        <div className="text-sm">
          {forgotHref && (
            <a href={forgotHref} className="text-sky-700 hover:underline">
              ¿Olvidaste tu contraseña?
            </a>
          )}
        </div>
      </div>

      {/* Error externo */}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm px-3 py-2">
          {error}
        </div>
      )}

      {/* Submit */}
      <button
        type="submit"
        disabled={!canSubmit || loading}
        className={`w-full ${accentClass} text-white px-4 py-2 rounded-xl border shadow-sm transition disabled:opacity-60 disabled:cursor-not-allowed`}
      >
        {loading ? "Entrando…" : submitText}
      </button>

      {/* Social opcional */}
      {Array.isArray(social) && social.length > 0 && (
        <div className="pt-1 space-y-2">
          <div className="relative">
            <div className="absolute inset-0 flex items-center" aria-hidden="true">
              <div className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-white px-2 text-slate-500">o continúa con</span>
            </div>
          </div>
          {social.map((s, i) => (
            <button
              key={i}
              type="button"
              onClick={s.onClick}
              className="w-full border rounded-xl px-4 py-2 hover:bg-slate-50 text-sm"
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      {/* Register */}
      {registerHref && (
        <p className="text-sm text-slate-600 text-center">
          ¿No tienes cuenta?{" "}
          <a href={registerHref} className="text-sky-700 hover:underline">
            Regístrate
          </a>
        </p>
      )}
    </form>
  )

  if (variant === "split") {
    return (
      <div className={`min-h-screen ${gradient} flex`}>
        {/* Panel visual */}
        <div
          className={`hidden md:flex md:w-1/2 lg:w-2/5 relative items-center justify-center p-10 text-white ${panelClass}`}
        >
          {bgImage && (
            <div className="absolute inset-0">
              <img src={bgImage} alt="background" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-black/40" />
            </div>
          )}
          <div className="relative z-10 max-w-md">
            {logoSrc && (
              <img
                src={logoSrc}
                alt="logo"
                className={`h-12 mb-6 ${logoRounded ? "rounded-2xl" : ""}`}
              />
            )}
            <h1 className="text-3xl font-semibold drop-shadow-sm">{title}</h1>
            <p className="opacity-90 mt-2">{subtitle}</p>
          </div>
        </div>

        {/* Panel formulario */}
        <div className="flex-1 flex items-center justify-center p-6">
          <div className={`w-full max-w-md bg-white/90 backdrop-blur border rounded-2xl shadow-lg p-6 ${cardClass}`}>
            <div className="md:hidden mb-4">
              {logoSrc && (
                <img
                  src={logoSrc}
                  alt="logo"
                  className={`h-10 ${logoRounded ? "rounded-2xl" : ""}`}
                />
              )}
              <h2 className="text-xl font-semibold mt-3">{title}</h2>
              <p className="text-slate-600 text-sm">{subtitle}</p>
            </div>
            {Form}
          </div>
        </div>
      </div>
    )
  }

  // Variante 'card'
  return (
    <div className={`min-h-screen ${gradient} grid place-items-center p-4`}>
      <div className={`w-full max-w-md bg-white/90 backdrop-blur border rounded-2xl shadow-lg p-6 ${cardClass}`}>
        {logoSrc && (
          <img
            src={logoSrc}
            alt="logo"
            className={`h-10 mb-4 ${logoRounded ? "rounded-2xl" : ""}`}
          />
        )}
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="text-slate-600 mb-6">{subtitle}</p>
        {Form}
      </div>
    </div>
  )
}
