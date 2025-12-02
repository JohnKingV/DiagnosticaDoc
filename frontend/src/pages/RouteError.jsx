import { useRouteError, isRouteErrorResponse, Link } from "react-router-dom"

export default function RouteError() {
  const error = useRouteError()
  const status = isRouteErrorResponse(error) ? error.status : 500
  const message = isRouteErrorResponse(error)
    ? error.statusText
    : (error && error.message) || "Error inesperado"

  return (
    <div className="min-h-dvh grid place-items-center p-6 text-center">
      <div>
        <h1 className="text-2xl font-semibold mb-2">Ups… {status}</h1>
        <p className="text-gray-600 mb-4">{message}</p>
        <Link className="underline text-blue-600" to="/">Volver al inicio</Link>
      </div>
    </div>
  )
}
