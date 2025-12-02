// src/pages/EditProfile.jsx
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import AvatarPicker from '../components/AvatarPicker'
import AvatarCircle from '../components/AvatarCircle'
import {
  updateMyProfileJSON,
  changeMyPasswordJSON,
  parseApiError,
} from '../api/client'

// 1) Glob de avatares (robusto)
let AVATAR_GLOB = {}
try {
  AVATAR_GLOB =
    import.meta.glob('../avatar/*.png', {
      eager: true,
      query: '?url',
      import: 'default',
    }) || {}
} catch {
  AVATAR_GLOB = {}
}

// Utilidades de rutas canónicas
function toCanonicalFromGlobKey(globKey) {
  return String(globKey || '').replace(/^\.\.\//, 'src/')
}
function fromCanonicalToGlobKey(canon) {
  return String(canon || '').replace(/^src\//, '../')
}

// Armar opciones { canonical, url, fileName }
function buildAvatarChoices() {
  const entries = Object.entries(AVATAR_GLOB || {})
  entries.sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }))
  return entries.map(([globKey, url]) => ({
    canonical: toCanonicalFromGlobKey(globKey),
    url: String(url || ''),
    fileName: String(globKey || '').split('/').pop() || '',
  }))
}
function buildCanonicalToUrlMap(choices) {
  const map = {}
  for (const c of choices) map[c.canonical] = c.url
  return map
}

