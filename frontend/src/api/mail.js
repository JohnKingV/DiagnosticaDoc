import { api } from './client'

export async function sendMail(payload) {
  // payload: { asunto, mensaje, emails: [] }
  const { data } = await api.post('/mail/send', payload)
  return data
}

export async function sendMailForm(formData) {
  // formData: instance of FormData with fields: asunto, mensaje, emails_json, attachments[] optional
  const { data } = await api.post('/mail/send-form', formData)
  return data
}

export default { sendMail, sendMailForm }
