// AvisoPrivacidad.jsx
// Página pública (sin sesión) con el Aviso de privacidad. El texto vive en
// data/avisoPrivacidad.js; aquí solo se presenta. Se enlaza desde la
// casilla de consentimiento del registro y del Formulario de área (en otra
// pestaña, para no perder lo que el alumno ya escribió) y desde Ajustes.

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { SECCIONES, VERSION_AVISO } from '../data/avisoPrivacidad'
import { AiOutlineClose } from 'react-icons/ai'
import { FiChevronDown } from 'react-icons/fi'

const fechaLegible = new Date(`${VERSION_AVISO}T12:00:00`).toLocaleDateString('es-MX', {
  day: 'numeric', month: 'long', year: 'numeric',
})

export default function AvisoPrivacidad() {
  const navigate = useNavigate()
  const [abierta, setAbierta] = useState(0)

  // Abierta en pestaña nueva (desde una casilla) no hay "atrás": se va a Home.
  const salir = () => (window.history.length > 1 ? navigate(-1) : navigate('/'))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <header className="page-topbar-compact" style={{ position: 'sticky', top: 0, zIndex: 30, background: 'var(--bg)', paddingBottom: 12 }}>
        <button onClick={salir} title="Salir" className="page-topbar-btn">
          <AiOutlineClose />
        </button>
        <h2 className="page-topbar-title" style={{ fontSize: '1rem' }}>Aviso de privacidad</h2>
      </header>

      <main className="page-content-compact" style={{ display: 'flex', flexDirection: 'column', gap: 22, paddingBottom: 48, textAlign: 'justify' }}>
        <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          Última actualización: {fechaLegible}
        </p>

        <div className="acordeon-lista">
          {SECCIONES.map((sec, indice) => {
            const abiertaActual = abierta === indice
            return (
              <article key={sec.titulo} className={`acordeon-item${abiertaActual ? ' open' : ''}`}>
                <button
                  type="button"
                  className="acordeon-boton"
                  aria-expanded={abiertaActual}
                  aria-controls={`privacidad-${indice}`}
                  onClick={() => setAbierta(abiertaActual ? null : indice)}
                >
                  <span style={{ flex: 1 }}>{sec.titulo}</span>
                  <FiChevronDown aria-hidden="true" />
                </button>
                {abiertaActual && (
                  <div id={`privacidad-${indice}`} className="acordeon-respuesta">
                    {sec.lista && (
                      <ul style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {sec.lista.map(item => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    )}
                    {sec.parrafos?.map(p => (
                      <p key={p} style={{ margin: sec.lista ? '12px 0 0' : 0 }}>{p}</p>
                    ))}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      </main>
    </div>
  )
}
