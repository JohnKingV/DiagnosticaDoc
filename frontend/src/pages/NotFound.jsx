// src/pages/NotFound.jsx
import { Link } from "react-router-dom"

export default function NotFound() {
  return (
    <div className="min-h-dvh grid place-items-center p-6 text-center">
      <div>
        <h1 className="text-2xl font-semibold mb-2">404 — Página no encontrada</h1>
        <p className="text-gray-600 mb-4">La ruta que buscas no existe.</p>
        <Link className="underline text-blue-600" to="/">Volver al inicio</Link>
      </div>
    </div>
  )
}
