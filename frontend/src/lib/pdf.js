// frontend/src/lib/pdf.js
import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"

// ===============================
// Helpers
// ===============================
function formatDate(value) {
  if (!value) return "-"
  try {
    const d = new Date(value)
    if (Number.isNaN(d.getTime())) return String(value)
    const dd = String(d.getDate()).padStart(2, "0")
    const mm = String(d.getMonth() + 1).padStart(2, "0")
    const yyyy = d.getFullYear()
    return `${dd}-${mm}-${yyyy}`
  } catch {
    return String(value)
  }
}

function safe(value) {
  if (value === null || value === undefined || value === "") return "-"
  return String(value)
}

// Edad desde fecha nacimiento
function calcularEdadPorFechaNacimiento(fechaNacimiento) {
  if (!fechaNacimiento) return null
  try {
    const nacimiento = new Date(fechaNacimiento)
    if (Number.isNaN(nacimiento.getTime())) return null

    const hoy = new Date()
    let edad = hoy.getFullYear() - nacimiento.getFullYear()
    const mes = hoy.getMonth() - nacimiento.getMonth()

    if (mes < 0 || (mes === 0 && hoy.getDate() < nacimiento.getDate())) {
      edad--
    }

    return edad >= 0 ? edad : null
  } catch {
    return null
  }
}

function sectionTitle(doc, text, x, y) {
  doc.setFont("helvetica", "bold")
  doc.setFontSize(12)
  doc.setTextColor(31, 41, 55)
  doc.text(text, x, y)
  doc.setDrawColor(148, 163, 184)
  doc.setLineWidth(0.4)
  doc.line(x, y + 1.5, 195, y + 1.5)
}

function addFooter(doc, sistemaNombre = "DiagnosticaDoc") {
  const pageCount = doc.getNumberOfPages()
  const fechaStr = formatDate(new Date().toISOString())

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    doc.setFontSize(8)
    doc.setTextColor(148, 163, 184)

    doc.text(`${sistemaNombre} · ${fechaStr}`, 15, 290)

    const label = `Página ${i} de ${pageCount}`
    const pageWidth = doc.internal.pageSize.getWidth()
    const tw = doc.getTextWidth(label)
    doc.text(label, pageWidth - 15 - tw, 290)
  }
}

// ===============================
// GENERAR PDF 100% COMPATIBLE
// ===============================
export async function descargarInformePDF(payload, nombreArchivo = "informe.pdf") {
  const doc = new jsPDF("p", "mm", "a4")
  const marginX = 15
  const sistemaNombre = "DiagnosticaDoc"

  // ------------------------------
  // HEADER
  // ------------------------------
  doc.setFillColor(15, 118, 110)
  doc.rect(0, 0, 210, 30, "F")

  doc.setTextColor(255, 255, 255)
  doc.setFont("helvetica", "bold")
  doc.setFontSize(16)
  doc.text("Informe Clínico – DiagnosticaDoc", 15, 18)

  doc.setFontSize(10)
  doc.text(sistemaNombre, 15, 25)

  let y = 40

  // ------------------------------
  // DATOS PACIENTE
  // ------------------------------
  const p = payload.paciente || {}
  const edad = calcularEdadPorFechaNacimiento(p.fecha_nacimiento)

  sectionTitle(doc, "Datos del paciente", marginX, y)
  y += 10

  doc.setFont("helvetica", "normal")
  doc.setFontSize(10)
  doc.setTextColor(55, 65, 81)

  doc.text(`Nombre completo: ${safe(p.nombre_completo)}`, marginX, y); y+=6
  doc.text(`Documento / RUT: ${safe(p.documento)}`, marginX, y); y+=6
  doc.text(`Fecha nacimiento: ${formatDate(p.fecha_nacimiento)}`, marginX, y); y+=6
  doc.text(`Edad: ${edad != null ? edad + " años" : "-"}`, marginX, y); y+=6
  doc.text(`Teléfono: ${safe(p.telefono)}`, marginX, y); y+=6
  doc.text(`Email: ${safe(p.email)}`, marginX, y); y+=10

  // ------------------------------
  // DATOS ESTUDIO + MÉDICO
  // ------------------------------
  const e = payload.estudio || {}
  const m = payload.medico || {}

  sectionTitle(doc, "Datos del estudio y profesional", marginX, y)
  y += 10

  doc.text(`ID Estudio: ${safe(e.id)}`, marginX, y); y+=6
  doc.text(`Título: ${safe(e.titulo)}`, marginX, y); y+=6
  doc.text(`Fecha del estudio: ${formatDate(e.creado_en)}`, marginX, y); y+=6
  doc.text(`Estado: ${safe(e.estado)}`, marginX, y); y+=10

  doc.text(`Médico informante: ${safe(m.nombre)}`, marginX, y); y+=6
  doc.text(`Especialidad: ${safe(m.especialidad)}`, marginX, y); y+=6
  doc.text(`Registro: ${safe(m.registro_colegio)}`, marginX, y); y+=12

  // ------------------------------
  // RESULTADO IA
  // ------------------------------
  const ia = payload.ia || {}

  sectionTitle(doc, "Análisis automático (IA)", marginX, y)
  y += 10

  doc.setFont("helvetica", "bold")
  doc.setTextColor(15,118,110)
  doc.text(`Resultado IA: ${safe(ia.resumen)}`, marginX, y); 
  y += 8

  doc.setFont("helvetica", "normal")
  doc.setTextColor(55,65,81)

  doc.text(`Probabilidad normal: ${safe(ia.normalPct)}%`, marginX, y); y+=6
  doc.text(`Probabilidad TB: ${safe(ia.tbPct)}%`, marginX, y); y+=10

  // ------------------------------
  // TABLAS (si existe raw IA)
  // ------------------------------
  if (ia.raw) {
    autoTable(doc, {
      head: [["Clase", "Probabilidad"]],
      body: [
        ["Normal", (ia.normalPct ?? "-") + "%"],
        ["Tuberculosis", (ia.tbPct ?? "-") + "%"]
      ],
      startY: y,
      margin: { left: marginX, right: 15 },
      headStyles: { fillColor: [15,118,110], textColor: [255,255,255] },
      styles: { fontSize: 9 }
    })

    y = doc.lastAutoTable.finalY + 10
  }

  // ------------------------------
  // OBSERVACIONES MÉDICAS
  // ------------------------------
  const info = payload.informe || {}

  sectionTitle(doc, "Observaciones del profesional", marginX, y)
  y += 10

  const obs = info.observaciones || "Sin observaciones registradas."
  const obsLines = doc.splitTextToSize(obs, 180)
  doc.text(obsLines, marginX, y)
  y += obsLines.length * 5 + 10

  // ------------------------------
  // FOOTER + GUARDAR
  // ------------------------------
  addFooter(doc, sistemaNombre)
  doc.save(nombreArchivo)
}
