// src/pages/LandingPage.jsx
import { Link } from "react-router-dom"
import { useAuth } from "../auth/AuthContext"

/* ====== Tokens de color (se inyectan en :root) ====== */
function DXTheme() {
  return (
    <style>{`
      :root{
        --dx-primary-700:#0B6AA3; /* azul principal botones/títulos */
        --dx-primary-800:#075985; /* hover más oscuro */
        --dx-accent:#0EA5E9;      /* cian acento (CTA gradient) */
        --dx-grad-start:#EAF4FF;  /* fondo hero arriba */
        --dx-grad-end:#FFFFFF;    /* fondo hero abajo */
        --dx-border:#CFE8FF;      /* borde suave tarjetas */
        --dx-text:#0f172a;        /* texto principal */
      }
    `}</style>
  )
}

/* ---------- Helpers UI ---------- */
function Section({ id, className = "", children }) {
  return (
    <section
      id={id}
      className={"max-w-7xl mx-auto px-4 sm:px-6 " + className}
    >
      {children}
    </section>
  )
}

function Stat({ value, label }) {
  return (
    <div className="text-center">
      <div className="text-3xl sm:text-4xl font-extrabold text-[var(--dx-primary-700)]">
        {value}
      </div>
      <div className="mt-1 text-sm text-slate-600">{label}</div>
    </div>
  )
}

function FeatureCard({ title, desc, icon }) {
  return (
    <div className="rounded-2xl border border-[var(--dx-border)] bg-white/70 backdrop-blur p-5 shadow-sm hover:shadow-md transition">
      <div className="w-11 h-11 rounded-xl bg-[color-mix(in_srgb,var(--dx-grad-start) 60%,#ffffff)] flex items-center justify-center mb-3 text-[var(--dx-primary-700)]">
        {icon}
      </div>
      <h4 className="font-semibold text-slate-900">{title}</h4>
      <p className="text-sm text-slate-600 mt-1">{desc}</p>
    </div>
  )
}