export default function EditProfile() {
  const { user, loading, updateUserAvatar } = useAuth()
  const nav = useNavigate()

  const AVATAR_CHOICES = useMemo(() => buildAvatarChoices(), [])
  const CANONICAL_TO_URL = useMemo(
    () => buildCanonicalToUrlMap(AVATAR_CHOICES),
    [AVATAR_CHOICES]
  )

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [avatarCanonical, setAvatarCanonical] = useState('')

  const [saving, setSaving] = useState(false)
  const [saveMsg, setSaveMsg] = useState('')
  const [saveErr, setSaveErr] = useState('')

  // Seguridad
  const [pwdCurrent, setPwdCurrent] = useState('')
  const [pwdNew, setPwdNew] = useState('')
  const [pwdRpt, setPwdRpt] = useState('')
  const [pwdLoading, setPwdLoading] = useState(false)
  const [pwdMsg, setPwdMsg] = useState('')
  const [pwdErr, setPwdErr] = useState('')

  const role = useMemo(() => (user?.role || '').toLowerCase(), [user])

  const pickerValueUrl = useMemo(() => {
    if (!avatarCanonical) return ''
    if (/^https?:\/\//i.test(avatarCanonical)) return avatarCanonical
    if (avatarCanonical.startsWith('/')) return avatarCanonical
    const key = fromCanonicalToGlobKey(avatarCanonical)
    return AVATAR_GLOB[key] || CANONICAL_TO_URL[avatarCanonical] || ''
  }, [avatarCanonical, CANONICAL_TO_URL])

  const pickerList = useMemo(
    () => (AVATAR_CHOICES || []).map((c) => c.url),
    [AVATAR_CHOICES]
  )

  useEffect(() => {
    if (!user) return
    setFullName(user.full_name || user.nombre || user.name || '')
    setEmail(user.email || '')

    const raw = user.avatar_url
    if (typeof raw === 'string' && raw) {
      if (raw.startsWith('src/avatar/')) {
        setAvatarCanonical(raw)
        return
      }
      const fname = raw.split('/').pop() || ''
      const hit = AVATAR_CHOICES.find((c) => c.fileName === fname)
      setAvatarCanonical(hit ? hit.canonical : raw)
      return
    }

    setAvatarCanonical(AVATAR_CHOICES[0]?.canonical || '')
  }, [user, AVATAR_CHOICES])

  if (loading)
    return (
      <div className="min-h-[60vh] grid place-items-center text-slate-500">
        Cargando…
      </div>
    )
  if (!user)
    return (
      <div className="min-h-[60vh] grid place-items-center text-slate-600">
        Debes iniciar sesión.
      </div>
    )

  // === Guardar avatar en backend + contexto ===
  async function handleSaveProfile(e) {
    e.preventDefault()
    setSaveErr('')
    setSaveMsg('')
    setSaving(true)
    try {
      const payload = {
        // solo avatar_url; el nombre en este form es solo lectura
        avatar_url: avatarCanonical || '',
      }

      const updated = await updateMyProfileJSON(payload)
      const finalAvatar = updated.avatar_url || avatarCanonical || ''

      // Actualizamos contexto/localStorage para que toda la app vea el cambio
      if (updateUserAvatar) {
        updateUserAvatar(finalAvatar)
      }

      setSaveMsg('Avatar actualizado correctamente.')
    } catch (err) {
      setSaveErr(parseApiError(err))
    } finally {
      setSaving(false)
    }
  }

  // === Cambio de contraseña (real, llamando al backend) ===
  async function handleChangePassword(e) {
    e.preventDefault()
    setPwdErr('')
    setPwdMsg('')

    if (!pwdNew || pwdNew.length < 8) {
      setPwdErr('La nueva contraseña debe tener al menos 8 caracteres.')
      return
    }
    if (pwdNew !== pwdRpt) {
      setPwdErr('Las contraseñas no coinciden.')
      return
    }

    setPwdLoading(true)
    try {
      await changeMyPasswordJSON({
        current_password: pwdCurrent,
        new_password: pwdNew,
      })
      setPwdMsg('Contraseña actualizada.')
      setPwdCurrent('')
      setPwdNew('')
      setPwdRpt('')
    } catch (err) {
      setPwdErr(parseApiError(err))
    } finally {
      setPwdLoading(false)
    }
  }

  return (
    <div className="max-w-5xl mx-auto p-6">
      <div className="grid lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 bg-white border rounded-2xl p-5 shadow-sm">
          <h2 className="font-medium mb-4">Datos personales</h2>
          {saveErr && (
            <div className="mb-3 p-2 bg-red-50 text-red-700 rounded text-sm">
              {saveErr}
            </div>
          )}
          {saveMsg && (
            <div className="mb-3 p-2 bg-emerald-50 text-emerald-700 rounded text-sm">
              {saveMsg}
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="grid gap-4">
            <div className="flex items-center gap-4">
              <AvatarCircle
                name={fullName || email}
                src={pickerValueUrl}
                size={72}
              />
              <div className="text-sm text-slate-600">
                Vista previa de tu avatar
              </div>
            </div>

            <div>
              <p className="text-sm font-medium text-slate-700 mb-2">
                Nombre completo
              </p>
              <input
                className="w-full rounded-xl border px-3 py-2"
                value={fullName}
                readOnly
              />
              <p className="text-xs text-slate-500 mt-1">
                (Solo lectura — este formulario guarda solo el avatar)
              </p>
            </div>

            <div>
              <p className="text-sm font-medium text-slate-700 mb-2">
                Elige un avatar
              </p>
              <AvatarPicker
                avatars={pickerList}
                value={pickerValueUrl}
                onChange={(pickedUrl) => {
                  const hit = (AVATAR_CHOICES || []).find(
                    (c) => c.url === pickedUrl
                  )
                  setAvatarCanonical(hit ? hit.canonical : pickedUrl)
                }}
              />
              <p className="text-xs text-slate-500 mt-2">
                Las imágenes se leen desde <code>src/avatar</code>.
              </p>
            </div>

            <div className="flex gap-3">
              <button
                className="px-4 py-2 rounded-xl border bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-60"
                disabled={saving}
              >
                {saving ? 'Guardando…' : 'Guardar cambios'}
              </button>

              <button
                type="button"
                className="px-4 py-2 rounded-xl border bg-white hover:bg-slate-50"
                onClick={() => {
                  if (user?.avatar_url) {
                    const fname = user.avatar_url.split('/').pop() || ''
                    const hit = (AVATAR_CHOICES || []).find(
                      (c) => c.fileName === fname
                    )
                    setAvatarCanonical(
                      user.avatar_url.startsWith('src/')
                        ? user.avatar_url
                        : hit?.canonical || user.avatar_url
                    )
                  } else {
                    setAvatarCanonical(AVATAR_CHOICES[0]?.canonical || '')
                  }
                  setSaveErr('')
                  setSaveMsg('')
                }}
              >
                Deshacer
              </button>
            </div>
          </form>
        </section>

        <aside className="bg-white border rounded-2xl p-5 shadow-sm">
          <h3 className="font-medium mb-3">Resumen</h3>
          <ul className="text-sm text-slate-700 space-y-1">
            <li>
              <span className="text-slate-500">Nombre:</span>{' '}
              {fullName || '—'}
            </li>
            <li>
              <span className="text-slate-500">Email:</span> {email}
            </li>
            <li>
              <span className="text-slate-500">Rol:</span>{' '}
              <span className="capitalize">{role || '—'}</span>
            </li>
          </ul>

          <div className="mt-4">
            <Link
              to="/perfil"
              className="text-sky-700 hover:underline text-sm"
            >
              Ver mi perfil
            </Link>
          </div>
        </aside>
      </div>

      {/* Seguridad */}
      <div className="mt-6 grid lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 bg-white border rounded-2xl p-5 shadow-sm">
          <h2 className="font-medium mb-4">Seguridad</h2>
          {pwdErr && (
            <div className="mb-3 p-2 bg-red-50 text-red-700 rounded text-sm">
              {pwdErr}
            </div>
          )}
          {pwdMsg && (
            <div className="mb-3 p-2 bg-emerald-50 text-emerald-700 rounded text-sm">
              {pwdMsg}
            </div>
          )}

          <form onSubmit={handleChangePassword} className="grid gap-4 max-w-lg">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Contraseña actual
              </label>
              <input
                type="password"
                className="w-full rounded-xl border px-3 py-2"
                value={pwdCurrent}
                onChange={(e) => setPwdCurrent(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Nueva contraseña
              </label>
              <input
                type="password"
                className="w-full rounded-xl border px-3 py-2"
                value={pwdNew}
                onChange={(e) => setPwdNew(e.target.value)}
              />
              <p className="text-xs text-slate-500 mt-1">
                Mínimo 8 caracteres.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Repite la nueva contraseña
              </label>
              <input
                type="password"
                className="w-full rounded-xl border px-3 py-2"
                value={pwdRpt}
                onChange={(e) => setPwdRpt(e.target.value)}
              />
            </div>

            <div className="flex gap-3">
              <button
                className="px-4 py-2 rounded-xl border bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-60"
                disabled={pwdLoading}
              >
                {pwdLoading ? 'Actualizando…' : 'Actualizar contraseña'}
              </button>

              <button
                type="button"
                className="px-4 py-2 rounded-xl border bg-white hover:bg-slate-50"
                onClick={() => {
                  setPwdCurrent('')
                  setPwdNew('')
                  setPwdRpt('')
                  setPwdErr('')
                  setPwdMsg('')
                }}
              >
                Limpiar
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  )
}
