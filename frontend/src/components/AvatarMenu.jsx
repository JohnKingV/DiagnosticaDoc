// frontend/src/components/AvatarMenu.jsx (versión lite, sin shadcn)
export default function AvatarMenu({ user, onLogout }) {
  const initials = (user?.nombre || 'Usuario').split(' ').map(s => s[0]).join('').slice(0,2).toUpperCase()
  return (
    <div className="inline-flex items-center gap-2">
      <div className="h-8 w-8 rounded-full bg-sky-600 text-white grid place-items-center text-sm">
        {initials}
      </div>
      <span className="text-sm">{user?.nombre || user?.email || 'Usuario'}</span>
      <button
        onClick={onLogout}
        className="px-3 py-1.5 rounded-xl border bg-white hover:bg-sky-50 border-sky-200 text-sm"
      >
        Salir
      </button>
    </div>
  )
}
