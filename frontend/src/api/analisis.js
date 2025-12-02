// frontend/src/api/analisis.js
import api, { parseApiError } from './client'

const ACCEPTED_TYPES = ['image/jpeg', 'image/png']
const MAX_MB = 25

function assertFileOk(file) {
  if (!file) throw new Error('Selecciona un archivo de imagen')
  if (!ACCEPTED_TYPES.includes(file.type)) {
    throw new Error('Formato no soportado. Sube JPG o PNG')
  }
  if (file.size > MAX_MB * 1024 * 1024) {
    throw new Error(`El archivo supera ${MAX_MB}MB`)
  }
}

export async function predictXRay(file, onProgress) {
  assertFileOk(file)

  const form = new FormData()
  form.append('file', file, file.name)

  const cfg = {
    timeout: 90000,
    onUploadProgress: (evt) => {
      if (onProgress && evt.total) {
        const pct = Math.round((evt.loaded / evt.total) * 100)
        onProgress(pct)
      }
    },
  }

  try {
    //  volvemos a /predict
    const { data } = await api.post('/predict', form, cfg)
    return normalizeResult(data)
  } catch (err) {
    const status = err?.response?.status
    if (status === 422) {
      try {
        const { data } = await api.post('/predict_flex', form, cfg)
        return normalizeResult(data)
      } catch (err2) {
        throw new Error(parseApiError(err2))
      }
    }
    throw new Error(parseApiError(err))
  }
}

function normalizeResult(data) {
  const normal = typeof data?.normal === 'number' ? data.normal : 0
  const tuberculosis = typeof data?.tuberculosis === 'number' ? data.tuberculosis : 0
  const predictions =
    Array.isArray(data?.predictions)
      ? data.predictions
      : [
          { label: 'Normal', score: normal },
          { label: 'Tuberculosis', score: tuberculosis },
        ]
  return { normal, tuberculosis, predictions, raw: data }
}

export default { predictXRay }
