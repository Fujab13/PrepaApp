import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import MarcaPrepaiQ from '../components/MarcaPrepaiQ'
import { MATERIAS } from '../data/leccionesGratis'
import { LIBROS } from '../data/libros'
import { useProgreso } from '../hooks/useProgreso'
import { getTotalUnidades } from '../data/unidades'
import MateriaCard from '../components/MateriaCard'
import Hexagono from '../components/Hexagono'
import LibroCard from '../components/LibroCard'
import Sidenav from '../components/Sidenav'
import MascotaCompanera from '../components/MascotaCompanera'
import TemariosCards from '../components/TemariosCards'
import { triggerVibration, esVibracionSoportada } from '../utils/haptics'
import { useFullscreen } from '../hooks/useFullscreen'
import { obtenerLeccionDeSesion } from '../services/leccionesPremium'
import { CORREO_CONTACTO_APP } from '../utils/contacto'

import { BiMobileVibration } from "react-icons/bi";
import { RxEnterFullScreen } from "react-icons/rx";
import { MdFullscreen, MdFullscreenExit } from "react-icons/md";
import { RiMenuFill } from "react-icons/ri";
import { FaInstagram, FaFacebook, FaEnvelope, FaWhatsapp, FaRegCommentDots } from 'react-icons/fa'

const animacionLunas = ['🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘'];
{/*{animacionLunas[frameIdx]}*/}
const animacionCarga = ['▱▱▱▱', '▰▱▱▱', '▰▰▱▱', '▰▰▰▱', '▰▰▰▰', '▰▰▰▱', '▰▰▱▱', '▰▱▱▱'];

// El hexágono de progreso muestra el avance de "hoy" (0-6) y se reinicia
// solo visualmente cada 24h; el progreso real de lecciones (unidadesCompletas)
// nunca se toca, solo se guarda un punto de referencia (baseline) por materia.
const HEX_RESET_MS = 24 * 60 * 60 * 1000

