import { useEffect, useState } from 'react'

function inferType(msg){
	if(!msg) return 'info'
	try{
		if(typeof msg === 'object' && msg.type) return msg.type
		const text = typeof msg === 'string' ? msg.trim().toLowerCase() : String(msg)
		if(text.startsWith('✓') || text.includes('✓') || text.startsWith('success') || text.includes('exito') || text.includes('éxito')) return 'success'
		if(text.startsWith('error') || text.includes('error:') || text.includes('fail') || text.includes('fallo')) return 'error'
	}catch(e){ }
	return 'info'
}

export function Toast({ message, onClose, ms = 3500, type: propType, children }){
	const [open, setOpen] = useState(Boolean(message))

	useEffect(()=>{
		if(!message) return
		setOpen(true)
		const t = setTimeout(()=>{ setOpen(false); onClose?.() }, ms)
		return ()=>clearTimeout(t)
	},[message, ms, onClose])

	if(!open) return null

	// Support message as string or object { text, type }, or children, or explicit prop `type`
	const raw = message ?? (typeof children !== 'undefined' ? children : '')
	const inferred = inferType(raw)
	const type = propType || (typeof raw === 'object' && raw !== null && raw.type) || inferred
	const text = typeof raw === 'object' && raw !== null && raw.text ? raw.text : raw

	const base = 'fixed bottom-4 right-4 px-4 py-2 rounded-xl shadow-lg text-sm'
	const styles = {
		success: 'bg-emerald-600 text-white',
		error: 'bg-red-600 text-white',
		info: 'bg-black/80 text-white'
	}

	return (
		<div className={`${base} ${styles[type] || styles.info}`} role="status" aria-live="polite">
			{text}
		</div>
	)
}