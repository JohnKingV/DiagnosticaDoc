from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, EmailStr
from typing import List, Optional
import logging

from email.message import EmailMessage
from fastapi import Form, File, UploadFile
import json
import mimetypes

from app.core import mailer
from app.deps import get_current_user_optional
from app.models import Usuario

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/mail", tags=["mail"])


class MailSend(BaseModel):
    asunto: str
    mensaje: str
    emails: List[EmailStr]
    # opcionales: pueden venir desde el frontend si no hay auth
    sender_name: Optional[str] = None
    sender_email: Optional[EmailStr] = None


@router.post("/send")
def send_mail(payload: MailSend, user: Optional[Usuario] = Depends(get_current_user_optional)):
    try:
        if not payload.emails:
            raise HTTPException(status_code=400, detail="No hay destinatarios")

        # Construimos un EmailMessage simple (texto plano + HTML básico)
        msg = EmailMessage()

        # Determinar remitente: preferir usuario autenticado, luego payload, luego FROM_EMAIL por defecto
        sender_display = None
        sender_addr = None
        if user:
            sender_display = user.full_name or (getattr(user, 'nombre_completo', None) if hasattr(user, 'nombre_completo') else None)
            sender_addr = user.email
        if not sender_addr and payload.sender_email:
            sender_addr = str(payload.sender_email)
        if not sender_display and payload.sender_name:
            sender_display = payload.sender_name

        if sender_addr and sender_display:
            msg["From"] = f"{sender_display} <{sender_addr}>"
        elif sender_addr:
            msg["From"] = sender_addr
        else:
            msg["From"] = mailer.FROM_EMAIL

        msg["Subject"] = payload.asunto
        # Ponemos un To de respaldo (no revela la lista completa)
        msg["To"] = str(payload.emails[0]) if payload.emails else mailer.FROM_EMAIL

        # Añadimos información del remitente en el cuerpo para claridad
        sender_info_text = ""
        if sender_display or sender_addr:
            sender_info_text = "Enviado por: " + (
                f"{sender_display} <{sender_addr}>" if sender_display and sender_addr else (sender_addr or sender_display)
            ) + "\n\n"

        text = sender_info_text + payload.mensaje
        html = (
            f"<div style='font-family:Arial,Helvetica,sans-serif;line-height:1.6'>"
            f"<p><strong>Enviado por:</strong> { (sender_display + ' &lt;' + sender_addr + '&gt;') if (sender_display and sender_addr) else (sender_addr or sender_display or '') }</p>"
            f"<hr/>"
            f"<div>{payload.mensaje}</div>"
            f"</div>"
        )
        msg.set_content(text)
        msg.add_alternative(html, subtype="html")

        # Usamos BCC para enviar a la lista completa sin exponer todos los correos en el header "To"
        mailer.send_email(msg, bcc=[str(e) for e in payload.emails])
        return {"sent": True, "count": len(payload.emails)}

    except HTTPException:
        # Re-lanzar HTTPException tal cual (p. ej. 400)
        raise
    except Exception as e:
        logger.exception("Error en /mail/send: %s", e)
        # Devolver un HTTP 500 con detalle para facilitar depuración desde el frontend
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/send-form")
async def send_mail_form(
    asunto: str = Form(...),
    mensaje: str = Form(...),
    emails_json: str = Form(...),
    attachments: Optional[List[UploadFile]] = File(None),
    sender_name: Optional[str] = Form(None),
    sender_email: Optional[EmailStr] = Form(None),
    user: Optional[Usuario] = Depends(get_current_user_optional),
):
    """Endpoint multipart/form-data para enviar correos con adjuntos."""
    try:
        # parse emails_json (expecting JSON array)
        try:
            emails = json.loads(emails_json) if emails_json else []
            if not isinstance(emails, list):
                emails = [emails]
        except Exception:
            # fallback: split by commas
            emails = [e.strip() for e in (emails_json or '').split(',') if e.strip()]

        if not emails:
            raise HTTPException(status_code=400, detail="No hay destinatarios")

        # Construir mensaje
        msg = EmailMessage()

        # remitente
        sender_display = None
        sender_addr = None
        if user:
            sender_display = user.full_name or (getattr(user, 'nombre_completo', None) if hasattr(user, 'nombre_completo') else None)
            sender_addr = user.email
        if not sender_addr and sender_email:
            sender_addr = str(sender_email)
        if not sender_display and sender_name:
            sender_display = sender_name

        if sender_addr and sender_display:
            msg["From"] = f"{sender_display} <{sender_addr}>"
        elif sender_addr:
            msg["From"] = sender_addr
        else:
            msg["From"] = mailer.FROM_EMAIL

        msg["Subject"] = asunto
        msg["To"] = str(emails[0]) if emails else mailer.FROM_EMAIL

        # cuerpo con info remitente
        sender_info_text = ""
        if sender_display or sender_addr:
            sender_info_text = "Enviado por: " + (
                f"{sender_display} <{sender_addr}>" if sender_display and sender_addr else (sender_addr or sender_display)
            ) + "\n\n"

        text = sender_info_text + mensaje
        html = (
            f"<div style='font-family:Arial,Helvetica,sans-serif;line-height:1.6'>"
            f"<p><strong>Enviado por:</strong> { (sender_display + ' &lt;' + sender_addr + '&gt;') if (sender_display and sender_addr) else (sender_addr or sender_display or '') }</p>"
            f"<hr/>"
            f"<div>{mensaje}</div>"
            f"</div>"
        )
        msg.set_content(text)
        msg.add_alternative(html, subtype="html")

        # attachments
        if attachments:
            for f in attachments:
                try:
                    content = await f.read()
                    ctype, _ = mimetypes.guess_type(f.filename)
                    if ctype and '/' in ctype:
                        maintype, subtype = ctype.split('/', 1)
                    else:
                        maintype, subtype = 'application', 'octet-stream'
                    msg.add_attachment(content, maintype=maintype, subtype=subtype, filename=f.filename)
                except Exception:
                    logger.exception("Error leyendo adjunto %s", f.filename)

        mailer.send_email(msg, bcc=[str(e) for e in emails])
        return {"sent": True, "count": len(emails)}

    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Error en /mail/send-form: %s", e)
        raise HTTPException(status_code=500, detail=str(e))
