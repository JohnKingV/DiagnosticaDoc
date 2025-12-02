// src/components/PdfButton.jsx
import React, { useState } from "react"
import { descargarInformePDF } from "../lib/pdf"

export default function PdfButton({
  payload,
  nombreArchivo = "informe_diagnostico.pdf",
  className = "",
  size = "sm",          // "sm" | "md"
  variant = "outline",  // "outline" | "solid"
}) {
  const [busy, setBusy] = useState(false)

  const onClick = async () => {
    if (busy) return

    // ✔ Validación suave: avisar si no viene payload, pero NO bloquear el botón
    if (!payload) {
      console.error("No se recibió payload para generar PDF.")
      alert("⚠ No hay datos para generar el PDF.")
      return
    }

    setBusy(true)
    try {
      await descargarInformePDF(payload, nombreArchivo)
    } catch (err) {
      console.error("Error generando PDF:", err)
      alert("⚠ Error generando el PDF.")
    } finally {
      setBusy(false)
    }
  }

  const base =
    "inline-flex items-center gap-1 rounded-full border text-[11px] font-medium transition disabled:opacity-60 disabled:cursor-not-allowed"

  const sizeClass =
    size === "md" ? "px-4 py-2 text-sm rounded-xl" : "px-3 py-1"

  const variantClass =
    variant === "solid"
      ? "bg-sky-600 text-white border-sky-600 hover:bg-sky-700"
      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy} // ✔ ahora solo se deshabilita mientras genera el PDF
      className={`${base} ${sizeClass} ${variantClass} ${className}`}
    >
      <span aria-hidden="true">📄</span>
      <span>{busy ? "Generando PDF..." : "Descargar informe en PDF"}</span>
    </button>
  )
}