export default function Home() {
  const navigate = useNavigate()
  const [sidenavOpen, setSidenavOpen] = useState(false)
  const [featuredId, setFeaturedId] = useState(
    () => { return localStorage.getItem('featured_materia_id') || MATERIAS[0].id}
  )
  
  const [premiumLesson, setPremiumLesson] = useState(null)
  const [premiumLessonLoading, setPremiumLessonLoading] = useState(false)
  const [premiumLessonError, setPremiumLessonError] = useState('')

  const { esFullscreen, toggleFullscreen, soportado: fullscreenSoportado } = useFullscreen()
  const vibracionSoportada = esVibracionSoportada()
  const [vibracionActiva, setVibracionActiva] = useState(
  localStorage.getItem('hapticsEnabled') !== 'false'
  );
  const [frameIdx, setFrameIdx] = useState(0)
  const featured = MATERIAS.find(m => m.id === featuredId) || MATERIAS[0]
  const totalUnidadesFeatured = getTotalUnidades(featured.preguntas)
  const { unidad: unidadFeatured, unidadesCompletas, cargando: cargandoProgresoFeatured } = useProgreso(featuredId, totalUnidadesFeatured)

  // Baseline diario del hexágono: cuántas unidades ya estaban completas
  // cuando arrancó la ventana de 24h actual. progresoHex = lo avanzado desde ahí.
  // Se espera a que useProgreso termine de cargar: si se calculara antes,
  // unidadesCompletas todavía estaría en su valor inicial (0) y ese 0 quedaría
  // guardado como baseline del día, inflando progresoHex apenas cargue el
  // progreso real.
  const [hexBaseline, setHexBaseline] = useState(null)
  useEffect(() => {
    if (!featuredId || cargandoProgresoFeatured) return
    const key = `hex_diario_${featuredId}`
    let baseline
    try {
      const guardado = JSON.parse(localStorage.getItem(key) || 'null')
      if (guardado && Date.now() < guardado.expira) baseline = guardado.valor
    } catch {
      baseline = undefined
    }
    if (baseline === undefined) {
      baseline = unidadesCompletas
      localStorage.setItem(key, JSON.stringify({ valor: baseline, expira: Date.now() + HEX_RESET_MS }))
    }
    setHexBaseline(baseline)
  }, [featuredId, unidadesCompletas, cargandoProgresoFeatured])

  const progresoHex = hexBaseline === null ? 0 : Math.min(Math.max(unidadesCompletas - hexBaseline, 0), 6)
  const cambiarFeatured = (id) => {
    setFeaturedId(id)
    localStorage.setItem('featured_materia_id', id)
  }
  useEffect(() => {
    const intervalo = setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % animacionLunas.length);
    }, 300); // ms
    return () => clearInterval(intervalo);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return

    try {
      setPremiumLessonLoading(true)
      setPremiumLessonError('')
      const cacheada = obtenerLeccionDeSesion()
      if (cacheada?.data) {
        const data = cacheada.data
        setPremiumLesson({
          id: `premium-${cacheada.productoId}`,
          nombre: data.nombre || data.titulo || cacheada.nombreProducto || 'Lección premium',
          icono: data.icono || 'FaBookOpen',
          color: data.color || '#7c5cbf',
          preguntas: Array.isArray(data.preguntas) ? data.preguntas : [],
        })
      } else {
        setPremiumLesson(null)
      }
    } catch (err) {
      console.error('No se pudo leer la lección premium desde sesión:', err)
      setPremiumLessonError('No se pudo cargar la lección premium.')
      setPremiumLesson(null)
    } finally {
      setPremiumLessonLoading(false)
    }
  }, [])

  const materiasAMostrar = premiumLesson ? [premiumLesson, ...MATERIAS] : MATERIAS
  const navegarLeccion = (materia) => {
    if (materia.id.startsWith('premium-')) {
      navigate(`/leccion/${materia.id}`)
      return
    }
    cambiarFeatured(materia.id)
    navigate(`/leccion/${materia.id}`)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0', minHeight: '100vh', position: 'relative' }}>

      <Sidenav open={sidenavOpen} onClose={() => setSidenavOpen(false)} />
      <MascotaCompanera />

      <div className="page-topbar" style={{ color: featured.color }}>
        <button onClick={() => setSidenavOpen(true)} className="page-topbar-btn" data-gamificacion="bajo">
          <RiMenuFill />
        </button>

        <span className="home-logo-animado" style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: 0.9
        }}>
          <img
            src="/logo.png"
            alt="Logo"
            style={{
              width: '30px',
              height: '30px',
              objectFit: 'contain'
            }}
          />
        </span>

        <button
          type="button"
          className="home-marca-animada"
          data-gamificacion="manual"
          onClick={() => {
            triggerVibration('light')
            navigate('/landing-page')
          }}
          aria-label="Abrir presentación de PrepaiQ"
          style={{
            border: 0,
            background: 'transparent',
            padding: 0,
            cursor: 'pointer',
            color: 'inherit'
          }}
        >
          <MarcaPrepaiQ as="h1" size="1.4rem" />
        </button>
        <div className="page-topbar-actions">
          <button className="util-btn"
          title="Déjanos tu feedback"
          data-gamificacion="bajo"
          onClick={() => window.open('https://docs.google.com/forms/d/e/1FAIpQLSdL7kMszqEST7S0d2X3JkL-rhxiS2v4nJ1_qVV06nZ-pfFUQw/viewform?usp=publish-editor', '_blank', 'noopener,noreferrer')}>
            <FaRegCommentDots />
          </button>
          {vibracionSoportada && (
            <button className="util-btn"
            data-gamificacion="manual"
            onClick={() => {
              const nuevoEstado = !vibracionActiva;
              setVibracionActiva(nuevoEstado);
              localStorage.setItem('hapticsEnabled', String(nuevoEstado));
              if (nuevoEstado) triggerVibration('success');
            }}>
              {vibracionActiva ? <BiMobileVibration /> : <BiMobileVibration />}
            </button>
          )}
          {fullscreenSoportado && (
            <button className="util-btn"
            data-gamificacion="bajo"
            onClick={toggleFullscreen}>
              {esFullscreen ? <MdFullscreenExit /> : <MdFullscreen />}
            </button>
          )}
        </div>
      </div>
      <div className="page-content" style={{ display: 'flex', flexDirection: 'column', gap: '20px', flex: 1 }}>

        <div style={{background: 'var(--surface2)', borderRadius: 'var(--radius)', padding: '28px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px'}}>
        <p style={{ margin: 0, width: '100%', textAlign: 'center', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text-muted)', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '1.5px' }}>
          {`En ${featured.nombre} ${unidadFeatured > totalUnidadesFeatured ? '¡Curso completo!' : `Unidad ${unidadFeatured} de ${totalUnidadesFeatured}`}`}
        </p>

          <Hexagono
          progreso={progresoHex}
          color={featured.color}
          onClick={() => navigate(`/leccion/${featured.id}`)}
          />

          <button
            onClick={() => navigate(`/leccion/${featured.id}`)}
            className="gm-cta"
            style={{
              background: `linear-gradient(355deg, ${featured.color}, #ffffffbe)`,
              //background: featured.color,
              color: '#000000',
              fontWeight: 700,
              border: 'none',
              borderRadius: '12px',
              padding: '14px 32px',
              fontSize: '1rem',
              width: '100%',
              boxShadow: `0 6px 18px -6px ${featured.color}80`,
            }}
          >
            ▶ Empezar lección
          </button>
        </div>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '1.5px' }}>
          Cuestionarios
        </p>
        {premiumLessonLoading && (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: '0 0 12px' }}>
            Cargando lección premium...
          </p>
        )}
        {premiumLessonError && (
          <p style={{ color: 'salmon', fontSize: '0.85rem', margin: '0 0 12px' }}>
            {premiumLessonError}
          </p>
        )}
        {materiasAMostrar.map(m => (
          <div key={m.id} onClick={() => navegarLeccion(m)}>
            <MateriaCard materia={m} />
          </div>
        ))}
        
        
  <>
  <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '1.5px', paddingLeft: '4px' }}>
    Tarjetas
  </p>
  <TemariosCards
    materias={MATERIAS}
    featuredColor={featured.color}
    onSelect={(materia) => cambiarFeatured(materia.id)}
  />
