// src/pages/AgendarCita.jsx
import { useMemo, useState, useEffect } from "react"
import { Link } from "react-router-dom"
import { useAuth } from "../auth/AuthContext"
import { listMedicos } from "../api/medicos"
import { listPacientes } from "../api/pacientes"
import { parseApiError } from "../api/client"
import { crearCitaApi, getHorasOcupadas } from "../api/citas"

/* ====== Tokens de color (igual que tu landing) ====== */
function DXTheme() {
  return (
    <style>{`
      :root{
        --dx-primary-700:#0B6AA3;
        --dx-primary-800:#075985;
        --dx-accent:#0EA5E9;
        --dx-grad-start:#EAF4FF;
        --dx-grad-end:#FFFFFF;
        --dx-border:#CFE8FF;
      }
      .btn-primary{ background:var(--dx-primary-700); color:#fff }
      .btn-primary:hover{ background:var(--dx-primary-800) }
      .btn-ghost{ border:1px solid var(--dx-border); color:var(--dx-primary-700); background:#fff }
      .btn-ghost:hover{ background:#f8fafc }
      .input, .select, .textarea{
        border:1px solid var(--dx-border); background:#fff; border-radius:12px; padding:10px 12px;
      }
      .label{ font-size:.875rem; color:#334155; font-weight:500; }
      .helper{ font-size:.75rem; color:#64748b }
      .err{ color:#dc2626; font-size:.75rem }
      .chip{ border:1px solid var(--dx-border); border-radius:12px; padding:.45rem .75rem; }
      .chip[aria-pressed="true"]{
        background: color-mix(in_srgb, var(--dx-grad-start) 70%, #fff);
        border-color: var(--dx-primary-700); color: var(--dx-primary-700); font-weight:600;
      }
    `}</style>
  )
}

/* =============== Constantes =============== */
const MODALIDADES = [
  { id: "presencial", label: "Presencial" },
  { id: "teleconsulta", label: "Teleconsulta" },
]

