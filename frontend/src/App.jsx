import React, { useEffect, Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { StoreProvider } from './context/StoreContext'
import { MusicProvider } from './context/MusicContext'

// Home se queda con import estático (es la pantalla de entrada, se necesita
// de inmediato); el resto de las rutas se cargan bajo demanda para no meter
// páginas pesadas (ej. Leccion/Examen, que arrastran KaTeX) en el bundle
// inicial — mejora el primer render en móvil/conexiones lentas.
import Home from './pages/Home';
const Leccion = lazy(() => import('./pages/Leccion'));
const Lectura = lazy(() => import('./pages/Lectura'));
const Login = lazy(() => import('./pages/Login'));
const ActualizarPassword = lazy(() => import('./pages/ActualizarPassword'));
const Store = lazy(() => import('./pages/Store'));
const Examen = lazy(() => import('./pages/Examen'));
const SeleccionExamen = lazy(() => import('./pages/SeleccionExamen'));
const Inventario = lazy(() => import('./pages/Inventario'));
const Mascota = lazy(() => import('./pages/Mascota'));
const FormularioArea = lazy(() => import('./pages/FormularioArea'));
const InformeResultados = lazy(() => import('./pages/InformeResultados'));
const Ranking = lazy(() => import('./pages/Ranking'));
const LandingPage = lazy(() => import('./pages/LandingPage'));
// Páginas del apartado de tutorías (alumnos, maestros, ofertas y su
// administración): inactivo por ahora, ver RUTAS_TUTORIAS_INACTIVAS abajo.
// const AlumnosOfertas = lazy(() => import('./pages/AlumnosOfertas'));
// const AdminPagos = lazy(() => import('./pages/AdminPagos'));
// const AdminMaestros = lazy(() => import('./pages/AdminMaestros'));
// const AdminReportes = lazy(() => import('./pages/AdminReportes'));
// const AdminOfertas = lazy(() => import('./pages/AdminOfertas'));
// const MisGanancias = lazy(() => import('./pages/MisGanancias'));
// const TutoriasAlumno = lazy(() => import('./pages/TutoriasAlumno'));
// const TutoriasMaestro = lazy(() => import('./pages/TutoriasMaestro'));
// const PerfilProfesor = lazy(() => import('./pages/PerfilProfesor'));
// const Ofertas = lazy(() => import('./pages/Ofertas'));
// const PublicarOferta = lazy(() => import('./pages/PublicarOferta'));
// const OfertaConfirmada = lazy(() => import('./pages/OfertaConfirmada'));
const Ajustes = lazy(() => import('./pages/Ajustes'));
const AvisoPrivacidad = lazy(() => import('./pages/AvisoPrivacidad'));
const PreguntasFrecuentes = lazy(() => import('./pages/PreguntasFrecuentes'));

import PaginaSkeleton from './components/skeletons/PaginaSkeleton';
import { PedirUsuarioPendiente } from './components/ElegirUsuarioDialog';
import LeccionSkeleton from './components/skeletons/LeccionSkeleton';
import LecturaSkeleton from './components/skeletons/LecturaSkeleton';
import RankingSkeleton from './components/skeletons/RankingSkeleton';
import ExamenSkeleton from './components/skeletons/ExamenSkeleton';
import AjustesSkeleton from './components/skeletons/AjustesSkeleton';
import LoginSkeleton from './components/skeletons/LoginSkeleton';
import TiendaSkeleton from './components/skeletons/TiendaSkeleton';
import SeleccionExamenSkeleton from './components/skeletons/SeleccionExamenSkeleton';
import InventarioSkeleton from './components/skeletons/InventarioSkeleton';
import MascotasSkeleton from './components/skeletons/MascotasSkeleton';
import FormularioAreaSkeleton from './components/skeletons/FormularioAreaSkeleton';
import { triggerVibration } from './utils/haptics';

// Rutas del apartado de tutorías, inactivo por ahora (ver
// referencia/temporal_desactivar_pagos/README.md): sus <Route> originales
// siguen comentados dentro de <Routes>. Se redirigen al inicio en vez de
// dejar una pantalla en blanco a quien llegue con un enlace viejo
// (marcadores, notificaciones push, el regreso de Stripe Checkout, el magic
// link de admin-acceso-profesor). Para reactivarlas: quitar estas rutas de
// la lista y descomentar sus imports y <Route>.
const RUTAS_TUTORIAS_INACTIVAS = [
  '/tutorias/alumno',
  '/tutorias/maestro',
  '/tutorias/maestro/alumnos',
  '/tutorias/maestro/ganancias',
  '/perfil-profesor/:profesorId',
  '/ofertas',
  '/ofertas/publicar',
  '/oferta-confirmada',
  '/admin/pagos',
  '/admin/maestros',
  '/admin/reportes',
  '/admin/ofertas',
];

export default function App() {

  useEffect(() => {
    const handleGlobalClick = (e) => {
      const botonClickeado = e.target.closest('button');

      if (botonClickeado && !botonClickeado.disabled) {
        // 'bajo': acciones menores que no quieren ni el tap por defecto.
        // 'manual': el propio componente ya llama a triggerVibration con un
        // patrón específico (ej. acierto/fallo), evita duplicar el tap.
        const nivel = botonClickeado.dataset.gamificacion;
        if (nivel === 'bajo' || nivel === 'manual') return;
        triggerVibration();
      }
    };

    document.addEventListener('click', handleGlobalClick);

    return () => {
      document.removeEventListener('click', handleGlobalClick);
    };
  }, []);

  return (
    <AuthProvider>
      <StoreProvider>
      <MusicProvider>
      <Suspense fallback={<PaginaSkeleton />}>
      <Routes>
        <Route path="/" element={<Home />} />
        {/* Suspense propio: mientras baja el código de la lección se ve ya
            su skeleton, no el genérico (PaginaSkeleton). */}
        <Route path="/leccion/:materiaId" element={<Suspense fallback={<LeccionSkeleton />}><Leccion /></Suspense>} />
        <Route path="/lectura/:materiaId" element={<Suspense fallback={<LecturaSkeleton />}><Lectura /></Suspense>} />
        <Route path="/login" element={<Suspense fallback={<LoginSkeleton />}><Login /></Suspense>} />
        <Route path="/actualizar-password" element={<ActualizarPassword />} />
        <Route path="/tienda" element={<Suspense fallback={<TiendaSkeleton />}><Store /></Suspense>} />
        <Route path="/examen" element={<Suspense fallback={<SeleccionExamenSkeleton />}><SeleccionExamen /></Suspense>} />
        <Route path="/examen/:examenId" element={<Suspense fallback={<ExamenSkeleton />}><Examen /></Suspense>} />
        <Route path="/privacidad" element={<AvisoPrivacidad />} />
        <Route path="/preguntas-frecuentes" element={<PreguntasFrecuentes />} />
        <Route path="/ajustes" element={<Suspense fallback={<AjustesSkeleton />}><Ajustes /></Suspense>} />
        <Route path="/inventario" element={<Suspense fallback={<InventarioSkeleton />}><Inventario /></Suspense>} />
        <Route path="/mi-mascota" element={<Suspense fallback={<MascotasSkeleton />}><Mascota /></Suspense>} />
        <Route path="/formulario-area" element={<Suspense fallback={<FormularioAreaSkeleton />}><FormularioArea /></Suspense>} />
        <Route path="/informe-resultados" element={<InformeResultados />} />
        <Route path="/ranking" element={<Suspense fallback={<RankingSkeleton />}><Ranking /></Suspense>} />
        <Route path="/landing-page" element={<LandingPage />} />
        {/* Nombre anterior de /ranking (de cuando era el menú de tutorías):
            se conserva como redirect por marcadores o enlaces viejos. */}
        <Route path="/tutorias" element={<Navigate to="/ranking" replace />} />
        {/* Apartado de tutorías inactivo (ver RUTAS_TUTORIAS_INACTIVAS):
        <Route path="/tutorias/maestro/alumnos" element={<AlumnosOfertas />} />
        <Route path="/tutorias/maestro/ganancias" element={<MisGanancias />} />
        <Route path="/admin/pagos" element={<AdminPagos />} />
        <Route path="/admin/maestros" element={<AdminMaestros />} />
        <Route path="/admin/reportes" element={<AdminReportes />} />
        <Route path="/admin/ofertas" element={<AdminOfertas />} />
        <Route path="/tutorias/alumno" element={<TutoriasAlumno />} />
        <Route path="/tutorias/maestro" element={<TutoriasMaestro />} />
        <Route path="/perfil-profesor/:profesorId" element={<PerfilProfesor />} />
        <Route path="/ofertas" element={<Ofertas />} />
        <Route path="/ofertas/publicar" element={<PublicarOferta />} />
        <Route path="/oferta-confirmada" element={<OfertaConfirmada />} />
        */}
        {RUTAS_TUTORIAS_INACTIVAS.map((ruta) => (
          <Route key={ruta} path={ruta} element={<Navigate to="/" replace />} />
        ))}
      </Routes>
      </Suspense>
      {/* Pide elegir usuario a cuentas con uno genérico sin confirmar. */}
      <PedirUsuarioPendiente />
      </MusicProvider>
      </StoreProvider>
    </AuthProvider>
  );
}