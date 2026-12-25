import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  HiOutlineAcademicCap,
  HiOutlineArrowRight,
  HiOutlineChartBar,
  HiOutlineChevronDown,
  HiOutlineDocumentText,
  HiOutlineSquares2X2,
  HiOutlineSparkles,
} from 'react-icons/hi2'
import { RiMenuFill } from 'react-icons/ri'
import { FaInstagram } from 'react-icons/fa'
import Sidenav from '../components/Sidenav'
import { triggerVibration } from '../utils/haptics'
import { obtenerAnioAdmision } from '../utils/cicloAdmision'
import './LandingPage.css'

const pilares = [
  { icono: HiOutlineAcademicCap, titulo: 'Lecciones', texto: 'Avanza con explicaciones breves, ejercicios inmediatos y seguimiento de progreso.' },
  { icono: HiOutlineDocumentText, titulo: 'Guías y banco', texto: 'Estudia por temas y practica con preguntas organizadas por nivel y área.' },
  { icono: HiOutlineChartBar, titulo: 'Simulador cronometrado', texto: 'Reproduce las condiciones del examen y detecta tus áreas de oportunidad.' },
  { icono: HiOutlineSquares2X2, titulo: 'Flashcards e inventario', texto: 'Refuerza conceptos clave y usa las recompensas de la tienda en tu rutina.' },
]

const tipsExamen = [
  { titulo: 'Descarta opciones contradictorias', texto: 'Descarta «Todas las anteriores» si dos incisos se contradicen entre sí: si ambos no pueden ser ciertos a la vez, la opción que los agrupa tampoco puede serlo.' },
  { titulo: 'Desconfía de los absolutos', texto: 'Palabras como «siempre», «nunca» o «todos» suelen tener excepciones. Respuestas con matices como «frecuentemente» o «en su mayoría» suelen ser más precisas.' },
  { titulo: 'Compara incisos casi idénticos', texto: 'Si dos incisos son muy parecidos, revisa con atención sus diferencias: generalmente uno contiene la precisión que hace correcta a la respuesta.' },
  { titulo: 'Detecta las negaciones ocultas', texto: 'Lee dos veces cualquier reactivo con «NO», «EXCEPTO» o «INCORRECTO» para no confundir lo que realmente debes excluir.' },
  { titulo: 'Prueba los resultados', texto: 'En álgebra, sustituye el resultado en la ecuación original si tienes tiempo: probar los incisos puede ser más rápido y comprobable.' },
  { titulo: 'Confía en tu primer criterio', texto: 'No cambies tu primera respuesta por simple duda. Modifica un inciso únicamente cuando detectes un error concreto en tu razonamiento.' },
  { titulo: 'Contesta todo', texto: 'Si el examen no penaliza respuestas incorrectas, aprovecha cada reactivo y completa la prueba en lugar de dejar espacios sin contestar.' },
]

const guiasPorArea = {
  Todas: {
    titulo: 'Ruta completa de estudio',
    descripcion: 'Todo se divide en unidades y completarlas es equivalente a terminar el 95% los temas del examen. Los temas son homogeneos para todas las universidades',
  },
  Español: {
    titulo: 'Lectura crítica y escritura',
    descripcion: 'Trabaja inferencias, estructura de textos y precisión verbal con reactivos calibrados al formato real.',
  },
  Matemáticas: {
    titulo: 'Razonamiento matemático',
    descripcion: 'Resuelve problemas cuantitativos con desglose paso a paso para sostener el ritmo bajo presión.',
  },
  Ciencias: {
    titulo: 'Ciencias experimentales',
    descripcion: 'Conecta biología, química y física con lectura de datos, modelos y escenarios aplicados.',
  },
  Administrativas: {
    titulo: 'Gestión y economía aplicada',
    descripcion: 'Aplica fundamentos contables, financieros y de planeación en casos prácticos de decisión.',
  },
}

const preguntas = [
  { pregunta: '¿Cómo puedo empezar a prepararme?', respuesta: 'Puedes iniciar con una cuenta gratuita, elegir tu área y realizar el examen de diagnóstico para recibir una ruta de estudio.' },
  { pregunta: '¿Qué formato tienen los simuladores?', respuesta: 'Los simuladores incluyen tiempo limitado y preguntas organizadas por área para practicar en condiciones similares al examen.' },
  { pregunta: '¿Dónde puedo consultar mis resultados?', respuesta: 'Después de completar una prueba puedes revisar tu informe de resultados, tu progreso y las áreas que conviene reforzar.' },
  { pregunta: '¿PrepaiQ ofrece reembolsos?', respuesta: 'Las opciones disponibles y las políticas vigentes se muestran en el proceso de compra dentro de la tienda.' },
]