/* =============== Utilidades =============== */
function especialidadToId(nombre) {
  if (!nombre) return "sin-especialidad"
  return nombre
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

function toISODateInput(d = new Date()) {
  const tzOffset = d.getTimezoneOffset() * 60000
  return new Date(d.getTime() - tzOffset).toISOString().slice(0, 10)
}

// Slots simulados (por ahora no usamos horarios_medico reales)
function generarSlots({ date, doctorId }) {
  if (!date || !doctorId) return []
  const baseSeed = new Date(date).getDate() + String(doctorId).length
  const slots = []
  const ranges = [
    [9, 13],
    [15, 18],
  ]
  ranges.forEach(([hStart, hEnd]) => {
    for (let h = hStart; h < hEnd; h++) {
      ;["00", "30"].forEach((m) => {
        const blocked = ((h * 13 + parseInt(m) + baseSeed) % 7) === 0
        if (!blocked) slots.push(`${String(h).padStart(2, "0")}:${m}`)
      })
    }
  })
  return slots
}

/* =============== Página =============== */
export default function AgendarCita() {
  const auth = useAuth() || {}
  const { user } = auth

  const role = user?.role ? String(user.role).toLowerCase() : null
  const isMedico = role === "medico"
  const isPaciente = role === "paciente"

  // Si el usuario es paciente, intentamos sacar su id de paciente
  const pacienteIdFromUser = useMemo(() => {
    if (!user || !isPaciente) return null
    return (
      user.paciente_id ??
      user.pacienteId ??
      user.paciente?.id ??
      user.profile?.paciente_id ??
      null
    )
  }, [user, isPaciente])

  const [step, setStep] = useState(1)

  // Médicos
  const [medicos, setMedicos] = useState([])
  const [loadingMedicos, setLoadingMedicos] = useState(true)
  const [errorMedicos, setErrorMedicos] = useState(null)

  const [especialidad, setEspecialidad] = useState("")
  const [doctorId, setDoctorId] = useState("")
  const [fecha, setFecha] = useState(toISODateInput())
  const [hora, setHora] = useState("")
  const [modalidad, setModalidad] = useState("presencial")

  // Datos paciente (para mostrar/validar)
  const [nombre, setNombre] = useState("")
  const [dni, setDni] = useState("")
  const [email, setEmail] = useState("")
  const [telefono, setTelefono] = useState("")
  const [motivo, setMotivo] = useState("")

  const [errores, setErrores] = useState({})
  const [creada, setCreada] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [errorGuardar, setErrorGuardar] = useState(null)

  // Pacientes (SOLO se cargan para médicos)
  const [pacientes, setPacientes] = useState([])
  const [loadingPacientes, setLoadingPacientes] = useState(false)
  const [errorPacientes, setErrorPacientes] = useState(null)
  const [selectedPacienteId, setSelectedPacienteId] = useState("")

  // Bloqueos locales
  const [bloqueos, setBloqueos] = useState({})

  // Horas ocupadas según la BD
  const [horasOcupadasServidor, setHorasOcupadasServidor] = useState([])

  // ---- Bloqueos en localStorage ----
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("bloqueosCitas")
      if (raw) {
        const parsed = JSON.parse(raw)
        if (parsed && typeof parsed === "object") setBloqueos(parsed)
      }
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    try {
      window.localStorage.setItem("bloqueosCitas", JSON.stringify(bloqueos))
    } catch {
      // ignore
    }
  }, [bloqueos])

  function marcarBloqueado(doctorIdParam, fechaParam, horaParam) {
    setBloqueos((prev) => {
      const next = { ...prev }
      if (!next[doctorIdParam]) next[doctorIdParam] = {}
      if (!next[doctorIdParam][fechaParam]) next[doctorIdParam][fechaParam] = {}
      next[doctorIdParam][fechaParam][horaParam] = true
      return next
    })
  }

  function estaBloqueado(doctorIdParam, fechaParam, horaParam) {
    const localBlocked = !!(
      bloqueos?.[doctorIdParam]?.[fechaParam]?.[horaParam]
    )

    const serverBlocked =
      String(doctorIdParam) === String(doctorId) &&
      fechaParam === fecha &&
      horasOcupadasServidor.includes(horaParam)

    return localBlocked || serverBlocked
  }

  // ---- Cargar médicos ----
  useEffect(() => {
    async function cargarMedicos() {
      try {
        setLoadingMedicos(true)
        setErrorMedicos(null)
        const data = await listMedicos()
        setMedicos(Array.isArray(data) ? data : [])

        if (Array.isArray(data) && data.length > 0) {
          const especialidadesUnicas = [
            ...new Set(data.map((m) => m.especialidad).filter(Boolean)),
          ]
          if (especialidadesUnicas.length > 0) {
            const primeraEspecialidad = especialidadesUnicas[0]
            const medicosPrimeraEspecialidad = data.filter(
              (m) => m.especialidad === primeraEspecialidad,
            )
            if (medicosPrimeraEspecialidad.length > 0) {
              setEspecialidad(especialidadToId(primeraEspecialidad))
              setDoctorId(String(medicosPrimeraEspecialidad[0].id))
            }
          }
        }
      } catch (e) {
        setErrorMedicos(parseApiError(e))
        console.error("Error al cargar médicos:", e)
      } finally {
        setLoadingMedicos(false)
      }
    }
    cargarMedicos()
  }, [])

  // ---- Cargar pacientes (solo para médicos) ----
  useEffect(() => {
    async function cargarPacientes() {
      try {
        setLoadingPacientes(true)
        setErrorPacientes(null)
        const data = await listPacientes()
        setPacientes(Array.isArray(data) ? data : [])
      } catch (e) {
        setErrorPacientes(parseApiError(e))
      } finally {
        setLoadingPacientes(false)
      }
    }

    if (isMedico) {
      cargarPacientes()
    } else {
      // aseguramos que no quede estado "cargando" para otros roles
      setPacientes([])
      setLoadingPacientes(false)
      setErrorPacientes(null)
    }
  }, [isMedico])

  // ---- Prefill desde select de paciente (SOLO médico) ----
  useEffect(() => {
    if (!isMedico || !selectedPacienteId) return
    const p = pacientes.find((x) => String(x.id) === String(selectedPacienteId))
    if (!p) return
    const nombreCompleto = [p.nombres || p.nombre, p.apellidos]
      .filter(Boolean)
      .join(" ")
      .trim()
    if (nombreCompleto) setNombre(nombreCompleto)
    if (p.dni || p.documento) setDni(String(p.dni || p.documento))
    if (p.email) setEmail(p.email)
    if (p.telefono || p.celular) setTelefono(String(p.telefono || p.celular))
  }, [selectedPacienteId, pacientes, isMedico])

  // ---- Prefill desde localStorage (cuando viene desde otra vista) ----
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("pacienteSeleccionado")
      if (raw) {
        const p = JSON.parse(raw)
        const nombreCompleto = [p.nombres || p.nombre, p.apellidos]
          .filter(Boolean)
          .join(" ")
          .trim()
        if (nombreCompleto) setNombre(nombreCompleto)
        if (p.dni || p.documento) setDni(String(p.dni || p.documento))
        if (p.email) setEmail(p.email)
        if (p.telefono || p.celular) setTelefono(String(p.telefono || p.celular))
        window.localStorage.removeItem("pacienteSeleccionado")
      }
    } catch {
      // ignore
    }
  }, [])

  // ---- Agrupar médicos por especialidad ----
  const medicosPorEspecialidad = useMemo(() => {
    const agrupados = {}
    medicos.forEach((medico) => {
      const espId = especialidadToId(medico.especialidad || "Sin Especialidad")
      if (!agrupados[espId]) {
        agrupados[espId] = []
      }
      agrupados[espId].push({
        id: String(medico.id),
        nombre: medico.nombre,
        medicoCompleto: medico,
      })
    })
    return agrupados
  }, [medicos])

  const especialidades = useMemo(() => {
    const especialidadesUnicas = [
      ...new Set(medicos.map((m) => m.especialidad).filter(Boolean)),
    ]
    return especialidadesUnicas.map((esp) => ({
      id: especialidadToId(esp),
      nombre: esp,
    }))
  }, [medicos])

  const doctores = medicosPorEspecialidad[especialidad] || []

  // ---- Reset doctor al cambiar especialidad ----
  useEffect(() => {
    if (!especialidad) {
      setDoctorId("")
      return
    }
    const doctoresEspecialidad = medicosPorEspecialidad[especialidad] || []
    if (doctoresEspecialidad.length > 0) {
      setDoctorId(doctoresEspecialidad[0].id)
    } else {
      setDoctorId("")
    }
  }, [especialidad, medicosPorEspecialidad])

  // ---- Slots ----
  const slotsBase = useMemo(
    () => generarSlots({ date: fecha, doctorId }),
    [fecha, doctorId],
  )
  const slots = useMemo(
    () => slotsBase.filter((s) => !estaBloqueado(doctorId, fecha, s)),
    [slotsBase, doctorId, fecha, bloqueos, horasOcupadasServidor],
  )

  // Limpiar hora si ya no está disponible
  useEffect(() => {
    if (hora && !slots.includes(hora)) {
      setHora("")
    }
  }, [doctorId, fecha, bloqueos, slots]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Cargar horas ocupadas desde el backend ----
  useEffect(() => {
    async function cargarOcupadas() {
      setHorasOcupadasServidor([])

      if (!doctorId || !fecha) return

      try {
        const medicoIdNum = Number(doctorId)
        if (!Number.isFinite(medicoIdNum)) return

        const horas = await getHorasOcupadas({
          medico_id: medicoIdNum,
          fecha, // YYYY-MM-DD
        })
        setHorasOcupadasServidor(horas)
      } catch (err) {
        console.error("Error cargando horas ocupadas:", err)
      }
    }

    cargarOcupadas()
  }, [doctorId, fecha])

  // ---------- Validaciones ----------
  function validarStep1() {
    const e = {}
    if (!especialidad) e.especialidad = "Selecciona una especialidad"
    if (!doctorId) e.doctorId = "Selecciona un profesional"
    if (!fecha) e.fecha = "Elige una fecha"
    if (!hora) e.hora = "Selecciona un horario"
    if (hora && estaBloqueado(doctorId, fecha, hora)) {
      e.hora = "Ese horario ya no está disponible"
    }
    setErrores(e)
    return Object.keys(e).length === 0
  }

  function validarStep2() {
    const e = {}

    // SOLO médicos ven y deben usar la lista de pacientes
    if (isMedico) {
      if (!selectedPacienteId) {
        e.paciente = "Debes seleccionar un paciente registrado"
      }
    }

    if (nombre.trim().length < 3) e.nombre = "Ingresa nombre y apellido"

    const dniTrim = dni.trim()
    if (dniTrim && !/^[0-9]{7,8}-[0-9Kk]$/.test(dniTrim)) {
      e.dni = "RUT inválido. Usa formato 12345678-9"
    }

    if (!/^\S+@\S+\.\S+$/.test(email)) e.email = "Email inválido"

    if (!/^\+?\d{7,15}$/.test(telefono)) {
      e.telefono = "Teléfono inválido. Ej: +56912345678"
    }

    if (motivo.trim().length < 5) {
      e.motivo = "Describe brevemente el motivo de la consulta"
    }

    setErrores(e)
    return Object.keys(e).length === 0
  }

  // ---------- Submit ----------
async function submit() {
  if (!validarStep2()) return

  setGuardando(true)
  setErrorGuardar(null)

  try {
    const doctor = doctores.find((d) => d.id === doctorId)
    const especialidadNombre =
      especialidades.find((e) => e.id === especialidad)?.nombre ||
      especialidad

    if (!doctor) {
      setErrorGuardar("No se encontró el médico seleccionado")
      setGuardando(false)
      return
    }

    // --------------------------------------
    // 1) Determinar paciente_id
    // --------------------------------------
    let pacienteIdNum = null

    if (isMedico && selectedPacienteId) {
      // Médico elige paciente registrado
      pacienteIdNum = Number(selectedPacienteId)
    } else if (pacienteIdFromUser) {
      // Paciente logueado
      pacienteIdNum = Number(pacienteIdFromUser)
    }
    // Público → queda null

    // --------------------------------------
    // 2) Construir payload REAL
    // --------------------------------------
    const finalPayload = {
      paciente_id: pacienteIdNum,   // null si es público
      medico_id: Number(doctorId),
      horario_id: null,
      modalidad,
      motivo,
      fecha,
      hora,

      // Datos para usuarios PÚBLICOS
      contacto_nombre: pacienteIdNum ? null : nombre,
      contacto_email: pacienteIdNum ? null : email,
      contacto_telefono: pacienteIdNum ? null : telefono,
    }

    console.log("Payload enviado:", finalPayload)

    // --------------------------------------
    // 3) Crear cita en backend
    // --------------------------------------
    const citaCreada = await crearCitaApi(finalPayload)

    // --------------------------------------
    // 4) Resumen UI
    // --------------------------------------
    setCreada({
      especialidad: especialidadNombre,
      doctor: doctor.nombre,
      fecha,
      hora,
      modalidad: modalidad === "teleconsulta" ? "Teleconsulta" : "Presencial",
      nombre,
      dni,
      email,
      telefono,
      motivo,
      nro: citaCreada.nro_reserva,
    })

    // --------------------------------------
    // 5) Bloquear horario localmente
    // --------------------------------------
    marcarBloqueado(doctorId, fecha, hora)
    setHorasOcupadasServidor((prev) =>
      prev.includes(hora) ? prev : [...prev, hora],
    )

    setStep(3)
  } catch (error) {
    console.error("Error al crear la cita:", error)
    setErrorGuardar(parseApiError(error))
  } finally {
    setGuardando(false)
  }
}


  return (
    <div className="min-h-screen bg-[color-mix(in_srgb,var(--dx-grad-start) 55%,#ffffff)]/60">
      <DXTheme />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Agendar <span className="text-[var(--dx-primary-700)]">cita</span>
            </h1>
            <p className="text-slate-600">
              Completa los datos para reservar tu atención.
            </p>
          </div>
          <Link
            to="/"
            className="btn-ghost rounded-xl px-4 py-2 hidden sm:inline-flex"
          >
            Volver a inicio
          </Link>
        </div>

        {/* Contenedor */}
        <div className="grid lg:grid-cols-[1.1fr_0.9fr] gap-6">
          {/* Steps */}
          <div className="rounded-3xl border border-[var(--dx-border)] bg-white/80 backdrop-blur p-5 sm:p-6">
            <Progress step={step} />

            {step === 1 && (
              <Step1
                especialidad={especialidad}
                setEspecialidad={setEspecialidad}
                doctorId={doctorId}
                setDoctorId={setDoctorId}
                fecha={fecha}
                setFecha={setFecha}
                hora={hora}
                setHora={setHora}
                modalidad={modalidad}
                setModalidad={setModalidad}
                doctores={doctores}
                slots={slots}
                slotsBase={slotsBase}
                errores={errores}
                especialidades={especialidades}
                loadingMedicos={loadingMedicos}
                errorMedicos={errorMedicos}
                estaBloqueado={estaBloqueado}
                onNext={() => validarStep1() && setStep(2)}
              />
            )}

            {step === 2 && (
              <Step2
                nombre={nombre}
                setNombre={setNombre}
                dni={dni}
                setDni={setDni}
                email={email}
                setEmail={setEmail}
                telefono={telefono}
                setTelefono={setTelefono}
                motivo={motivo}
                setMotivo={setMotivo}
                errores={errores}
                guardando={guardando}
                errorGuardar={errorGuardar}
                showPacientesList={isMedico}
                pacientes={pacientes}
                loadingPacientes={loadingPacientes}
                errorPacientes={errorPacientes}
                selectedPacienteId={selectedPacienteId}
                setSelectedPacienteId={setSelectedPacienteId}
                onBack={() => setStep(1)}
                onSubmit={submit}
              />
            )}

            {step === 3 && creada && (
              <Confirmacion data={creada} onNew={() => setStep(1)} />
            )}
          </div>

          {/* Aside */}
          <aside className="rounded-3xl border border-[var(--dx-border)] bg-gradient-to-b from-[var(--dx-grad-start)]/60 to-white/70 p-5 sm:p-6">
            <h3 className="text-lg font-semibold text-slate-900">
              ¿Cómo funciona?
            </h3>
            <ol className="mt-2 text-slate-700 list-decimal list-inside space-y-2">
              <li>Elige especialidad, profesional, fecha y hora.</li>
              <li>Completa tus datos y el motivo de consulta.</li>
              <li>Recibirás confirmación y recordatorio automático.</li>
            </ol>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="chip">Recordatorios por email</div>
              <div className="chip">Reagendamiento en un click</div>
              <div className="chip">Teleconsulta disponible</div>
              <div className="chip">Datos protegidos</div>
            </div>

            <div className="mt-5 rounded-2xl border border-[var(--dx-border)] bg-white/80 p-4">
              <h4 className="font-medium text-slate-900">Horario estándar</h4>
              <p className="helper">Lun–Vie 09:00–13:00 / 15:00–18:00</p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}

/* =============== Componentes de pasos =============== */

function Progress({ step }) {
  return (
    <div className="flex items-center gap-2 mb-4">
      {[1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-2">
          <div
            className={`h-8 w-8 rounded-full flex items-center justify-center
                        ${
                          i <= step
                            ? "bg-[var(--dx-primary-700)] text-white"
                            : "bg-white border border-[var(--dx-border)] text-slate-500"
                        }`}
          >
            {i}
          </div>
          {i < 3 && (
            <div
              className={`h-0.5 w-8 ${
                i < step
                  ? "bg-[var(--dx-primary-700)]"
                  : "bg-[var(--dx-border)]"
              }`}
            ></div>
          )}
        </div>
      ))}
    </div>
  )
}

