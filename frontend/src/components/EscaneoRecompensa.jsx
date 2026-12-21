import { useEffect, useRef, useState } from 'react'
import { useStore } from '../context/StoreContext'
import { triggerVibration } from '../utils/haptics'
import { FaCoins, FaGem, FaFlask, FaKey, FaMedkit, FaBatteryFull, FaRegFileAlt, FaBolt, FaSearch } from 'react-icons/fa'
import { PiHexagonDuotone } from 'react-icons/pi'

// Minijuego de cierre de unidad: cada inspección revela objetos dentro
// de un contenedor con cuadrícula fija de inventario. Los objetos ocupan
// casillas completas y pueden tener tamaños rectangulares o cuadrados.
//
// Reglas:
//   1. Cada objeto tiene un color de rareza (gris → verde → morado → dorado
//      → rojo, cada vez más raro), y el color determina su rango de valor
//      (ver COLORES_NORMAL/COLORES_DIFICIL abajo: el color se sortea
//      primero, el valor se sortea después DENTRO del rango de ese color)
//      — ya no son sorteos independientes como en la primera versión. En
//      modo difícil se usa una tabla de pesos distinta, con dorado/rojo
//      más probables.
//   2. Hay hasta 20 inspecciones; cada una reemplaza el resultado anterior
//      por uno nuevo (no se acumulan). El alumno reclama la suma de lo que
//      tenga revelado en pantalla, cuando guste, con "Reclamar" — si nunca
//      reclama, no se otorga nada.

const INTENTOS_MAX = 20
const PUNTOS_POR_ESCANEO = 4
const CUADRICULA_COLUMNAS = 6
const CUADRICULA_FILAS = 5

// Colores de rareza: el peso se normaliza para sumar 100% (la probabilidad
// real de cada uno es la del comentario). `valorMin`/`valorMax` son el
// rango de puntos que da ese color (rojo es fijo: min = max = 40).
// Calibrados para que el promedio por escaneo sea ~mitad del de la primera
// versión (que daba ≈19.3 pts/escaneo en promedio).
const COLORES_NORMAL = [
  { id: 'gris', nombre: 'Gris', peso: 900, color: '#9ca3af', valorMin: 1, valorMax: 3 }, // 90%
  { id: 'verde', nombre: 'Verde', peso: 80, color: '#22c55e', valorMin: 3, valorMax: 5 }, // 8%
  { id: 'morado', nombre: 'Morado', peso: 15, color: '#a855f7', valorMin: 5, valorMax: 10 }, // 1.5%
  { id: 'dorado', nombre: 'Dorado', peso: 4, color: '#facc15', valorMin: 11, valorMax: 25 }, // 0.4%
  { id: 'rojo', nombre: 'Rojo', peso: 1, color: '#ef4444', valorMin: 40, valorMax: 40 }, // 0.1%
]

// Modo difícil (el rayo en MateriaCard/Leccion.jsx): mismos colores y
// mismos rangos de valor, pero con dorado/rojo bastante más probables que en
// modo normal — el incentivo para usarlo. Subidas de nuevo (antes 5%/1.6%/
// 0.4%) para que el riesgo del cronómetro de 22s se sienta más recompensado.
const COLORES_DIFICIL = [
  { id: 'gris', nombre: 'Gris', peso: 700, color: '#9ca3af', valorMin: 1, valorMax: 3 }, // 70%
  { id: 'verde', nombre: 'Verde', peso: 190, color: '#22c55e', valorMin: 3, valorMax: 5 }, // 19%
  { id: 'morado', nombre: 'Morado', peso: 70, color: '#a855f7', valorMin: 5, valorMax: 10 }, // 7%
  { id: 'dorado', nombre: 'Dorado', peso: 30, color: '#facc15', valorMin: 11, valorMax: 25 }, // 3%
  { id: 'rojo', nombre: 'Rojo', peso: 10, color: '#ef4444', valorMin: 40, valorMax: 40 }, // 1%
]