export default function LandingPage() {
  const navigate = useNavigate()
  const [sidenavOpen, setSidenavOpen] = useState(false)
  const [areaActiva, setAreaActiva] = useState('Todas')
  const [faqActiva, setFaqActiva] = useState(0)
  const [mostrarMasTips, setMostrarMasTips] = useState(false)
  const anioAdmision = obtenerAnioAdmision()

  const ir = (ruta) => {
    triggerVibration('light')
    navigate(ruta)
  }

  const volverArriba = () => {
    triggerVibration('light')
    document.querySelector('.landing-page')?.scrollTo({
      top: 0,
      behavior: 'smooth',
    })
  }

  return (
    <div className="landing-page">
      <Sidenav open={sidenavOpen} onClose={() => setSidenavOpen(false)} />

      <header className="landing-page-nav">
        <button type="button" className="landing-page-menu" onClick={() => setSidenavOpen(true)} aria-label="Abrir menú"><RiMenuFill /></button>
        <button type="button" className="landing-page-brand" onClick={() => ir('/')} aria-label="Ir al inicio">
          <span>Prepa<span>iQ</span></span>
        </button>
        <nav className="landing-page-links" aria-label="Navegación principal">
          <button type="button" onClick={() => ir('/leccion/espanol')}>Lecciones</button>
          <button type="button" onClick={() => ir('/examen')}>Simulador</button>
          <button type="button" onClick={() => ir('/formulario-area')}>Temarios</button>
          <button type="button" onClick={() => document.getElementById('faq')?.scrollIntoView({ behavior: 'smooth' })}>FAQ</button>
        </nav>
        <button type="button" className="landing-page-nav-login" onClick={() => ir('/login')}>Iniciar sesión</button>
        <button type="button" className="landing-page-nav-cta" onClick={() => ir('/login')}>Registro</button>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-hero-grid" />
          <div className="landing-hero-copy">
            <div className="landing-eyebrow">{anioAdmision ? `Admisión ${anioAdmision}` : 'Admisión'}</div>
            <h1>
              Convierte tu
              <br />
              <span>preparación en progreso</span>
              <br />
              y llega mejor preparado
            </h1>
            <p>Preparación exámenes admisión universitarios, aprendizaje personalizado, simuladores, retroalimentación y movile-web gamificada.</p>
            <div className="landing-actions">
              <button type="button" onClick={() => ir('/examen/general')}>Empezar gratis</button>
              <button type="button" className="landing-secondary" onClick={() => ir('/formulario-area')}>Elegir área</button>
            </div>
            <p className="landing-deliverables">Lecciones · Diagnóstico · Ranking · Informe de resultados</p>
          </div>

          <div className="landing-dashboard" aria-label="Vista previa del panel de estudio">
            <div className="landing-dashboard-top"><span><i /> Meta semanal</span><strong>78%</strong></div>
            <div className="landing-progress"><span /></div>
            <div className="landing-mission">
              <div className="landing-mission-icon"><HiOutlineAcademicCap /></div>
              <div className="landing-mission-text"><small>Próxima misión</small><strong>Comprensión lectora</strong></div>
              <button type="button" onClick={() => ir('/leccion/espanol')} aria-label="Abrir misión"><HiOutlineArrowRight /></button>
            </div>
            <div className="landing-dashboard-stats">
              <article><small>Simulacro</small><strong>42</strong><span>preguntas</span></article>
              <article><small>Tiempo</small><strong>38</strong><span>minutos</span></article>
            </div>
          </div>
        </section>

        <section className="landing-guides" id="temarios">
          <div className="landing-section-heading"><small>GUÍAS Y MATERIALES</small><h2>Estudia por el área que necesitas reforzar.</h2></div>
          <div className="landing-area-tabs" role="tablist" aria-label="Áreas de estudio">
            {['Todas', 'Español', 'Matemáticas', 'Ciencias', 'Administrativas'].map((area) => (
              <button key={area} type="button" role="tab" aria-selected={areaActiva === area} className={areaActiva === area ? 'active' : ''} onClick={() => setAreaActiva(area)}>{area}</button>
            ))}
          </div>
          <div className="landing-guide-layout">
            <article>
              <span className="landing-guide-number" aria-hidden="true" />
              <div><h3>{guiasPorArea[areaActiva].titulo}</h3><p>{guiasPorArea[areaActiva].descripcion}</p></div>
              <button type="button" onClick={() => ir('/formulario-area')}>Ver temario <HiOutlineArrowRight /></button>
            </article>
            <div className="landing-guide-steps">
              <p><span>1</span> Estudia</p><p><span>2</span> Responde</p><p><span>3</span> Repite</p>
            </div>
          </div>
        </section>

        <section className="landing-brand">
          <img src="/icons/icon-512.png" alt="Logo de PrepaiQ" />
          <div>
            <small>PLATAFORMA DE PREPARACIÓN</small>
            <h2>PrepaiQ</h2>
          </div>
          <a
            className="landing-social"
            href="https://www.instagram.com/prepaiqcontacto/?hl=es"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => triggerVibration('light')}
          >
            <FaInstagram aria-hidden="true" />
            <span>
              <small>SÍGUENOS Y COMPARTE</small>
              <strong>@prepaiqcontacto</strong>
            </span>
          </a>
        </section>

        <section className="landing-tools">
          <div className="landing-section-heading"><small>PLATAFORMA COMPLETA</small><h2>Todo lo que necesitas para preparar tu ingreso.</h2></div>
          <div className="landing-tool-grid">
            {pilares.map(({ icono: Icono, titulo, texto }) => (
              <article className="landing-tool-card" key={titulo}><div className="landing-tool-icon"><Icono /></div><h3>{titulo}</h3><p>{texto}</p></article>
            ))}
          </div>
        </section>

        <section className="landing-news" id="blog">
          <div className="landing-section-heading"><small>GUÍAS Y NOVEDADES</small><h2>Información útil para seguir avanzando.</h2></div>
          <div className="landing-news-grid">
            {tipsExamen.slice(0, 3).map((tip, indice) => (
              <article key={tip.titulo}>
                <small>TIP {String(indice + 1).padStart(2, '0')}</small>
                <h3>{tip.titulo}</h3>
                <p>{tip.texto}</p>
              </article>
            ))}
          </div>
          {mostrarMasTips && (
            <div className="landing-news-grid landing-news-grid-extra">
              {tipsExamen.slice(3).map((tip, indice) => (
                <article key={tip.titulo}>
                  <small>TIP {String(indice + 4).padStart(2, '0')}</small>
                  <h3>{tip.titulo}</h3>
                  <p>{tip.texto}</p>
                </article>
              ))}
            </div>
          )}
          <button
            type="button"
            className="landing-news-toggle"
            aria-expanded={mostrarMasTips}
            onClick={() => setMostrarMasTips((visible) => !visible)}
          >
            {mostrarMasTips ? 'Mostrar menos consejos' : 'Ver más consejos'}
            <HiOutlineChevronDown />
          </button>
        </section>

        <section className="landing-faq" id="faq">
          <div className="landing-section-heading"><small>PREGUNTAS FRECUENTES</small><h2>Resolvemos tus dudas principales.</h2></div>
          <div className="landing-faq-list">
            {preguntas.map((item, indice) => (
              <article className={faqActiva === indice ? 'open' : ''} key={item.pregunta}>
                <button type="button" aria-expanded={faqActiva === indice} onClick={() => setFaqActiva(faqActiva === indice ? -1 : indice)}>{item.pregunta}<HiOutlineChevronDown /></button>
                {faqActiva === indice && <p>{item.respuesta}</p>}
              </article>
            ))}
          </div>
        </section>

        <section className="landing-channel">
          <div><small>CANAL DE DIFUSIÓN</small><h2>Recibe avisos importantes del proceso.</h2><p>Fechas, convocatorias y consejos para que no pierdas ninguna actualización.</p></div>
          <button
            type="button"
            onClick={() => {
              triggerVibration('light')
              window.open('https://www.instagram.com/prepaiqcontacto/?hl=es', '_blank', 'noopener,noreferrer')
            }}
          >
            Ver actualizaciones
          </button>
        </section>

        <section className="landing-no-ads">
          <span className="landing-no-ads-icon" aria-hidden="true">×</span>
          <div>
            <small>COMPROMISO DE PREPAIQ</small>
            <h2>Sin anuncios ni publicidad.</h2>
            <p>Nunca interrumpiremos tu preparación con publicidad dentro de la plataforma.</p>
          </div>
        </section>

        <section className="landing-cta">
          <div><small>EMPIEZA CUANDO QUIERAS</small><h2>Descubre cuánto sabes hoy.</h2><p>Haz el diagnóstico gratuito y conoce tus áreas de oportunidad.</p></div>
          <button type="button" onClick={() => ir('/examen/general')}>Iniciar diagnóstico</button>
        </section>
      </main>

      <footer className="landing-footer">
        <button type="button" onClick={() => ir('/')}>Prepa<span>iQ</span></button>
        <nav aria-label="Enlaces legales"><button type="button" onClick={() => ir('/privacidad')}>Privacidad</button><button type="button" onClick={() => ir('/preguntas-frecuentes')}>FAQ</button><button type="button" onClick={volverArriba}>Volver arriba</button></nav>
      </footer>
    </div>
  )
}