function Step1({
  especialidad,
  setEspecialidad,
  doctorId,
  setDoctorId,
  fecha,
  setFecha,
  hora,
  setHora,
  modalidad,
  setModalidad,
  doctores,
  slots,
  slotsBase,
  errores,
  especialidades,
  loadingMedicos,
  errorMedicos,
  estaBloqueado,
  onNext,
}) {
  return (
    <>
      <h2 className="text-lg font-semibold mb-3 text-slate-900">
        1) Selecciona disponibilidad
      </h2>

      {loadingMedicos && (
        <div className="mb-4 p-4 bg-blue-50 rounded-lg text-center text-slate-600">
          Cargando médicos...
        </div>
      )}

      {errorMedicos && (
        <div className="mb-4 p-4 bg-red-50 rounded-lg text-red-700">
          Error al cargar médicos: {errorMedicos}
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="label">Especialidad</label>
          <select
            className="select w-full"
            value={especialidad}
            onChange={(e) => setEspecialidad(e.target.value)}
            disabled={loadingMedicos || especialidades.length === 0}
          >
            {especialidades.length === 0 ? (
              <option value="">Sin especialidades disponibles</option>
            ) : (
              especialidades.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nombre}
                </option>
              ))
            )}
          </select>
          {errores.especialidad && (
            <p className="err mt-1">{errores.especialidad}</p>
          )}
        </div>

        <div>
          <label className="label">Profesional</label>
          <select
            className="select w-full"
            value={doctorId}
            onChange={(e) => setDoctorId(e.target.value)}
            disabled={loadingMedicos || doctores.length === 0}
          >
            {doctores.length === 0 ? (
              <option value="">
                {especialidad
                  ? "Sin médicos en esta especialidad"
                  : "Selecciona una especialidad"}
              </option>
            ) : (
              doctores.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nombre}
                </option>
              ))
            )}
          </select>
          {errores.doctorId && (
            <p className="err mt-1">{errores.doctorId}</p>
          )}
        </div>

        <div>
          <label className="label">Fecha</label>
          <input
            type="date"
            className="input w-full"
            value={fecha}
            min={toISODateInput()}
            onChange={(e) => setFecha(e.target.value)}
          />
          {errores.fecha && <p className="err mt-1">{errores.fecha}</p>}
        </div>

        <div>
          <label className="label">Modalidad</label>
          <div className="flex flex-wrap gap-2">
            {MODALIDADES.map((m) => (
              <button
                key={m.id}
                type="button"
                aria-pressed={modalidad === m.id}
                onClick={() => setModalidad(m.id)}
                className="chip"
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Slots */}
      <div className="mt-4">
        <label className="label">Horarios disponibles</label>
        {slotsBase.length === 0 ? (
          <p className="helper">
            Selecciona fecha y profesional para ver horarios.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {slotsBase.map((s) => {
              const bloqueado = estaBloqueado(doctorId, fecha, s)
              const selected = hora === s
              const classExtra = bloqueado
                ? "line-through opacity-50 cursor-not-allowed"
                : ""
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    if (!bloqueado) setHora(s)
                  }}
                  className={`chip ${classExtra}`}
                  disabled={bloqueado}
                  title={
                    bloqueado ? "Horario no disponible" : "Seleccionar horario"
                  }
                >
                  {s}
                </button>
              )
            })}
          </div>
        )}
        {errores.hora && <p className="err mt-1">{errores.hora}</p>}
      </div>

      <div className="mt-5 flex justify-end gap-2">
        <Link to="/" className="btn-ghost rounded-xl px-4 py-2">
          Cancelar
        </Link>
        <button onClick={onNext} className="btn-primary rounded-xl px-4 py-2">
          Continuar
        </button>
      </div>
    </>
  )
}