// Bonus de "alta precisión" (ver Leccion.jsx → celebrarYNavegar): si la
// unidad se terminó en Modo difícil con más de 93% de preguntas contestadas
// bien al primer intento, el escaneo usa esta tabla en vez de
// COLORES_DIFICIL — 45% de que CADA punto salga rojo, así que con los 4
// puntos de un escaneo la probabilidad de que salga AL MENOS uno rojo es
// ~91% (1 - 0.55⁴), y casi segura (~99.99%) si se usan los 4 intentos. Se
// deja "casi segura" y no 100% garantizada a propósito, para que siga
// sintiéndose como un premio del minijuego y no un valor fijo.
const COLORES_DIFICIL_PRECISION_ALTA = [
  { id: 'gris', nombre: 'Gris', peso: 100, color: '#9ca3af', valorMin: 1, valorMax: 3 }, // 10%
  { id: 'verde', nombre: 'Verde', peso: 150, color: '#22c55e', valorMin: 3, valorMax: 5 }, // 15%
  { id: 'morado', nombre: 'Morado', peso: 150, color: '#a855f7', valorMin: 5, valorMax: 10 }, // 15%
  { id: 'dorado', nombre: 'Dorado', peso: 150, color: '#facc15', valorMin: 11, valorMax: 25 }, // 15%
  { id: 'rojo', nombre: 'Rojo', peso: 450, color: '#ef4444', valorMin: 40, valorMax: 40 }, // 45%
]

function generarColor(colores) {
  const totalPesos = colores.reduce((a, c) => a + c.peso, 0)
  let r = Math.random() * totalPesos
  for (const c of colores) {
    r -= c.peso
    if (r < 0) return c
  }
  return colores[0]
}

function generarValorParaColor(color) {
  const rango = color.valorMax - color.valorMin + 1
  return color.valorMin + Math.floor(Math.random() * rango)
}

const TIPOS_OBJETO = [
  { ancho: 1, alto: 1, Icono: FaCoins, peso: 38 },
  { ancho: 1, alto: 1, Icono: FaGem, peso: 28 },
  { ancho: 2, alto: 1, Icono: FaKey, peso: 10 },
  { ancho: 1, alto: 2, Icono: FaFlask, peso: 8 },
  { ancho: 2, alto: 2, Icono: FaMedkit, peso: 8 },
  { ancho: 3, alto: 1, Icono: FaBatteryFull, peso: 3 },
  { ancho: 2, alto: 3, Icono: FaBolt, peso: 3 },
  { ancho: 3, alto: 2, Icono: FaBatteryFull, peso: 1 },
  { ancho: 3, alto: 3, Icono: FaMedkit, peso: 1 },
]

function colocarObjeto(celdasOcupadas, tipo) {
  // Empaquetado compacto: recorre las casillas en orden superior-izquierdo
  // y coloca el objeto en el primer espacio que pueda contenerlo sin
  // superponerse ni dejar huecos debajo/de la izquierda del objeto.
  for (let fila = 0; fila <= CUADRICULA_FILAS - tipo.alto; fila += 1) {
    for (let columna = 0; columna <= CUADRICULA_COLUMNAS - tipo.ancho; columna += 1) {
      const celdas = []
      let libre = true

      for (let y = fila; y < fila + tipo.alto; y += 1) {
        for (let x = columna; x < columna + tipo.ancho; x += 1) {
          const clave = `${x}-${y}`
          if (celdasOcupadas.has(clave)) libre = false
          celdas.push(clave)
        }
      }

      if (!libre) continue

      celdas.forEach((clave) => celdasOcupadas.add(clave))
      return { columna, fila }
    }
  }

  return null
}

function generarObjetoLoot(colores, probabilidadExtraRojo = 0, celdasOcupadas) {
  const colorBase = generarColor(colores)
  const bonusRojo = Math.random() < probabilidadExtraRojo
  const color = bonusRojo ? COLORES_NORMAL.find(c => c.id === 'rojo') : colorBase
  const pesoTotal = TIPOS_OBJETO.reduce((total, tipo) => total + tipo.peso, 0)
  let seleccion = Math.random() * pesoTotal
  let tipo = TIPOS_OBJETO[0]
  for (const candidato of TIPOS_OBJETO) {
    seleccion -= candidato.peso
    if (seleccion < 0) {
      tipo = candidato
      break
    }
  }
  let posicion = colocarObjeto(celdasOcupadas, tipo)

  if (!posicion) {
    tipo = TIPOS_OBJETO[0]
    posicion = colocarObjeto(celdasOcupadas, tipo)
  }

  if (!posicion) return null

  return {
    id: `${Date.now()}-${Math.random()}`,
    puntos: generarValorParaColor(color),
    color,
    ancho: tipo.ancho,
    alto: tipo.alto,
    columna: posicion.columna,
    fila: posicion.fila,
    Icono: tipo.Icono,
  }
}

