// src/pages/DoctorsDirectoryPage.jsx
import { useEffect, useState } from "react"
import { listMedicos } from "../api/medicos"
import { sendMail, sendMailForm } from "../api/mail"
import { useAuth } from "../auth/AuthContext"
import { Toast } from "../components/ui/Toast"

export default function DoctorsDirectoryPage() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [showMailModal, setShowMailModal] = useState(false)
  const [selectedDoctor, setSelectedDoctor] = useState(null) // para enviar correo individual
  const [sending, setSending] = useState(false)
  const [message, setMessage] = useState("")
  const [selectedFiles, setSelectedFiles] = useState([])
  const auth = useAuth() || {}
  const user = auth.user || null

  useEffect(() => {
    async function load() {
      setLoading(true)
      try {
        const res = await listMedicos()
        setRows(Array.isArray(res) ? res : res.items || [])
      } catch (e) {
        console.error("Error cargando médicos:", e)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const filtered = rows.filter((doc) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      doc.nombre?.toLowerCase().includes(q) ||
      doc.apellidos?.toLowerCase().includes(q) ||
      (doc.especialidad || "").toLowerCase().includes(q) ||
      (doc.email || "").toLowerCase().includes(q)
    )
  })

  function openMailToOne(doc) {
    setSelectedDoctor(doc)
    setShowMailModal(true)
  }

  function openMailToAll() {
    setSelectedDoctor(null)
    setShowMailModal(true)
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-sky-600 uppercase">
            Directorio de médicos
          </p>
          <h1 className="text-2xl font-semibold text-slate-900 mt-1">
            Médicos disponibles
          </h1>
          <p className="mt-1 text-sm text-slate-500 max-w-lg">
            Consulta la información de los médicos para comunicarte rápido con tus colegas.
            Puedes enviar correos individuales o grupales dentro de la plataforma.
          </p>
        </div>

        {/* BUSCADOR */}
        <div className="w-full sm:w-72">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre, especialidad o correo..."
            className="w-full rounded-xl border border-sky-100 bg-white/90 px-3 py-2 text-sm 
                     text-slate-800 placeholder:text-slate-400 
                     focus:ring-2 focus:ring-sky-400/60 focus:border-sky-300"
          />
        </div>
      </div>

      {/* LISTADO */}
      {loading ? (
        <div className="text-center text-sky-500 py-10">Cargando médicos...</div>
      ) : filtered.length === 0 ? (
        <div className="text-center text-sky-400 py-10">No se encontraron médicos.</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((doc) => (
            <div
              key={doc.id}
              className="rounded-2xl border border-sky-100 bg-white shadow-sm p-4 hover:shadow-md 
                         transition cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <img
                  src={doc.avatar_url || "/default-avatar.png"}
                  className="w-14 h-14 rounded-full border object-cover"
                />
                <div>
                  <div className="text-lg font-semibold text-sky-900">
                    {doc.nombre} {doc.apellidos}
                  </div>
                  <div className="text-sm text-slate-500">
                    {doc.especialidad || "Especialidad no registrada"}
                  </div>
                </div>
              </div>

              <div className="mt-3 text-sm space-y-1">
                <div className="text-slate-600">
                  <strong>Email:</strong> {doc.email}
                </div>
                {doc.telefono && (
                  <div className="text-slate-600">
                    <strong>Teléfono:</strong> {doc.telefono}
                  </div>
                )}
              </div>

              {/* ACCIONES */}
              <div className="mt-4 flex gap-2">
                <button
                  onClick={() => openMailToOne(doc)}
                  className="px-3 py-2 rounded-xl bg-sky-600 text-white text-xs"
                >
                  Enviar correo
                </button>

                <button
                  onClick={() => navigator.clipboard.writeText(doc.email)}
                  className="px-3 py-2 rounded-xl bg-sky-100 text-sky-700 text-xs"
                >
                  Copiar email
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* BOTÓN FLOTANTE - ESCRIBIR A TODOS */}
      <button
        onClick={openMailToAll}
        className="
          fixed bottom-6 right-6 z-40 
          bg-sky-600 hover:bg-sky-700 
          text-white w-14 h-14 rounded-full shadow-xl 
          flex items-center justify-center text-2xl
        "
      >
        ✉️
      </button>

      {/* MODAL CORREO */}
      {showMailModal && (
        <div
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setShowMailModal(false)}
        >
          <div
            className="bg-white w-full max-w-lg rounded-2xl p-6 shadow-xl border border-sky-100"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-xl font-semibold text-slate-900 mb-4">
              {selectedDoctor
                ? `Enviar correo a ${selectedDoctor.nombre}`
                : "Enviar correo a todos los médicos"}
            </h2>

            <form
              className="space-y-4"
              onSubmit={async (e) => {
                  e.preventDefault()
                  const formEl = e.target
                  const data = new FormData(formEl)

                  // prepare emails as JSON string
                  const emails = selectedDoctor ? [selectedDoctor.email] : rows.map((m) => m.email)
                  const formData = new FormData()
                  formData.append('asunto', data.get('asunto'))
                  formData.append('mensaje', data.get('mensaje'))
                  formData.append('emails_json', JSON.stringify(emails))

                  // add sender info if available
                  if (user && user.email) {
                    formData.append('sender_name', user.full_name || '')
                    formData.append('sender_email', user.email)
                  }

                  // attachments input name is 'attachments'
                  // Usar selectedFiles en lugar de queryear el DOM nuevamente para mayor confiabilidad
                  if (selectedFiles && selectedFiles.length) {
                    for (const f of selectedFiles) {
                      formData.append('attachments', f)
                    }
                  }

                  try {
                    setSending(true)
                    const res = await sendMailForm(formData)
                    setMessage('✓ Correo enviado correctamente')
                  } catch (err) {
                    console.error('Error enviando correo:', err)
                    setMessage('Error enviando correo: ' + (err?.message || err))
                  } finally {
                    setSending(false)
                    setShowMailModal(false)
                    setSelectedFiles([])
                  }
                }}
            >
              <input
                type="text"
                name="asunto"
                required
                className="w-full border border-sky-100 rounded-xl px-3 py-2"
                placeholder="Asunto"
              />

              <textarea
                name="mensaje"
                rows="6"
                required
                className="w-full border border-sky-100 rounded-xl px-3 py-2"
                placeholder="Escribe tu mensaje..."
              />

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Adjuntos (imagen / PDF)</label>
                <input 
                  type="file" 
                  name="attachments" 
                  accept="image/*,application/pdf" 
                  multiple 
                  className="w-full border border-sky-100 rounded-xl px-3 py-2"
                  onChange={(e) => {
                    // Acumular archivos en lugar de reemplazar
                    const newFiles = Array.from(e.target.files || [])
                    setSelectedFiles(prev => [...prev, ...newFiles])
                    // Resetear el input para permitir seleccionar los mismos archivos de nuevo
                    e.target.value = ''
                  }}
                />
                {selectedFiles.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {selectedFiles.map((f, i) => (
                      <div key={i} className="flex items-center justify-between text-xs text-slate-600 bg-sky-50 p-2 rounded">
                        <span>📎 {f.name} ({(f.size / 1024).toFixed(1)} KB)</span>
                        <button
                          type="button"
                          onClick={() => setSelectedFiles(prev => prev.filter((_, idx) => idx !== i))}
                          className="text-red-500 hover:text-red-700 font-bold"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowMailModal(false)}
                  className="px-4 py-2 rounded-xl bg-gray-200 text-gray-700"
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  disabled={sending}
                  className={`px-4 py-2 rounded-xl text-white ${sending ? 'bg-sky-400 cursor-wait' : 'bg-sky-600 hover:bg-sky-700'}`}
                >
                  {sending ? 'Enviando...' : 'Enviar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {message && <Toast message={message} onClose={() => setMessage("")} />}
    </div>
  )
}
