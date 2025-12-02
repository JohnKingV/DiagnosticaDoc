import { useState, useMemo, useEffect, useRef } from "react"

/* ============================================================================
   =============================== HELPERS RUT ================================
   ============================================================================ */

function cleanRut(value) {
  if (!value) return ""
  const cleaned = value.replace(/[^0-9kK]/g, "")
  if (cleaned.length <= 1) return cleaned.toUpperCase()
  const body = cleaned.slice(0, -1)
  const dv = cleaned.slice(-1).toUpperCase()
  return body + dv
}

function computeRutDv(numberStr) {
  const body = String(numberStr).replace(/\D/g, "")
  if (!body) return ""
  let sum = 0
  let factor = 2
  for (let i = body.length - 1; i >= 0; i--) {
    sum += parseInt(body[i], 10) * factor
    factor = factor === 7 ? 2 : factor + 1
  }
  const r = 11 - (sum % 11)
  if (r === 11) return "0"
  if (r === 10) return "K"
  return String(r)
}

function isValidRut(value) {
  const cleaned = cleanRut(value)
  if (cleaned.length < 2) return false
  const body = cleaned.slice(0, -1)
  const dv = cleaned.slice(-1).toUpperCase()
  if (!/^\d+$/.test(body)) return false
  if (!/^[0-9K]$/.test(dv)) return false
  return computeRutDv(body) === dv
}

function formatRut(value) {
  const cleaned = cleanRut(value)
  if (cleaned.length < 2) return cleaned
  let body = cleaned.slice(0, -1)
  const dv = cleaned.slice(-1).toUpperCase()
  let out = ""
  let count = 0
  for (let i = body.length - 1; i >= 0; i--) {
    out = body[i] + out
    count++
    if (count === 3 && i !== 0) {
      out = "." + out
      count = 0
    }
  }
  return `${out}-${dv}`
}

/* ============================================================================
   =========================== VALIDACIÓN EMAIL ===============================
   ============================================================================ */

function isValidEmail(email) {
  if (!email) return true
  return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email)
}

/* ============================================================================
   ======================= VALIDACIÓN TELÉFONO CHILE ==========================
   ============================================================================ */

function isValidPhone(phone) {
  if (!phone) return true
  return /^\+56\s?9\s?\d{4}\s?\d{4}$/.test(phone)
}

/* ============================================================================
   ============================ VALIDACIÓN NOMBRES ============================
   ============================================================================ */