function Step2({
  nombre,
  setNombre,
  dni,
  setDni,
  email,
  setEmail,
  telefono,
  setTelefono,
  motivo,
  setMotivo,
  errores,
  guardando,
  errorGuardar,
  showPacientesList,
  pacientes,
  loadingPacientes,
  errorPacientes,
  selectedPacienteId,
  setSelectedPacienteId,
  onBack,
  onSubmit,
}) {
  return (
    <>
      <h2 className="text-lg font-semibold mb-3 text-slate-900">
        2) Tus datos
      </h2>

      {errorGuardar && (
        <div className="mb-4 p-4 bg-red-50 rounded-lg text-red-700">
          Error al guardar la cita: {errorGuardar}
        </div>
      )}

      {/* Selector de paciente existente (SOLO para médicos) */}
      {showPacientesList && (
        <div className="mb-4">
          <label className="label">Paciente existente (obligatorio)</label>
          {errorPacientes && (
            <p className="err mb-1">
              Error al cargar pacientes: {errorPacientes}
            </p>
          )}
          <select
            className="select w-full"
            value={selectedPacienteId}
            onChange={(e) => setSelectedPacienteId(e.target.value)}
            disabled={loadingPacientes}
          >
            <option value="">
              {loadingPacientes
                ? "Cargando pacientes..."
                : "Selecciona un paciente registrado"}
            </option>
            {pacientes.map((p) => {
              const nombreCompleto = [p.nombres || p.nombre, p.apellidos]
                .filter(Boolean)
                .join(" ")
                .trim()
              const etiqueta = [
                nombreCompleto || "Sin nombre",
                p.dni || p.documento ? `• ${p.dni || p.documento}` : "",
              ]
                .filter(Boolean)
                .join(" ")
              return (
                <option key={p.id} value={String(p.id)}>
                  {etiqueta}
                </option>
              )
            })}
          </select>
          {errores.paciente && <p className="err mt-1">{errores.paciente}</p>}
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="label">Nombre y apellido</label>
          <input
            className="input w-full"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
          />
          {errores.nombre && <p className="err mt-1">{errores.nombre}</p>}
        </div>
        <div>
          <label className="label">RUT (ej: 12345678-9)</label>
          <input
            className="input w-full"
            value={dni}
            onChange={(e) => setDni(e.target.value)}
            placeholder="12345678-9"
          />
          {errores.dni && <p className="err mt-1">{errores.dni}</p>}
        </div>
        <div>
          <label className="label">Email</label>
          <input
            className="input w-full"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {errores.email && <p className="err mt-1">{errores.email}</p>}
        </div>
        <div>
          <label className="label">Teléfono</label>
          <input
            className="input w-full"
            value={telefono}
            onChange={(e) => setTelefono(e.target.value)}
            placeholder="+56912345678"
          />
          {errores.telefono && <p className="err mt-1">{errores.telefono}</p>}
        </div>

        <div className="sm:col-span-2">
          <label className="label">Motivo de la consulta</label>
          <textarea
            rows={4}
            className="textarea w-full"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          />
          {errores.motivo && <p className="err mt-1">{errores.motivo}</p>}
        </div>
      </div>

      <div className="mt-5 flex justify-between">
        <button
          onClick={onBack}
          className="btn-ghost rounded-xl px-4 py-2"
          disabled={guardando}
        >
          Volver
        </button>
        <button
          onClick={onSubmit}
          className="btn-primary rounded-xl px-4 py-2"
          disabled={guardando}
        >
          {guardando ? "Guardando..." : "Confirmar reserva"}
        </button>
      </div>
    </>
  )
}

function Confirmacion({ data, onNew }) {
  return (
    <div className="text-center">
      <div className="mx-auto mb-3 w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
        ✓
      </div>
      <h2 className="text-xl font-semibold text-slate-900">
        ¡Cita reservada!
      </h2>
      <p className="text-slate-600">
        Te enviamos la confirmación a <b>{data.email}</b>.
      </p>

      <div className="mt-4 text-left inline-block rounded-2xl border border-[var(--dx-border)] bg-white/80 p-4">
        <h3 className="font-medium text-slate-900 mb-2">Resumen</h3>
        <ul className="text-slate-700 space-y-1">
          <li>
            <b>Nro:</b> {data.nro}
          </li>
          <li>
            <b>Paciente:</b> {data.nombre} — {data.dni}
          </li>
          <li>
            <b>Especialidad:</b> {data.especialidad}
          </li>
          <li>
            <b>Profesional:</b> {data.doctor}
          </li>
          <li>
            <b>Fecha y hora:</b> {data.fecha} {data.hora} ({data.modalidad})
          </li>
          <li>
            <b>Teléfono:</b> {data.telefono}
          </li>
          <li>
            <b>Motivo:</b> {data.motivo}</li>
        </ul>
      </div>

      <div className="mt-5 flex gap-2 justify-center">
        <Link to="/" className="btn-ghost rounded-xl px-4 py-2">
          Ir al inicio
        </Link>
        <button onClick={onNew} className="btn-primary rounded-xl px-4 py-2">
          Nueva cita
        </button>
      </div>
    </div>
  )
}