/* ---------- HERO ---------- */
function HeroDiagnostica() {
  const { user } = useAuth()

  return (
    <div
      className="relative overflow-hidden rounded-[28px]
                    bg-gradient-to-b from-[var(--dx-grad-start)] to-[var(--dx-grad-end)]
                    border border-[var(--dx-border)] px-6 sm:px-10 py-10 sm:py-14"
    >
      {/* Glows */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[color-mix(in_srgb,var(--dx-grad-start) 70%,#93c5fd)]/60 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-28 -right-16 h-72 w-72 rounded-full bg-[color-mix(in_srgb,#a5f3fc 60%,#ffffff)]/60 blur-3xl"
      />

      <div className="grid lg:grid-cols-2 gap-10 items-center relative">
        {/* Copy + CTAs + Stats */}
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--dx-border)] bg-white/80 px-3 py-1 text-xs text-slate-600 shadow-sm">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
            IA que acompaña tu decisión clínica
          </div>

          <h1 className="mt-4 text-[40px] leading-tight sm:text-5xl font-extrabold tracking-tight text-slate-900">
            Diagnóstica
            <span className="text-[var(--dx-primary-700)]">Doc</span>
          </h1>

          <p className="mt-4 text-[15.5px] sm:text-lg text-slate-700 max-w-xl">
            Plataforma para organizar pacientes, estudios e informes, con apoyo
            de inteligencia artificial para analizar radiografías de tórax de
            forma sencilla, segura y rápida.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to={user ? "/login" : "/login"}
              className="inline-flex items-center justify-center rounded-xl
                         bg-[var(--dx-primary-700)] hover:bg-[var(--dx-primary-800)]
                         px-4 py-2.5 text-white font-medium shadow-sm"
            >
              {user ? "Entrar a la plataforma" : "Ingresar"}
            </Link>
            <Link
              to="/analisis"
              className="inline-flex items-center justify-center rounded-xl
                         border border-[var(--dx-border)] bg-white/90
                         px-4 py-2.5 text-[var(--dx-primary-700)] font-medium hover:bg-slate-50"
            >
              Probar análisis de RX
            </Link>
          </div>

          {/* Stats */}
          <div className="mt-7 grid grid-cols-3 max-w-md gap-4">
            <Stat value="24/7" label="Disponible para tu equipo" />
            <Stat value="+1.000" label="Estudios gestionados en pruebas" />
            <Stat value="Segundos" label="Para tener un analisis listo" />
          </div>
        </div>

        {/* Derecha: imagen + burbuja */}
        <div className="relative min-h-[360px] sm:min-h-[420px]">
          {/* Burbuja con “cola” */}
          <div className="absolute left-0 top-[44%] -translate-y-1/2 rounded-2xl border border-[var(--dx-border)] bg-white/90 backdrop-blur px-4 py-3 shadow-sm">
            <p className="text-[13px] leading-snug text-slate-700">
              <span className="font-semibold">Pensada para equipos reales</span>
              <br />
              Clínicas, centros de imagen y consultas.
            </p>
            <span
              aria-hidden
              className="absolute -left-2 top-1/2 -translate-y-1/2 h-3 w-3 rotate-45 bg-white border-l border-t border-[var(--dx-border)]"
            />
          </div>

          {/* Imagen */}
          <picture className="absolute bottom-0 right-4 w-[70%] max-w-[420px] drop-shadow-md select-none">
            <source srcSet="src/img/doctores.png" type="image/png" />
            <img
              src="src/img/doctores.png"
              alt="Profesionales de salud revisando estudios"
              className="w-full h-auto object-contain"
              draggable="false"
              loading="eager"
              decoding="async"
            />
          </picture>
        </div>
      </div>
    </div>
  )
}

/* ========= SECCIÓN: ¿Por qué elegirnos? + Seguridad ========= */
function WhyChooseSecure() {
  return (
    <div className="relative overflow-hidden rounded-[28px] border border-[var(--dx-border)] bg-white/70 backdrop-blur px-6 sm:px-10 py-10 sm:py-12">
      <div className="grid lg:grid-cols-[0.7fr_1.3fr] gap-10 items-center">
        {/* Ilustración */}
        <div className="relative order-first lg:order-none">
          <picture>
            <source srcSet="src/img/seguridad.png" type="image/png" />
            <img
              src="src/img/seguridad.png"
              alt="Profesional revisando información de manera segura"
              className="w-full max-w-[520px] mx-auto drop-shadow-md select-none"
              loading="lazy"
              decoding="async"
              draggable="false"
            />
          </picture>
        </div>

        {/* Texto */}
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Beneficios para
            <span className="text-[var(--dx-primary-700)]"> tu equipo clínico</span>
          </h2>
          <p className="mt-2 text-slate-600">
            Centraliza en un solo lugar la información de tus pacientes,
            radiografías e informes para reducir el trabajo manual y evitar
            errores.
          </p>

          <div className="mt-6 grid sm:grid-cols-2 gap-4">
            <Benefit
              title="Interfaz intuitiva"
              desc="Flujos claros y simples para el día a día en consulta."
            />
            <Benefit
              title="Trabajo más ordenado"
              desc="Estudios, informes y agenda organizados por paciente."
            />
            <Benefit
              title="Historial completo"
              desc="Acceso rápido a informes anteriores y evolución del paciente."
            />
            <Benefit
              title="Perfiles de usuario"
              desc="Cada persona ve solo lo que necesita según su rol."
            />
          </div>

          <div
            className="mt-8 rounded-2xl border border-[var(--dx-border)]
                          bg-gradient-to-br from-[var(--dx-grad-start)]/70 to-white/70 p-5"
          >
            <h3 className="font-semibold text-slate-900 mb-3">Seguridad</h3>
            <ul className="space-y-2 text-slate-700">
              <SecureItem>
                Datos protegidos mientras navegas, para que la información no
                viaje “en claro”.
              </SecureItem>
              <SecureItem>
                Inicio de sesión con credenciales seguras y cierre automático de
                sesión tras inactividad.
              </SecureItem>
              <SecureItem>
                Copias de seguridad periódicas para no perder información
                importante.
              </SecureItem>
              <SecureItem>
                Registro de actividad para saber quién hizo qué y cuándo.
              </SecureItem>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

function Benefit({ title, desc }) {
  return (
    <div className="flex gap-3 rounded-xl border border-[var(--dx-border)] bg-white/70 p-4">
      <svg
        viewBox="0 0 24 24"
        className="w-6 h-6 text-[var(--dx-primary-700)] shrink-0"
        aria-hidden
      >
        <path
          fill="currentColor"
          d="M12 2l7 3v6c0 5-3.5 9.5-7 11-3.5-1.5-7-6-7-11V5l7-3z"
        />
        <path
          fill="white"
          d="M10.5 12.2l-1.7-1.7-1.1 1.1 2.8 2.8 5-5-1.1-1.1z"
        />
      </svg>
      <div>
        <h4 className="font-semibold text-slate-900">{title}</h4>
        <p className="text-sm text-slate-600">{desc}</p>
      </div>
    </div>
  )
}

function SecureItem({ children }) {
  return (
    <li className="flex items-start gap-2">
      <svg
        viewBox="0 0 24 24"
        className="w-5 h-5 text-emerald-600 mt-0.5"
        aria-hidden
      >
        <path
          fill="currentColor"
          d="M9 16.2l-3.2-3.2-1.1 1.1L9 18.5l10-10-1.1-1.1z"
        />
      </svg>
      <span>{children}</span>
    </li>
  )
}

/* ========= SECCIÓN: Cómo funciona (4 pasos, SOLO MÉDICOS) ========= */
function HowItWorksSection() {
  return (
    <div
      className="relative overflow-hidden rounded-[28px] border border-[var(--dx-border)]
                 bg-gradient-to-br from-[var(--dx-grad-start)]/60 to-white/70
                 px-6 sm:px-10 py-10 sm:py-12"
      role="region"
      aria-labelledby="how-title"
    >
      <header className="max-w-2xl">
        <h2
          id="how-title"
          className="text-2xl sm:text-3xl font-bold text-slate-900"
        >
          ¿Cómo <span className="text-[var(--dx-primary-700)]">funciona</span>?
        </h2>
        <p className="mt-2 text-slate-600">
          Sube la radiografía, completa los datos del paciente y genera un
          informe apoyado por IA sin perder el control clínico.
        </p>
      </header>

      {/* Pasos */}
      <ol className="mt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StepCard
          title="1. Carga del estudio"
          desc="Sube la radiografía desde tu computador o dispositivo en pocos clics."
        >
          <UploadIcon />
        </StepCard>

        <StepCard
          title="2. Datos del paciente"
          desc="Asocia el examen al paciente y registra el motivo de la solicitud."
        >
          <FormIcon />
        </StepCard>

        <StepCard
          title="3. Apoyo por IA"
          desc="Obtén sugerencias automáticas sobre posibles hallazgos en la imagen."
        >
          <AiIcon />
        </StepCard>

        <StepCard
          title="4. Informe final"
          desc="Redacta tus conclusiones, ajusta el informe y márcalo como listo."
        >
          <ReportIcon />
        </StepCard>
      </ol>

      {/* CTA */}
      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          to="/analisis"
          className="inline-flex items-center justify-center rounded-xl
                     bg-[var(--dx-primary-700)] hover:bg-[var(--dx-primary-800)]
                     text-white font-medium px-5 py-3 shadow-sm"
        >
          Probar el flujo completo
        </Link>
        <Link
          to="/terminos"
          className="inline-flex items-center justify-center rounded-xl
                     border border-[var(--dx-border)] bg-white/90
                     text-[var(--dx-primary-700)] font-medium px-5 py-3 hover:bg-slate-50"
        >
          Ver información de privacidad
        </Link>
      </div>

      {/* Glow decorativo */}
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-20 -right-10 h-72 w-72
                      rounded-full bg-[color-mix(in_srgb,#a5f3fc 55%,#ffffff)]/70 blur-3xl"
      />
    </div>
  )
}

function StepCard({ title, desc, children }) {
  return (
    <li className="relative rounded-2xl border border-[var(--dx-border)] bg-white/80 backdrop-blur p-5 shadow-sm">
      <div
        className="w-11 h-11 rounded-xl bg-[color-mix(in_srgb,var(--dx-grad-start) 60%,#ffffff)]
                      flex items-center justify-center mb-3 text-[var(--dx-primary-700)]"
      >
        {children}
      </div>
      <h3 className="font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 text-sm text-slate-600">{desc}</p>
    </li>
  )
}

/* Iconos SVG inline */
function UploadIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6" aria-hidden>
      <path
        fill="currentColor"
        d="M5 20h14v-2H5v2Zm7-16l-5 5h3v4h4v-4h3l-5-5Z"
      />
    </svg>
  )
}
function FormIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6" aria-hidden>
      <path
        fill="currentColor"
        d="M6 2h9l5 5v13a2 2 0 0 1-2 2H6z"
      />
      <path
        fill="currentColor"
        d="M8 9h8v2H8zm0 4h6v2H8z"
      />
    </svg>
  )
}
function AiIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6" aria-hidden>
      <path
        fill="currentColor"
        d="M12 2a7 7 0 0 1 7 7v6a7 7 0 1 1-14 0V9a7 7 0 0 1 7-7z"
      />
      <path fill="#fff" d="M9 12h2v4H9zm4-2h2v6h-2z" />
    </svg>
  )
}
function ReportIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6" aria-hidden>
      <path
        fill="currentColor"
        d="M6 2h9l5 5v13a2 2 0 0 1-2 2H6z"
      />
      <path
        fill="currentColor"
        d="M8 14h8v2H8zM8 10h6v2H8z"
      />
      <path
        fill="currentColor"
        d="M15.5 4.5V8H19"
      />
    </svg>
  )
}