export default function EscaneoRecompensa({ materiaId, unidad, totalUnidades, colorAcento = '#7c5cbf', modoDificil = false, precisionAlta = false, onContinuar }) {
  const colores = modoDificil
    ? (precisionAlta ? COLORES_DIFICIL_PRECISION_ALTA : COLORES_DIFICIL)
    : COLORES_NORMAL
  const probabilidadExtraRojo = unidad === totalUnidades
    ? 0.80
    : unidad === totalUnidades - 1
      ? 0.60
      : 0
  const { reclamarRecompensaUnidad, coins } = useStore()
  const timeoutInspeccionRef = useRef(null)
  const timeoutVentaRef = useRef(null)
  const rafInspeccionRef = useRef(null)

  const [intentosUsados, setIntentosUsados] = useState(0)
  const [fase, setFase] = useState('inactivo') // 'inactivo' | 'escaneando' | 'revelado'
  const [resultado, setResultado] = useState([]) // copia final una vez revelado, para los chips + total
  const [reclamado, setReclamado] = useState(false)
  const [objetos, setObjetos] = useState([])
  const [vendiendo, setVendiendo] = useState(false)
  const [posicionLupa, setPosicionLupa] = useState({ x: 0, y: -32 })

  const intentosRestantes = INTENTOS_MAX - intentosUsados
  const puedeEscanear = intentosRestantes > 0 && fase !== 'escaneando' && !reclamado && !vendiendo
  const puedeReclamar = fase === 'revelado' && !reclamado && !vendiendo
  // "Continuar" queda bloqueado hasta reclamar de verdad: no hay forma de
  // saltarse el minijuego sin llevarse las monedas. Rehacer una unidad ya
  // completada antes sí vuelve a pagar (a pedido, se quitó ese anti-farm —
  // ver reclamarRecompensaUnidad en StoreContext.jsx).
  const puedeContinuar = reclamado
  const total = resultado.reduce((a, p) => a + p.puntos, 0)
  const jugadasUsadas = intentosUsados
  const porcentajeJugada = Math.min(100, (jugadasUsadas / INTENTOS_MAX) * 100)

  useEffect(() => {
    return () => {
      clearTimeout(timeoutInspeccionRef.current)
      clearTimeout(timeoutVentaRef.current)
      cancelAnimationFrame(rafInspeccionRef.current)
    }
  }, [])

  function escanear() {
    if (!puedeEscanear) return
    clearTimeout(timeoutInspeccionRef.current)
    const celdasOcupadas = new Set()
    const candidatos = []

    for (let i = 0; i < PUNTOS_POR_ESCANEO; i += 1) {
      const objeto = generarObjetoLoot(colores, probabilidadExtraRojo, celdasOcupadas)
      if (objeto) candidatos.push(objeto)
    }

    // Ordenarlos por tamaño antes de empaquetarlos garantiza que los objetos
    // grandes crean el bloque superior-izquierdo y los pequeños llenan los
    // huecos restantes. Nunca se superponen ni quedan desplazados entre filas.
    candidatos.sort((a, b) => {
      const areaA = a.ancho * a.alto
      const areaB = b.ancho * b.alto
      return areaB - areaA
    })

    const celdasCompactas = new Set()
    const nuevosObjetos = candidatos.map((objeto) => {
      const posicion = colocarObjeto(celdasCompactas, objeto)
      if (!posicion) return null
      return { ...objeto, columna: posicion.columna, fila: posicion.fila }
    }).filter(Boolean)

    setObjetos(nuevosObjetos)
    setResultado([])
    setFase('escaneando')
    setReclamado(false)
    setIntentosUsados((n) => n + 1)
    triggerVibration('success')

    const inicio = performance.now()
    const duracion = 1800
    const inicioAngulo = -Math.PI / 2
    const vueltasYMedia = Math.PI * 3

    function animarLupa(tiempo) {
      const progreso = Math.min(1, (tiempo - inicio) / duracion)
      const angulo = inicioAngulo + vueltasYMedia * progreso
      setPosicionLupa({
        x: Math.cos(angulo) * 32,
        y: Math.sin(angulo) * 32,
      })
      if (progreso < 1) {
        rafInspeccionRef.current = requestAnimationFrame(animarLupa)
      }
    }

    rafInspeccionRef.current = requestAnimationFrame(animarLupa)

    timeoutInspeccionRef.current = setTimeout(() => {
      setResultado(nuevosObjetos.map((objeto) => ({ puntos: objeto.puntos, color: objeto.color })))
      setFase('revelado')
    }, 1800)
  }

  function reclamar() {
    if (!puedeReclamar) return
    setVendiendo(true)
    triggerVibration('success')
    timeoutVentaRef.current = setTimeout(() => {
      reclamarRecompensaUnidad(materiaId, unidad, total)
      setVendiendo(false)
      setReclamado(true)
      setObjetos([])
      setResultado([])
      setFase('inactivo')
    }, 850)
  }

  return (
    <div className="escaneo-recompensa-pantalla" style={{
      display: 'flex', flexDirection: 'column', width: '100%',
      boxSizing: 'border-box', padding: '28px 20px calc(88px + env(safe-area-inset-bottom, 0px))', alignItems: 'center',
      justifyContent: 'center', gap: 14, textAlign: 'center', minHeight: '100dvh',
    }}>
      <div style={{
        width: '100%',
        maxWidth: 420,
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        gap: 12,
      }}>
        <div style={{ textAlign: 'left' }}>
          <p style={{ margin: 0, fontSize: 12, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 700 }}>
            Unidad completada
          </p>
          <h1 style={{ margin: '4px 0 0', fontSize: '1.15rem', fontWeight: 800, color: 'var(--text)' }}>
            Inspecciona el contenedor
          </h1>
          {precisionAlta && (
            <p style={{ margin: '6px 0 0', fontSize: 11.5, fontWeight: 700, color: '#ef4444' }}>
              +93% de precisión: el escaneo casi seguro saca algo rojo
            </p>
          )}
        </div>
        <div
          className={vendiendo ? 'loot-saldo loot-saldo-vendiendo' : 'loot-saldo'}
          aria-live="polite"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            flexShrink: 0,
            minHeight: 36,
            color: 'var(--text)',
            fontSize: '0.88rem',
            fontWeight: 700,
          }}
        >
          <PiHexagonDuotone style={{ color: '#facc15', fontSize: '1.05rem' }} />
          <span>{vendiendo ? `${coins}  +${total}` : coins}</span>
        </div>
      </div>

      <div
        aria-label="Contenedor de recompensas"
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: 420,
          aspectRatio: '6 / 5',
          display: 'grid',
          gridTemplateColumns: `repeat(${CUADRICULA_COLUMNAS}, 1fr)`,
          gridTemplateRows: `repeat(${CUADRICULA_FILAS}, 1fr)`,
          gap: 0,
          padding: 8,
          boxSizing: 'border-box',
          borderRadius: 12,
          border: `1px solid ${colorAcento}55`,
          backgroundImage:
            'linear-gradient(rgba(124,92,191,0.18) 1px, transparent 1px), linear-gradient(90deg, rgba(124,92,191,0.18) 1px, transparent 1px), linear-gradient(145deg, rgba(124,92,191,0.12), var(--surface2))',
          backgroundSize: `calc((100% - 16px) / ${CUADRICULA_COLUMNAS}) calc((100% - 16px) / ${CUADRICULA_FILAS}), calc((100% - 16px) / ${CUADRICULA_COLUMNAS}) calc((100% - 16px) / ${CUADRICULA_FILAS}), 100% 100%`,
          backgroundPosition: '8px 8px, 8px 8px, 0 0',
          boxShadow: fase === 'escaneando' ? `0 0 22px ${colorAcento}22` : 'none',
          transition: 'box-shadow 180ms ease',
        }}
      >
        {fase === 'escaneando' && (
          <div
            aria-label="Inspeccionando contenedor"
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 11,
              background: 'rgba(15,15,26,0.38)',
              pointerEvents: 'none',
            }}
          >
            <FaSearch
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                fontSize: 30,
                color: colorAcento,
                transform: `translate(calc(-50% + ${posicionLupa.x}px), calc(-50% + ${posicionLupa.y}px))`,
                transition: 'none',
              }}
            />
          </div>
        )}
        {fase === 'inactivo' && (
          <div style={{
            gridColumn: '1 / -1',
            gridRow: '1 / -1',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-muted)',
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: '0.04em',
          }}>
            Contenedor cerrado
          </div>
        )}

        {objetos.map((objeto, indice) => {
          const IconoObjeto = objeto.Icono
          return (
            <div
              key={objeto.id}
              style={{
                gridColumn: `${objeto.columna + 1} / span ${objeto.ancho}`,
                gridRow: `${objeto.fila + 1} / span ${objeto.alto}`,
                minWidth: 0,
                minHeight: 0,
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 2,
                borderRadius: 6,
                border: `1px solid ${objeto.color.color}88`,
                background: `${objeto.color.color}18`,
                color: objeto.color.color,
                boxShadow: `0 0 12px ${objeto.color.color}18`,
                opacity: fase === 'revelado' ? 1 : vendiendo ? 0 : 0,
                transform: vendiendo
                  ? 'scale(0.08) translateY(-150px)'
                  : fase === 'revelado'
                    ? 'scale(1)'
                    : 'scale(0.82)',
                transition: `opacity 220ms ease ${vendiendo ? indice * 35 : indice * 55}ms, transform ${vendiendo ? 650 : 220}ms ease ${vendiendo ? indice * 35 : indice * 55}ms`,
                overflow: 'hidden',
              }}
            >
              <IconoObjeto
                aria-hidden="true"
                style={{
                  fontSize: objeto.ancho * objeto.alto >= 6 ? 24 : objeto.ancho * objeto.alto >= 4 ? 20 : objeto.ancho > 1 || objeto.alto > 1 ? 18 : 16,
                }}
              />
              <span style={{ fontSize: 10, lineHeight: 1, fontWeight: 800 }}>
                +{objeto.puntos}
              </span>
            </div>
          )
        })}
      </div>

      <div style={{
        width: '100%',
        maxWidth: 420,
        display: 'flex',
        flexDirection: 'column',
        gap: 5,
      }}>
        <div style={{
          width: '100%',
          height: 6,
          background: 'var(--surface2)',
          borderRadius: 999,
          overflow: 'hidden',
        }}>
          <div style={{
            height: '100%',
            width: `${porcentajeJugada}%`,
            borderRadius: 999,
            background: 'linear-gradient(90deg, #4f8ef7, #7c5cbf)',
            transition: 'width 0.35s ease',
          }} />
        </div>
      </div>

      <div style={{ minHeight: 22, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        {fase === 'revelado' && (
          <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--text)' }}>
            {vendiendo ? 'Convirtiendo recompensas…' : `Resultado: ${total} monedas`}
          </span>
        )}
      </div>

      <div style={{ display: 'flex', gap: 10, width: '100%', maxWidth: 420 }}>
        <button
          type="button"
          onClick={escanear}
          disabled={!puedeEscanear}
          style={{
            flex: 1, minHeight: 52, borderRadius: 12, fontWeight: 700, fontSize: 13, cursor: puedeEscanear ? 'pointer' : 'default',
            border: '1px solid var(--surface2)',
            background: puedeEscanear ? 'var(--surface2)' : 'var(--surface)',
            color: puedeEscanear ? 'var(--text)' : 'var(--text-muted)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
            opacity: puedeEscanear ? 1 : 0.6,
          }}
        >
          {fase === 'revelado' ? 'Volver a inspeccionar' : 'Inspeccionar'}
        </button>
        <button
          type="button"
          onClick={reclamar}
          disabled={!puedeReclamar}
          style={{
            flex: 1, minHeight: 52, borderRadius: 12, fontWeight: 700, fontSize: 13, cursor: puedeReclamar ? 'pointer' : 'default',
            border: 'none',
            background: puedeReclamar ? '#22c55e' : 'var(--surface2)',
            color: puedeReclamar ? '#04140c' : 'var(--text-muted)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
            opacity: puedeReclamar ? 1 : 0.6,
            boxShadow: puedeReclamar ? '0 8px 20px -8px rgba(34,197,94,0.6)' : 'none',
          }}
        >
          {vendiendo ? 'Vendiendo…' : 'Vender'}
        </button>
      </div>

      <button
        type="button"
        onClick={onContinuar}
        disabled={!puedeContinuar}
        className="gm-cta"
        style={{
          position: 'fixed', left: '50%', bottom: 'calc(16px + env(safe-area-inset-bottom, 0px))', transform: 'translateX(-50%)',
          zIndex: 30, minHeight: 52, width: 'calc(100% - 40px)', maxWidth: 420, borderRadius: 14, border: 'none',
          background: puedeContinuar ? colorAcento : 'var(--surface2)',
          color: puedeContinuar ? '#fff' : 'var(--text-muted)',
          fontWeight: 700, fontSize: 14, cursor: puedeContinuar ? 'pointer' : 'default',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          boxShadow: puedeContinuar ? `0 12px 28px -8px ${colorAcento}80` : 'none',
          opacity: puedeContinuar ? 1 : 0.6,
        }}
      >
        Continuar
      </button>
    </div>
  )
}
