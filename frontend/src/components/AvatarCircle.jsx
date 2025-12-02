// src/components/AvatarCircle.jsx
import { useMemo, useState } from 'react'

function initials(name = '') {
  const parts = String(name || '').trim().split(/\s+/).slice(0, 2)
  return parts.map(p => p?.[0]?.toUpperCase() || '').join('') || '•'
}

export default function AvatarCircle({ src, name = '', size = 40, className = '' }) {
  const [err, setErr] = useState(false)
  const px = `${size}px`
  const BASE = (import.meta?.env?.BASE_URL || '/')

  // Carga de avatares — si algo falla, que sea un objeto vacío
  let files = {}
  try {
    files = import.meta.glob('../avatar/avatar_*.png', {
      eager: true,
      query: '?url',
      import: 'default',
    }) || {}
  } catch {
    files = {}
  }

  // Mapa: "avatar_1.png" -> "blob/url"
  const byName = useMemo(() => {
    const entries = Object.entries(files || {})
    return Object.fromEntries(
      entries.map(([rel, url]) => [rel.split('/').pop(), url])
    )
  }, [files])

  const url = useMemo(() => {
    if (!src) return ''
    if (typeof src !== 'string') return ''
    // URL absoluta
    if (/^https?:\/\//i.test(src)) return src
    // Rutas públicas tipo "/avatars/..."
    if (src.startsWith('/avatars/')) {
      const fname = src.split('/').pop()
      if (fname && byName[fname]) return byName[fname]
      return `${String(BASE).replace(/\/$/, '')}${src}`
    }
    // Caso normal: canónico u otra ruta ya válida
    return src
  }, [src, byName, BASE])

  if (!url || err) {
    return (
      <div
        className={`grid place-items-center rounded-full bg-slate-200 text-slate-600 ${className}`}
        style={{ width: px, height: px, fontWeight: 600 }}
        title={name}
      >
        {initials(name)}
      </div>
    )
  }

  return (
    <img
      src={url}
      alt={name || 'avatar'}
      onError={() => setErr(true)}
      className={`rounded-full object-cover ${className}`}
      style={{ width: px, height: px }}
    />
  )
}