/* ========= SECCIÓN: Calendario de atención ========= */
function CalendarSection() {
  return (
    <div
      className="relative overflow-hidden rounded-[28px] border border-[var(--dx-border)]
                    bg-gradient-to-br from-white to-[var(--dx-grad-start)]/50 px-6 sm:px-10 py-10 sm:py-12"
    >
      <div className="grid lg:grid-cols-2 gap-10 items-center">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Calendario de{" "}
            <span className="text-[var(--dx-primary-700)]">atención</span>
          </h2>
          <p className="mt-2 text-slate-600 max-w-prose">
            Organiza turnos, bloqueos y disponibilidad en tiempo real. Los
            pacientes pueden agendar desde la web y recibir recordatorios para
            no olvidar su hora.
          </p>

          <ul className="mt-5 grid sm:grid-cols-2 gap-3">
            <LiIcon>Atención presencial y por videollamada.</LiIcon>
            <LiIcon>Recordatorios por correo o mensajería.</LiIcon>
            <LiIcon>Cambios de hora en pocos clics.</LiIcon>
            <LiIcon>Todo vinculado a la ficha del paciente.</LiIcon>
          </ul>

          <div className="mt-6 rounded-2xl border border-[var(--dx-border)] bg-white/85 p-5">
            <h3 className="font-semibold text-slate-900 mb-3">
              ¿Cómo agendan tus pacientes?
            </h3>
            <ol className="space-y-2 text-slate-700 list-decimal list-inside">
              <li>Eligen especialidad y profesional disponible.</li>
              <li>Seleccionan fecha y hora en el calendario.</li>
              <li>Confirman sus datos y motivo de consulta.</li>
              <li>Reciben confirmación y recordatorio automático.</li>
              <li>Acuden a la consulta o se conectan en línea.</li>
            </ol>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/horarios"
              className="inline-flex items-center justify-center rounded-xl
                         bg-[var(--dx-primary-700)] hover:bg-[var(--dx-primary-800)]
                         text-white font-medium px-5 py-3 shadow-sm"
            >
              Ver horarios
            </Link>
            <Link
              to="/agendar"
              className="inline-flex items-center justify-center rounded-xl
                         border border-[var(--dx-border)] bg-white/90
                         text-[var(--dx-primary-700)] font-medium px-5 py-3 hover:bg-slate-50"
            >
              Agendar cita
            </Link>
          </div>
        </div>

        {/* Ilustración calendario */}
        <div className="relative">
          <picture>
            <source srcSet="src/img/calendario.png" type="image/png" />
            <img
              src="src/img/calendario.png"
              alt="Calendario de atención de la plataforma"
              className="w-full max-w-[520px] mx-auto drop-shadow-md select-none"
              loading="lazy"
              decoding="async"
              draggable="false"
            />
          </picture>
        </div>
      </div>
    </div>
  )
}