function isValidNameFormat(name) {
  if (!name) return false
  try {
    return /^[\p{L}\s'-]+$/u.test(name)
  } catch {
    return /^[A-Za-zÀ-ÖØ-öø-ÿ\s'-]+$/.test(name)
  }
}

/* ============================================================================
   =============================== VALIDACIÓN EDAD ============================
   ============================================================================ */

function isAdult(dateStr) {
  if (!dateStr) return false
  const birth = new Date(dateStr)
  if (isNaN(birth.getTime())) return false

  const today = new Date()
  let age = today.getFullYear() - birth.getFullYear()
  const m = today.getMonth() - birth.getMonth()

  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--
  }

  return age >= 18
}

/* ============================================================================
   =============================== INITIAL STATE ==============================
   ============================================================================ */

const empty = {
  nombres: "",
  apellidos: "",
  documento: "",
  telefono: "",
  email: "",
  fecha_nacimiento: "",
}

export default function PatientForm({ initial = empty, onSubmit, onCancel }) {
  const [form, setForm] = useState({ ...empty, ...initial })

  const [alert, setAlert] = useState(null)
  const [rutError, setRutError] = useState("")
  const [rutOk, setRutOk] = useState(false)
  const [fechaError, setFechaError] = useState("")
  const [emailError, setEmailError] = useState("")
  const [phoneError, setPhoneError] = useState("")

  // Campo nombres y apellidos (solo letras)
  const [nameError, setNameError] = useState("")
  const [lastNameError, setLastNameError] = useState("")

  /* ====== REFS ====== */
  const nombresRef = useRef(null)
  const apellidosRef = useRef(null)
  const documentoRef = useRef(null)
  const telefonoRef = useRef(null)
  const emailRef = useRef(null)
  const fechaRef = useRef(null)

  /* ====== AUTO-DISMISS ALERTS ====== */
  useEffect(() => {
    if (!alert) return
    const id = setTimeout(() => setAlert(null), 4000)
    return () => clearTimeout(id)
  }, [alert])

  /* ====== RESET SI CAMBIAN INITIAL ====== */
  useEffect(() => {
    setForm({ ...empty, ...initial })
    setRutError("")
    setRutOk(false)
    setFechaError("")
    setEmailError("")
    setPhoneError("")
    setNameError("")
    setLastNameError("")
    setAlert(null)
  }, [initial])

  /* ====== FECHA MAX (18 años atrás) ====== */
  const maxFecha = useMemo(() => {
    const t = new Date()
    return new Date(t.getFullYear() - 18, t.getMonth(), t.getDate())
      .toISOString()
      .slice(0, 10)
  }, [])

  /* ========================================================================
     ============================ UPDATE ====================================
     ======================================================================== */

  function update(name, value) {
    setForm((s) => ({ ...s, [name]: value }))
  }

  function handle(e) {
    const { name, value } = e.target

    if (name === "documento") {
      update("documento", cleanRut(value))
      setRutError("")
      setRutOk(false)
      return
    }

    update(name, value)
  }

  /* ============================================================================
     =============================== BLUR NOMBRES ===============================
     ============================================================================ */

  function blurNombres() {
    if (!form.nombres.trim()) {
      setNameError("Los nombres son obligatorios.")
      return
    }
    if (!isValidNameFormat(form.nombres)) {
      setNameError("Los nombres solo pueden contener letras.")
      return
    }
    setNameError("")
  }

  function blurApellidos() {
    if (!form.apellidos.trim()) {
      setLastNameError("Los apellidos son obligatorios.")
      return
    }
    if (!isValidNameFormat(form.apellidos)) {
      setLastNameError("Los apellidos solo pueden contener letras.")
      return
    }
    setLastNameError("")
  }

  /* ============================================================================ */

  function blurRut() {
    const rut = form.documento
    if (!rut) {
      setRutError("")
      setRutOk(false)
      return
    }

    if (!isValidRut(rut)) {
      setRutError("El RUT ingresado no es válido.")
      setRutOk(false)
    } else {
      setRutError("")
      setRutOk(true)
      update("documento", formatRut(rut))
    }
  }

  function blurEmail() {
    if (!form.email) {
      setEmailError("")
      return
    }
    if (!isValidEmail(form.email)) {
      setEmailError("El email no tiene un formato válido.")
    } else {
      setEmailError("")
    }
  }

  function blurPhone() {
    if (!form.telefono) {
      setPhoneError("")
      return
    }
    if (!isValidPhone(form.telefono)) {
      setPhoneError("Formato inválido. Ejemplo: +56 9 1234 5678")
    } else {
      setPhoneError("")
    }
  }

  function blurFecha() {
    if (!form.fecha_nacimiento) {
      setFechaError("La fecha de nacimiento es obligatoria.")
      return
    }
    if (!isAdult(form.fecha_nacimiento)) {
      setFechaError("El paciente debe tener al menos 18 años.")
      return
    }
    setFechaError("")
  }

  /* ============================================================================ */
  /* =============================== FOCUS ERROR ================================= */
  /* ============================================================================ */

  function focusFirstError() {
    if (nameError && nombresRef.current) {
      nombresRef.current.focus()
      return
    }
    if (lastNameError && apellidosRef.current) {
      apellidosRef.current.focus()
      return
    }
    if (rutError && documentoRef.current) {
      documentoRef.current.focus()
      return
    }
    if (phoneError && telefonoRef.current) {
      telefonoRef.current.focus()
      return
    }
    if (emailError && emailRef.current) {
      emailRef.current.focus()
      return
    }
    if (fechaError && fechaRef.current) {
      fechaRef.current.focus()
      return
    }
  }

  /* ============================================================================ */
  /* =============================== SUBMIT ====================================== */
  /* ============================================================================ */

  function submit(e) {
    e.preventDefault()

    setAlert(null)

    /* Validación nombres */
    if (!form.nombres.trim() || !isValidNameFormat(form.nombres)) {
      setNameError("Nombres inválidos.")
      setAlert({ type: "error", text: "Revisa los nombres." })
      focusFirstError()
      return
    }

    /* Validación apellidos */
    if (!form.apellidos.trim() || !isValidNameFormat(form.apellidos)) {
      setLastNameError("Apellidos inválidos.")
      setAlert({ type: "error", text: "Revisa los apellidos." })
      focusFirstError()
      return
    }

    /* Validar RUT */
    if (form.documento && !isValidRut(form.documento)) {
      setRutError("El RUT ingresado no es válido.")
      setAlert({ type: "error", text: "RUT inválido." })
      focusFirstError()
      return
    }

    /* Email */
    if (form.email && !isValidEmail(form.email)) {
      setEmailError("Email inválido.")
      setAlert({ type: "error", text: "Revisa el correo electrónico." })
      focusFirstError()
      return
    }

    /* Teléfono */
    if (form.telefono && !isValidPhone(form.telefono)) {
      setPhoneError("Teléfono inválido.")
      setAlert({ type: "error", text: "Revisa el teléfono." })
      focusFirstError()
      return
    }

    /* Fecha nacimiento */
    if (!form.fecha_nacimiento) {
      setFechaError("La fecha de nacimiento es obligatoria.")
      setAlert({ type: "error", text: "Revisa la fecha de nacimiento." })
      focusFirstError()
      return
    }

    if (!isAdult(form.fecha_nacimiento)) {
      setFechaError("El paciente debe tener al menos 18 años.")
      setAlert({ type: "error", text: "Paciente menor de edad." })
      focusFirstError()
      return
    }

    setAlert({
      type: "success",
      text: "Validación correcta. Guardando paciente...",
    })

    setTimeout(() => {
      onSubmit?.(form)
    }, 300)
  }

  /* ============================================================================
     =============================== RENDER =====================================
     ============================================================================ */

  return (
    <form onSubmit={submit} className="space-y-4">
      {/* ALERTA GLOBAL */}
      {alert && (
        <div
          role="alert"
          className={`p-3 rounded-xl border text-sm ${
            alert.type === "error"
              ? "bg-red-100 border-red-300 text-red-700"
              : "bg-emerald-100 border-emerald-300 text-emerald-700"
          } animate-fadeIn`}
        >
          {alert.text}
        </div>
      )}

      {/* NOMBRES Y APELLIDOS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Nombres */}
        <div>
          <label className="label">Nombres</label>
          <input
            name="nombres"
            ref={nombresRef}
            className={`input rounded-xl bg-gray-50 ${
              nameError ? "border-red-500" : ""
            }`}
            value={form.nombres}
            onChange={handle}
            onBlur={blurNombres}
          />
          {nameError && (
            <p className="text-xs text-red-600 mt-1">{nameError}</p>
          )}
        </div>

        {/* Apellidos */}
        <div>
          <label className="label">Apellidos</label>
          <input
            name="apellidos"
            ref={apellidosRef}
            className={`input rounded-xl bg-gray-50 ${
              lastNameError ? "border-red-500" : ""
            }`}
            value={form.apellidos}
            onChange={handle}
            onBlur={blurApellidos}
          />
          {lastNameError && (
            <p className="text-xs text-red-600 mt-1">{lastNameError}</p>
          )}
        </div>
      </div>

      {/* RUT + TELÉFONO */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* RUT */}
        <div>
          <label className="label">Documento (RUT)</label>
          <input
            name="documento"
            className={`input rounded-xl bg-gray-50 ${
              rutError
                ? "border-red-500"
                : rutOk
                ? "border-emerald-500"
                : ""
            }`}
            placeholder="12.345.678-9"
            value={form.documento}
            onChange={handle}
            onBlur={blurRut}
            ref={documentoRef}
          />

          {rutError && (
            <p className="text-xs text-red-600 mt-1">{rutError}</p>
          )}
          {rutOk && (
            <p className="text-xs text-emerald-600 mt-1">✓ RUT válido</p>
          )}
        </div>

        {/* TELÉFONO */}
        <div>
          <label className="label">Teléfono</label>
          <input
            name="telefono"
            className={`input rounded-xl bg-gray-50 ${
              phoneError ? "border-red-500" : ""
            }`}
            placeholder="+56 9 1234 5678"
            value={form.telefono}
            onChange={handle}
            onBlur={blurPhone}
            ref={telefonoRef}
          />
          {phoneError && (
            <p className="text-xs text-red-600 mt-1">{phoneError}</p>
          )}
        </div>
      </div>

      {/* EMAIL */}
      <div>
        <label className="label">Email</label>
        <input
          name="email"
          type="email"
          className={`input rounded-xl bg-gray-50 ${
            emailError ? "border-red-500" : ""
          }`}
          placeholder="correo@ejemplo.cl"
          value={form.email}
          onChange={handle}
          onBlur={blurEmail}
          ref={emailRef}
        />
        {emailError && (
          <p className="text-xs text-red-600 mt-1">{emailError}</p>
        )}
      </div>

      {/* FECHA NACIMIENTO */}
      <div>
        <label className="label">Fecha de nacimiento</label>
        <input
          name="fecha_nacimiento"
          type="date"
          className={`input rounded-xl bg-gray-50 ${
            fechaError ? "border-red-500" : ""
          }`}
          value={form.fecha_nacimiento}
          onChange={handle}
          onBlur={blurFecha}
          max={maxFecha}
          ref={fechaRef}
        />
        {fechaError && (
          <p className="text-xs text-red-600 mt-1">{fechaError}</p>
        )}
      </div>

      {/* BOTONES */}
      <div className="flex justify-end gap-3 pt-3">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-xl bg-gray-200 text-gray-700 hover:bg-gray-300"
        >
          Cancelar
        </button>

        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-sky-600 text-white hover:bg-sky-700 shadow"
        >
          Guardar
        </button>
      </div>
    </form>
  )
}