</>
        


        <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '1.5px' }}>
          Material
        </p>
        {LIBROS.map(libro => (
          <LibroCard
            key={libro.id}
            libro={libro}
            onClick={() => window.open(`/libros/${libro.archivo}`, '_blank')}
          />
        ))}


      </div>
      <div style={{ padding: '24px 24px 0', display: 'flex', alignItems: 'center', gap: 10, color: featured.color }}>
      <span style={{ fontSize: '1.6rem', width: '30px', textAlign: 'center' }}>
          {animacionCarga[frameIdx]}
      </span>
      </div>
      <footer style={{
  padding: '24px',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 12,
  color: 'var(--text-muted)'
}}>
  <div style={{ display: 'flex', gap: 18 }}>
    
    <a href="https://www.instagram.com/prepaappcontacto/?hl=es" target="_blank" rel="noopener noreferrer"
      style={{ 
        color: 'var(--text)',
        opacity: 0.9
      }}>
      <FaInstagram size={22} />
    </a>

    <a href="https://www.facebook.com/people/Clases-online/61572853197408/" target="_blank" rel="noopener noreferrer"
      style={{ 
        color: 'var(--text)',
        opacity: 0.9
      }}>
      <FaFacebook size={22} />
    </a>

    <a href={`mailto:${CORREO_CONTACTO_APP}`}
      style={{ 
        color: 'var(--text)',
        opacity: 0.9
      }}>
      <FaEnvelope size={22} />
    </a>

    <a href="https://wa.me/527331274538" target="_blank" rel="noopener noreferrer"
      style={{
        color: 'var(--text)',
        opacity: 0.9
      }}>
      <FaWhatsapp size={22} />
    </a>

  </div>
  <p style={{ margin: 0, fontSize: 13, opacity: 0.7 }}>© 2026 PrepaiQ - Todos los derechos reservados</p>
  <p style={{ margin: '-6px 0 0', fontSize: 12, opacity: 0.55 }}>Version 2.1.8</p>
</footer>
    </div>
  )
}