function LiIcon({ children }) {
  return (
    <li className="flex items-start gap-2">
      <svg viewBox="0 0 24 24" className="w-5 h-5 text-emerald-600 mt-0.5">
        <path
          fill="currentColor"
          d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4Z"
        />
      </svg>
      <span className="text-slate-700">{children}</span>
    </li>
  )
}

/* ---------- Página completa ---------- */
export default function LandingPage() {
  const { user } = useAuth()
  const role = user?.role ? String(user.role).toLowerCase() : null
  const isMedico = role === "medico"

  return (
    <div className="min-h-screen bg-[color-mix(in_srgb,var(--dx-grad-start) 55%,#ffffff)]/60">
      <DXTheme />
      <Section className="pt-6 sm:pt-10">
        <HeroDiagnostica />
      </Section>

      {/* ¿Por qué DiagnósticaDoc? */}
      <Section className="py-10">
        <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 text-center">
          ¿Por qué{" "}
          <span className="text-[var(--dx-primary-700)]">DiagnósticaDoc</span>?
        </h2>
        <p className="mt-2 text-center text-slate-600 max-w-3xl mx-auto">
          Mantén tus estudios, informes y agenda clínica organizados en un solo
          lugar, con una interfaz pensada para tu rutina diaria.
        </p>

        {/* 3 features centrados */}
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-5xl mx-auto">
          <FeatureCard
            title="Informes claros"
            desc="Plantillas guiadas y estados del informe para mantener todo ordenado."
            icon={
              <svg viewBox="0 0 24 24" className="w-6 h-6">
                <path
                  fill="currentColor"
                  d="M6 2h9l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm8 1.5V8h4.5"
                />
                <path
                  fill="currentColor"
                  d="M8 13h8v2H8zm0-4h5v2H8zm0 8h8v2H8z"
                />
              </svg>
            }
          />
          <FeatureCard
            title="Apoyo en RX"
            desc="IA que sugiere hallazgos en radiografías de tórax para ayudarte a decidir."
            icon={
              <svg viewBox="0 0 24 24" className="w-6 h-6">
                <path
                  fill="currentColor"
                  d="M3 5h18v4H3zM3 11h18v8H3z"
                />
                <circle cx="8" cy="15" r="2" fill="currentColor" />
                <circle cx="16" cy="15" r="2" fill="currentColor" />
              </svg>
            }
          />
          <FeatureCard
            title="Accesos por perfil"
            desc="Admin, médico y paciente con accesos separados y controlados."
            icon={
              <svg viewBox="0 0 24 24" className="w-6 h-6">
                <path
                  fill="currentColor"
                  d="M12 1a7 7 0 0 1 7 7v3h-2V8a5 5 0 1 0-10 0v3H5V8a7 7 0 0 1 7-7Z"
                />
                <path
                  fill="currentColor"
                  d="M4 12h16v9H4z"
                />
              </svg>
            }
          />
        </div>
      </Section>

      {/* ¿Por qué elegirnos? + Seguridad */}
      <Section id="por-que-elegirnos" className="pb-6">
        <WhyChooseSecure />
      </Section>

      {/* SOLO MÉDICOS: Cómo funciona */}
      {isMedico && (
        <Section id="como-funciona" className="py-8">
          <HowItWorksSection />
        </Section>
      )}

      {/* Calendario de atención */}
      <Section id="calendario-atencion" className="py-8">
        <CalendarSection />
      </Section>

      {/* CTA final */}
      <Section className="py-12">
        <div
          className="rounded-3xl border border-[var(--dx-border)]
                        bg-gradient-to-tr from-[var(--dx-primary-700)] to-[var(--dx-accent)]
                        p-8 text-center text-white shadow-md"
        >
          <h3 className="text-2xl font-bold">¿Listo para usarla en tu día a día?</h3>
          <p className="mt-2 opacity-90">
            Crea tu cuenta o ingresa y prueba un ejemplo de análisis de
            radiografía de tórax con apoyo de IA.
          </p>
          <div className="mt-5 flex flex-wrap gap-3 justify-center">
            <Link
              to="/register"
              className="inline-flex rounded-xl bg-white px-4 py-2.5 text-[var(--dx-primary-700)] font-semibold shadow-sm hover:bg-white/90"
            >
              Crear cuenta
            </Link>
            <Link
              to="/analisis"
              className="inline-flex rounded-xl border border-white/60 px-4 py-2.5 font-medium hover:bg-white/10"
            >
              Probar análisis de RX
            </Link>
          </div>
        </div>
      </Section>

      {/* Footer */}
      <footer className="mt-10 border-t border-[var(--dx-border)] bg-white/70">
        <Section className="py-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="/logo-dx.svg" alt="DiagnósticaDoc" className="h-8" />
            <span className="text-sm text-slate-600">
              © {new Date().getFullYear()} DiagnósticaDoc
            </span>
          </div>
        </Section>
      </footer>
    </div>
  )
}
