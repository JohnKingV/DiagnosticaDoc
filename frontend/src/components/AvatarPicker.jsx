export default function AvatarPicker({ avatars = [], value = '', onChange }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {avatars.map((src, i) => {
        const active = value === src
        return (
          <button
            key={src}
            type="button"
            onClick={() => onChange?.(src)}
            className={`h-24 rounded-2xl border grid place-items-center transition
              ${active ? 'border-sky-600 ring-4 ring-sky-100' : 'border-slate-200 hover:border-slate-300'}`}
            aria-pressed={active}
            title={`Avatar ${i + 1}`}
          >
            <img
              src={src}
              alt={`Avatar ${i + 1}`}
              className="h-16 w-16 rounded-full object-cover"
              onError={(e)=>{ e.currentTarget.style.opacity = 0.2 }}
            />
            <span className="sr-only">{`Avatar ${i + 1}`}</span>
          </button>
        )
      })}
    </div>
  )
}
