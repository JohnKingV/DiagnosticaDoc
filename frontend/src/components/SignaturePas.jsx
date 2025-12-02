// components/SignaturePad.jsx

import SignatureCanvas from "react-signature-canvas"
import { useRef } from "react"

export default function SignaturePad({
  onChange,            // (dataUrl: string | null) => void
  color = "black",     // color del lápiz
  altura = 160,        // alto del canvas en px
  clase = "",          // clases extra de Tailwind
}) {
  const ref = useRef(null)

  const manejarFinTrazo = () => {
    const pngDataUrl = ref.current?.toDataURL("image/png")
    onChange?.(pngDataUrl)
  }

  const limpiar = () => {
    ref.current?.clear()
    onChange?.(null)
  }

  return (
    <div className={`border rounded-xl p-2 bg-white ${clase}`}>
      <SignatureCanvas
        ref={ref}
        penColor={color}
        onEnd={manejarFinTrazo}
        canvasProps={{ className: "w-full", style: { height: altura } }}
      />
      <div className="flex gap-2 mt-2">
        <button
          type="button"
          className="px-3 py-1.5 rounded-lg border hover:bg-gray-50 text-sm"
          onClick={limpiar}
          aria-label="Limpiar firma"
        >
          Limpiar
        </button>
      </div>
    </div>
  )
}
