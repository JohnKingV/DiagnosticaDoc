// src/main.jsx
import React, { Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import './index.css'

import App from './App.jsx'

// Páginas públicas y generales
import LandingPage from './pages/LandingPage.jsx'
import InicioPage from './pages/InicioPage.jsx'
import AboutPage from './pages/AboutPage.jsx'
import PatientsPage from './pages/PatientsPage.jsx'
import DoctorsPage from './pages/DoctorsPage.jsx'
import StudiesPage from './pages/StudiesPage.jsx'
import EditStudyPage from './pages/EditStudyPage.jsx'
import ImagesPage from './pages/ImagesPage.jsx'
import ReportsPage from './pages/ReportsPage.jsx'
import AnalisisRxPage from './pages/AnalisisRxPage.jsx'
import AgendarCita from './pages/AgendarCita.jsx'
import HorariosDoctores from './pages/HorariosDoctores.jsx'

// NUEVO: página donde los médicos ven sus citas
import MisCitas from './pages/MisCitas.jsx'

// NUEVO: Directorio de médicos (solo médicos)
import DoctorsDirectoryPage from './pages/DoctorsDirectoryPage.jsx'

// Auth
import AuthProvider from './auth/AuthContext.jsx'
import ProtectedRoute from './auth/ProtectedRoute.jsx'
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'

// Recuperación de contraseña
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx'
import SetPasswordPage from './pages/SetPasswordPage.jsx'

// Perfil
import Profile from './pages/Profile.jsx'
import EditProfile from './pages/EditProfile.jsx'

// Informes / Errores
import VerInforme from './pages/VerInforme.jsx'
import NotFound from './pages/NotFound.jsx'
import RouteError from './pages/RouteError.jsx'

// ErrorBoundary
import { DevErrorBoundary } from './components/DevErrorBoundary.jsx'

const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    errorElement: <RouteError />,

    children: [
      // ########################################
      // 📌 RUTAS PÚBLICAS
      // ########################################
      { index: true, element: <LandingPage /> },
      { path: 'inicio', element: <InicioPage /> },
      { path: 'sobre', element: <AboutPage /> },

      // Auth públicas
      { path: 'login', element: <Login /> },
      { path: 'register', element: <Register /> },

      // Recuperación de contraseña
      { path: 'forgot', element: <ForgotPasswordPage /> },
      { path: 'set-password', element: <SetPasswordPage /> },

      // Públicas SIN autenticación
      { path: 'agendar', element: <AgendarCita /> },
      { path: 'horarios', element: <HorariosDoctores /> },

      // ########################################
      // 🔐 RUTAS PROTEGIDAS
      // ########################################

      // Acceso general al personal
      { path: 'pacientes', element: (
          <ProtectedRoute>
            <PatientsPage />
          </ProtectedRoute>
        ),
      },

      { path: 'analisis', element: (
          <ProtectedRoute>
            <AnalisisRxPage />
          </ProtectedRoute>
        ),
      },

      { path: 'estudios', element: (
          <ProtectedRoute>
            <StudiesPage />
          </ProtectedRoute>
        ),
      },

      { path: 'estudios/editar/:id', element: (
          <ProtectedRoute>
            <EditStudyPage />
          </ProtectedRoute>
        ),
      },

      { path: 'imagenes', element: (
          <ProtectedRoute>
            <ImagesPage />
          </ProtectedRoute>
        ),
      },

      { path: 'informes', element: (
          <ProtectedRoute>
            <ReportsPage />
          </ProtectedRoute>
        ),
      },

      // ✔ SOLO MÉDICOS
      {
        path: 'mis-citas',
        element: (
          <ProtectedRoute roles={['medico']}>
            <MisCitas />
          </ProtectedRoute>
        ),
      },

      // ✔ NUEVO — SOLO MÉDICOS: directorio de colegas
      {
        path: 'directorio-medicos',
        element: (
          <ProtectedRoute roles={['medico']}>
            <DoctorsDirectoryPage />
          </ProtectedRoute>
        ),
      },

      // ✔ SOLO ADMIN
      {
        path: 'medicos',
        element: (
          <ProtectedRoute roles={['admin']}>
            <DoctorsPage />
          </ProtectedRoute>
        ),
      },

      // ########################################
      // 👤 PERFIL
      // ########################################
      {
        path: 'perfil',
        element: (
          <ProtectedRoute>
            <Profile />
          </ProtectedRoute>
        ),
      },

      {
        path: 'perfil/editar',
        element: (
          <ProtectedRoute>
            <EditProfile />
          </ProtectedRoute>
        ),
      },

      // ########################################
      // 📄 INFORME DETALLE
      // ########################################
      { path: 'ver-informe/:id', element: <VerInforme /> },

      // ########################################
      // 404
      // ########################################
      { path: '*', element: <NotFound /> },
    ],
  },
])

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <DevErrorBoundary>
      <Suspense fallback={<div style={{ padding: 16 }}>Cargando…</div>}>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </Suspense>
    </DevErrorBoundary>
  </React.StrictMode>
)
