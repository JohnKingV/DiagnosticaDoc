import React from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useLocation } from 'react-router-dom'

export default function RouteTransition({ children, enabled = true }) {
  const location = useLocation()
  const prefersReduced = useReducedMotion()

  const disabled = !enabled || prefersReduced

  const initial = disabled ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }
  const animate = disabled ? { opacity: 1, y: 0 } : { opacity: 1, y: 0 }
  const exit = disabled ? { opacity: 1, y: 0 } : { opacity: 0, y: -8 }
  const transition = disabled ? { duration: 0 } : { duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }

  return (
    <AnimatePresence mode="wait">
      <motion.div key={location.pathname} initial={initial} animate={animate} exit={exit} transition={transition}>
        {children}
      </motion.div>
    </AnimatePresence>
  )
}
