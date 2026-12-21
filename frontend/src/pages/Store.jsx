import { useState, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../context/StoreContext'
import { useAuth } from '../context/AuthContext'
import { useBackDismiss } from '../hooks/useBackDismiss'

import { supabase } from '../services/supabaseClient'

import { MdToken } from 'react-icons/md'
import { HiCheckCircle, HiOutlineShoppingBag, HiChevronDown, HiChevronUp } from 'react-icons/hi2'
import { AiOutlineClose } from "react-icons/ai";
import { HiOutlineMinus, HiOutlinePlus, HiOutlineXMark } from 'react-icons/hi2'
import { PiShoppingCartSimpleFill } from "react-icons/pi";
import { BiSolidCoin } from "react-icons/bi";
import { PiHexagonDuotone  } from "react-icons/pi";
import { renderIconoMateria } from '../utils/renderIconoMateria'
import { MASCOTAS, paletaSilueta, tamanoCeldaPixelArt } from '../data/mascotas'
import PixelArt from '../components/PixelArt'
import { ProductosPremiumSkeleton } from '../components/skeletons/TiendaSkeleton'
import ConfirmDialog from '../components/ConfirmDialog'

// Referencia estable (ver PixelArt.jsx: memo) — un objeto literal inline en
// el JSX de abajo se recrearía en cada render y anularía la memoización.
const ESTILO_SPRITE_TIENDA = { maxWidth: '100%', height: 'auto', color: 'var(--text-muted)' }

function mensajeErrorProductoGratis(reason) {
  const error = String(reason ?? '').toLowerCase()

  if (error.includes('no autenticado') || error.includes('not authenticated') || error.includes('unauthorized')) {
    return 'Inicia sesión con una cuenta'
  }
  if (error.includes('producto no encontrado') || error.includes('inactivo')) {
    return 'Esta lección ya no está disponible. Actualiza la tienda e inténtalo de nuevo.'
  }
  if (error.includes('no es gratuito')) {
    return 'El precio de esta lección cambió. Actualiza la tienda e inténtalo de nuevo.'
  }
  if (error.includes('failed to fetch') || error.includes('network') || error.includes('fetch')) {
    return 'No se pudo conectar con la tienda. Revisa tu conexión e inténtalo de nuevo.'
  }
  return 'No se pudo activar la lección gratuita. Inténtalo de nuevo; si el problema continúa, contacta soporte.'
}

function mensajeErrorPago(error) {
  const mensaje = String(error ?? '').toLowerCase()

  if (mensaje.includes('no autenticado') || mensaje.includes('not authenticated') || mensaje.includes('unauthorized')) {
    return 'Inicia sesión con una cuenta para comprar este artículo.'
  }
  if (mensaje.includes('producto no encontrado')) {
    return 'Este artículo ya no está disponible. Actualiza la tienda e inténtalo de nuevo.'
  }
  if (mensaje.includes('transacción') || mensaje.includes('transaccion')) {
    return 'No se pudo registrar la compra. Inténtalo de nuevo; si el problema continúa, contacta soporte.'
  }
  if (mensaje.includes('failed to fetch') || mensaje.includes('network') || mensaje.includes('fetch')) {
    return 'No se pudo conectar con el servicio de pago. Revisa tu conexión e inténtalo de nuevo.'
  }
  return 'No se pudo iniciar el pago. Inténtalo de nuevo; si el problema continúa, contacta soporte.'
}

function estiloControlCantidad(deshabilitado, primario = false) {
  return {
    width: 32, height: 32, flexShrink: 0, borderRadius: 9, padding: 0,
    border: `1px solid ${primario ? '#1688e5' : deshabilitado ? 'var(--border)' : '#1688e5'}`,
    background: primario ? '#1688e5' : deshabilitado ? 'transparent' : 'rgba(22,136,229,0.14)',
    color: primario ? '#fff' : deshabilitado ? 'var(--text-muted)' : '#1688e5',
    fontSize: '1rem', fontWeight: 700,
    cursor: deshabilitado ? 'not-allowed' : 'pointer',
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  }
}

// Los encabezados de categoría son solo texto, sin icono — también para
// categorías nuevas que se agreguen a futuro.
// Rediseño: lo que se paga con dinero real va primero (ver categorias más
// abajo) — una categoría que no aparezca aquí simplemente cae al final, en
// el orden en que Set la haya recogido.
const ORDEN_CATEGORIAS = ['Suscripción', 'Práctica extra', 'Personalización', 'Mascotas']

// Gesto secreto para admins: 5 toques sobre el saldo de monedas en menos de
// 1.2s abre el panel de ajuste manual (ver panelAdminAbierto más abajo).
const TOQUES_PARA_PANEL_ADMIN = 5
const VENTANA_TOQUES_MS = 1200

export default function Store() {
  const navigate = useNavigate()
  const { coins, ownsItem, purchaseWithCoins, comprarComida, startRealPayment, claimFreeProduct, items, productosLoading, temaActivo, elegirTema, ajustarMonedasAdmin, user, authLoading } = useStore()
  const { esAdmin } = useAuth()
  const [feedback, setFeedback] = useState(null)
  const [loadingId, setLoadingId] = useState(null)
  const [compraMonedasPendiente, setCompraMonedasPendiente] = useState(null)
  const [cantidadCompra, setCantidadCompra] = useState(1)
  const [descripcionesAbiertas, setDescripcionesAbiertas] = useState(() => new Set())

  function alternarDescripcion(productoId) {
    setDescripcionesAbiertas(previas => {
      const siguiente = new Set(previas)
      if (siguiente.has(productoId)) siguiente.delete(productoId)
      else siguiente.add(productoId)
      return siguiente
    })
  }

  // Panel de pruebas (solo admin): oculto para cualquier otra cuenta, ni
  // siquiera con un cursor distinto al tocar el saldo — no hay pista visual
  // de que existe.
  const toquesAdminRef = useRef(0)
  const reinicioToquesRef = useRef(null)
  const [panelAdminAbierto, setPanelAdminAbierto] = useState(false)
  const [montoAdmin, setMontoAdmin] = useState('500')

  useBackDismiss(panelAdminAbierto, () => setPanelAdminAbierto(false))

  function tocarSaldo() {
    if (!esAdmin) return
    toquesAdminRef.current += 1
    clearTimeout(reinicioToquesRef.current)
    if (toquesAdminRef.current >= TOQUES_PARA_PANEL_ADMIN) {
      toquesAdminRef.current = 0
      setPanelAdminAbierto(true)
      return
    }
    reinicioToquesRef.current = setTimeout(() => { toquesAdminRef.current = 0 }, VENTANA_TOQUES_MS)
  }

  function aplicarAjusteAdmin(signo) {
    const monto = Math.round(Number(montoAdmin))
    if (!Number.isFinite(monto) || monto <= 0) return
    ajustarMonedasAdmin(monto * signo)
  }

  const categorias = useMemo(() => {
    const set = new Set(items.map(i => i.categoria))
    return Array.from(set).sort((a, b) => {
      const ia = ORDEN_CATEGORIAS.indexOf(a)
      const ib = ORDEN_CATEGORIAS.indexOf(b)
      if (ia === -1 && ib === -1) return 0
      if (ia === -1) return 1
      if (ib === -1) return -1
      return ia - ib
    })
  }, [items])

  // Primera categoría que ya es "de monedas" (todos sus items type:'coins')
  // — se usa solo para pintar un separador visual justo antes, marcando
  // dónde termina lo que se paga con dinero real y empieza lo demás.
  const primeraCategoriaMonedas = useMemo(() => {
    return categorias.find(cat => items.find(i => i.categoria === cat)?.type === 'coins')
  }, [categorias, items])

  // Tarjeta de producto de dinero real (Práctica extra/Suscripción): a
  // diferencia de la genérica de monedas, esta se diseñó para sentirse
  // "premium" — insignia de pago real arriba, ícono con resplandor morado
  // (mismo lenguaje que las tarjetas de Alumnos/Maestros en Ranking.jsx),
  // precio grande en vez de metido en el texto del botón, y un botón de
  // acción compacto en vez de uno de ancho completo con solo el precio.
  function tarjetaPremium(item) {
    const owned = ownsItem(item.id)
    const isLoading = loadingId === item.id
    const esGratis = item.priceMXN === 0
    const descripcionAbierta = descripcionesAbiertas.has(item.id)

    return (
      <div
        key={item.id}
        style={{
          position: 'relative',
          overflow: 'hidden',
          borderRadius: 'var(--radius)',
          padding: '16px',
          // `.sp-grid` (contenedor de la lista, ver más abajo) no define
          // ningún gap propio — las tarjetas de monedas se separan gracias
          // al margin-bottom:16px que trae la clase .sp-card, pero esta
          // tarjeta no la usa (estilo propio, no reutiliza .sp-card), así
          // que sin este margin quedarían pegadas una con otra.
          marginBottom: 12,
          background: 'linear-gradient(155deg, rgba(124,92,191,0.16), var(--surface2) 55%)',
          border: '1px solid rgba(124,92,191,0.35)',
          boxShadow: '0 10px 26px -14px rgba(124,92,191,0.55)',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        {/* Resplandor decorativo, puramente ambiental — mismo truco que
            RankingSemanal en Ranking.jsx (un círculo difuminado detrás del
            contenido, nunca clicable). */}
        <div style={{
          position: 'absolute', top: -36, right: -24, width: 110, height: 110, borderRadius: '50%',
          background: '#7c5cbf', opacity: 0.16, filter: 'blur(36px)', pointerEvents: 'none',
        }} />

        <div style={{ position: 'relative', display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <div style={{
            width: 52, height: 52, borderRadius: 14, flexShrink: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem',
            background: 'radial-gradient(circle at 32% 28%, rgba(124,92,191,0.45), rgba(124,92,191,0.16))',
            color: '#c4b5fd',
            boxShadow: '0 0 0 1px rgba(124,92,191,0.3) inset',
          }}>
            {renderIconoMateria(item.icono, { size: 26 })}
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <span style={{
              display: 'inline-block', fontSize: 9.5, fontWeight: 800, letterSpacing: '0.08em',
              textTransform: 'uppercase', color: '#c4b5fd', background: 'rgba(124,92,191,0.2)',
              padding: '2px 7px', borderRadius: 999, marginBottom: 5,
            }}>
              {esGratis ? 'Acceso gratuito' : 'Compra única'}
            </span>
            <p style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text)', margin: 0, lineHeight: 1.3 }}>
              {item.nombre}
            </p>
            {item.descripcion && (
              <>
                <button
                  type="button"
                  onClick={() => alternarDescripcion(item.id)}
                  aria-expanded={descripcionAbierta}
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: 4,
                    marginTop: 6, padding: 0, border: 'none', background: 'transparent',
                    color: 'var(--text-muted)', fontSize: '0.72rem', fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {descripcionAbierta ? 'Ocultar' : 'Descripción'}
                  {descripcionAbierta ? <HiChevronUp /> : <HiChevronDown />}
                </button>
                {descripcionAbierta && (
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '6px 0 0', maxWidth: '92%', lineHeight: 1.45 }}>
                    {item.descripcion}
                  </p>
                )}
              </>
            )}
          </div>
        </div>

        <div style={{
          position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
          paddingTop: 12, borderTop: '1px solid rgba(124,92,191,0.2)',
        }}>
          <div style={{ lineHeight: 1.1 }}>
            {esGratis ? (
              <span style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--correct)' }}>Gratis</span>
            ) : (
              <>
                <span style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text)' }}>${item.priceMXN}</span>
                <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', marginLeft: 4 }}>MXN</span>
              </>
            )}
          </div>

          <button
            onClick={() => solicitarCompra(item)}
            disabled={owned || isLoading}
            style={{
              minHeight: 44, padding: '0 18px', borderRadius: 12, border: 'none', flexShrink: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
              fontSize: '0.85rem', fontWeight: 700,
              background: owned ? 'var(--surface)' : '#7c5cbf',
              color: owned ? 'var(--text-muted)' : '#fff',
              cursor: owned || isLoading ? 'default' : 'pointer',
              opacity: isLoading ? 0.75 : 1,
              boxShadow: owned ? 'none' : '0 6px 16px -6px rgba(124,92,191,0.6)',
            }}
          >
            {owned
              ? (<><HiCheckCircle /> Ya lo tienes</>)
              : isLoading
                ? (<><span className="sp-spinner" />Procesando…</>)
                : (<><HiOutlineShoppingBag /> {esGratis ? 'Activar' : 'Comprar'}</>)}
          </button>
        </div>
      </div>
    )
  }

  // Tarjeta "banner" genérica (ícono + descripción + botón de precio) — hoy
  // solo la usan los items de monedas (ver tarjetaPremium arriba para los de
  // dinero real). También cubre a los items de Mascotas que NO son una
  // mascota en sí (el Snack Pack de comida), para que no desaparezcan de la
  // tienda por no tener `mascotaId`.
  function tarjetaGenerica(item) {
    if (item.type === 'real') return tarjetaPremium(item)

    const owned = ownsItem(item.id)
    const isLoading = loadingId === item.id
    const puedeComprar = item.type === 'coins' ? coins >= item.priceCoins : true

    // Un item con `temaId` (ver storeItems.js) no se "consume": una vez
    // comprado, el mismo botón pasa a ser un toggle de activar/desactivar
    // ese tema en vez de quedar inerte con "propietario".
    const esTema = Boolean(item.temaId)
    const temaEstaActivo = esTema && temaActivo === item.temaId
    const descripcionAbierta = descripcionesAbiertas.has(item.id)

    const iconColor = item.type === 'coins' ? '#facc15' : '#7c5cbf'
    const iconBg = item.type === 'coins' ? 'rgba(250, 204, 21, 0.16)' : 'rgba(124, 92, 191, 0.16)'

    return (
      <div key={item.id} className="sp-card">
        <div className="sp-card-header">
          <div className="sp-card-icon" style={{ background: iconBg, color: iconColor }}>
            {renderIconoMateria(item.icono, { size: 24 })}
          </div>
          <div className="sp-card-body">
            <p className="sp-card-title">{item.nombre}</p>
            {item.descripcion && (
              <>
                <button
                  type="button"
                  onClick={() => alternarDescripcion(item.id)}
                  aria-expanded={descripcionAbierta}
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: 4,
                    marginTop: 4, padding: 0, border: 'none', background: 'transparent',
                    color: 'var(--text-muted)', fontSize: '0.72rem', fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {descripcionAbierta ? 'Ocultar' : 'Descripción'}
                  {descripcionAbierta ? <HiChevronUp /> : <HiChevronDown />}
                </button>
                {descripcionAbierta && (
                  <p className="sp-card-description" style={{ marginTop: 6, maxWidth: '92%' }}>
                    {item.descripcion}
                  </p>
                )}
              </>
            )}
          </div>
        </div>

        <button
          className="btn-footer-scroll"
          onClick={() => (owned && esTema ? elegirTema(temaEstaActivo ? null : item.temaId) : solicitarCompra(item))}
          disabled={(owned && !esTema) || isLoading || (item.type === 'coins' && !owned && !puedeComprar)}
          style={{
            background: temaEstaActivo
              ? 'var(--correct)'
              : owned
                ? 'var(--surface2)'
                : item.type === 'coins'
                  ? (puedeComprar ? '#facc15' : 'var(--surface)')
                  : '#7c5cbf',
            color: temaEstaActivo
              ? '#04140c'
              : owned
                ? 'var(--text)'
                : item.type === 'coins'
                  ? (puedeComprar ? '#000000' : 'var(--text-muted)')
                  : '#ffffff',
            opacity: isLoading ? 0.75 : 1,
            cursor: (owned && !esTema) || (item.type === 'coins' && !owned && !puedeComprar) ? 'default' : 'pointer',
          }}
        >
          {owned
            ? (esTema ? (temaEstaActivo ? 'Tema activo ✓' : 'Activar') : 'propietario')
            : isLoading
              ? (<><span className="sp-spinner" />Procesando…</>)
              : item.type === 'coins'
                ? (item.priceCoins === 0 ? 'Gratis' : `${item.priceCoins} monedas`)
                : item.priceMXN === 0
                  ? 'Gratis'
                  : `$${item.priceMXN} MXN`
          }
        </button>
      </div>
    )
  }

  function mostrarFeedback(type, text) {
    setFeedback({ type, text })
    setTimeout(() => setFeedback(null), type === 'error' ? 4500 : 2200)
  }

  function solicitarCompra(item) {
    if (item.type === 'coins') {
      setCantidadCompra(1)
      setCompraMonedasPendiente(item)
      return
    }
    manejarCompra(item)
  }

  async function manejarCompra(item, cantidad = 1) {
    if (ownsItem(item.id) || loadingId) return
    if (item.type === 'real' && authLoading) {
      mostrarFeedback('error', 'Estamos verificando tu cuenta. Inténtalo de nuevo en unos segundos.')
      return
    }
    if (item.type === 'real' && !user) {
      mostrarFeedback('error', 'Inicia sesión con una cuenta')
      return
    }
    setLoadingId(item.id)

    // --- monedas internas ---
    if (item.type === 'coins') {
      // La comida es consumible (se puede comprar varias veces, ver
      // comprarComida en StoreContext.jsx) — todo lo demás es un
      // desbloqueo único de toda la vida (purchaseWithCoins).
      const result = item.comidaCantidad ? comprarComida(item, cantidad) : purchaseWithCoins(item)
      if (result.ok) {
        mostrarFeedback('success', item.comidaCantidad
          ? `+${item.comidaCantidad * cantidad} de comida para tus mascotas`
          : `¡Desbloqueaste "${item.nombre}"!`)
      } else if (result.reason === 'insufficient_funds') {
        mostrarFeedback('error', 'No tienes suficientes monedas')
      } else {
        mostrarFeedback('error', 'Ya tienes este artículo')
      }
      setLoadingId(null)
      return
    }

    // --- producto real gratuito (precio $0 en Supabase): sin Stripe ---
    if (item.type === 'real' && item.priceMXN === 0) {
      try {
        const result = await claimFreeProduct(item.productoId)
        if (result.ok) {
          mostrarFeedback('success', `¡Desbloqueaste "${item.nombre}"!`)
        } else {
          mostrarFeedback('error', mensajeErrorProductoGratis(result.reason))
        }
      } catch (error) {
        console.error('[Store] No se pudo activar la lección gratuita:', error)
        mostrarFeedback('error', mensajeErrorProductoGratis(error?.message))
      } finally {
        setLoadingId(null)
      }
      return
    }

    // --- dinero real, sin producto de Stripe configurado todavía ---
    if (!item.productoId) {
      const result = await startRealPayment(item)
      if (result.ok) {
        mostrarFeedback('success', `¡Compra confirmada: "${item.nombre}"!`)
      } else if (result.reason === 'payment_gateway_not_implemented') {
        mostrarFeedback('error', 'Pagos con dinero real próximamente')
      } else {
        mostrarFeedback('error', mensajeErrorPago(result.reason))
      }
      setLoadingId(null)
      return
    }

    // --- Compra con dinero real vía Stripe Checkout ---
    try {
      const { data: { session } } = await supabase.auth.getSession()

      if (!session) {
        mostrarFeedback('error', 'Inicia sesión para comprar')
        setLoadingId(null)
        return
      }

      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/crear-sesion-pago`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ producto_id: item.productoId, cantidad: 1 }),
        }
      )

      const data = await res.json()

      if (!res.ok || data.error || !data.url) {
        mostrarFeedback('error', mensajeErrorPago(data.error))
        setLoadingId(null)
        return
      }

      window.location.href = data.url // redirige a Stripe Checkout
    } catch (err) {
      console.error('[Store] No se pudo iniciar el pago:', err)
      mostrarFeedback('error', mensajeErrorPago(err?.message))
      setLoadingId(null)
    }
  }

  return (
    // className="suspension-temporal" inert="true" 
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <div className="sp-header page-topbar-compact" style={{ paddingTop: 16, paddingBottom: 16, display: 'flex', alignItems: 'center', gap: 10 }}>
        <button
          onClick={() => navigate('/')}
          title="Salir"
          style={{ 
            background: 'transparent', 
            border: 'none', 
            color: 'var(--text)', 
            fontSize: '1.4rem', 
            cursor: 'pointer', 
            display: 'flex',
            alignItems: 'center',
            padding: 0 
          }}
        >
          <AiOutlineClose />
        </button>
        <span style={{ fontSize: '1.3rem', width: '28px', textAlign: 'center', color: 'var(--text)' }}>
          <PiShoppingCartSimpleFill />
        </span>
        <h1 style={{ fontSize: '1.15rem', fontWeight: 700, margin: 0, letterSpacing: '-0.02em' }}>
          Tienda
        </h1>

        <div
          onClick={tocarSaldo}
          style={{
            marginLeft: 'auto',
            padding: '7px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontWeight: 700,
            fontSize: '0.88rem'
          }}>
          <PiHexagonDuotone   style={{ color: '#facc15', fontSize: '1.05rem' }} />
          {coins}
        </div>
      </div>

      <div className="page-content-compact" style={{ paddingTop: 20, paddingBottom: 28, display: 'flex', flexDirection: 'column', gap: '28px', flex: 1 }}>

        {productosLoading && <ProductosPremiumSkeleton />}

        {categorias.map(categoria => {
          return (
            <div key={categoria} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {categoria === primeraCategoriaMonedas && (
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  margin: '4px 0 8px', color: 'var(--text-muted)',
                  fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1.3px',
                }}>
                  <span style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                  Con monedas
                  <span style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                </div>
              )}
              <p style={{
                color: 'var(--text-muted)',
                fontSize: '0.72rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '1.3px',
                margin: 0
              }}>
                {categoria}
              </p>

              {categoria === 'Mascotas' ? (
                <>
                  {/* Lo que NO es una mascota en sí (el Snack Pack de
                      comida) va primero, con el banner genérico — antes de
                      la grilla de sprites, para que se lea como "el
                      insumo" y no se pierda entre las mascotas. */}
                  {items.some(i => i.categoria === categoria && !i.mascotaId) && (
                    <div className="sp-grid" style={{ marginBottom: 10 }}>
                      {items.filter(i => i.categoria === categoria && !i.mascotaId).map(tarjetaGenerica)}
                    </div>
                  )}

                  {/* Mismo diseño que "Tu colección" en Mascota.jsx: sprite
                      real (en gris/silueta si aún no es tuya, vía
                      currentColor), en vez del banner genérico de
                      ícono/descripción/precio fijo del resto de la tienda —
                      para mascotas, ver el sprite de verdad importa más que
                      un ícono representativo. La felicidad NO se muestra
                      aquí a propósito (solo en Mi Mascota → Tu colección):
                      la tienda es para comprar, no para vigilar cuidado. */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                    {items.filter(i => i.categoria === categoria && i.mascotaId).map(item => {
                      const mascota = MASCOTAS.find(m => m.id === item.mascotaId)
                      if (!mascota) return null

                      const owned = ownsItem(item.id)
                      const isLoading = loadingId === item.id
                      const puedeComprar = coins >= item.priceCoins
                      const paletaMostrada = owned ? mascota.paleta : paletaSilueta(mascota.id)

                      return (
                        <div key={item.id} style={{
                          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 7,
                          background: 'var(--surface2)', border: '1px solid var(--border)',
                          borderRadius: 14, padding: '14px 8px',
                          opacity: owned ? 1 : 0.55,
                          // Sin esto, el ancho fijo del PixelArt (columnas ×
                          // size en px) obliga a esta columna del grid a no
                          // encogerse nunca por debajo de ese tamaño, aunque
                          // el contenedor de la sección sí se ajuste.
                          minWidth: 0,
                        }}>
                          <PixelArt grid={mascota.grid} paleta={paletaMostrada} size={tamanoCeldaPixelArt(mascota, 4)} style={ESTILO_SPRITE_TIENDA} />
                          <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text)', textAlign: 'center' }}>
                            {mascota.nombre}
                          </span>
                          {owned ? (
                            <span style={{
                              minHeight: 36, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                              fontSize: 10.5, fontWeight: 700, color: 'var(--text-muted)',
                            }}>
                              propietario
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => solicitarCompra(item)}
                              disabled={isLoading || !puedeComprar}
                              className="btn-footer-scroll"
                              style={{
                                fontSize: 10.5, padding: '8px 6px', minHeight: 36, width: '100%',
                                opacity: isLoading ? 0.75 : 1,
                                cursor: puedeComprar ? 'pointer' : 'default',
                              }}
                            >
                              {isLoading
                                ? 'Procesando…'
                                : (item.priceCoins === 0 ? 'Gratis' : `${item.priceCoins} monedas`)}
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </>
              ) : (
                <div className="sp-grid">
                  {items.filter(i => i.categoria === categoria).map(tarjetaGenerica)}
                </div>
              )}
            </div>
          )
        })}

        {/* Mensaje de "pagos protegidos por Stripe" oculto temporalmente
            (ver referencia/temporal_desactivar_pagos/Store.mensaje-stripe.backup.jsx) */}
      </div>

      {feedback && (
        <div className="sp-toast" style={{
          position: 'fixed',
          bottom: 24,
          left: '50%',
          transform: 'translateX(-50%)',
          background: feedback.type === 'success' ? 'var(--correct)' : 'var(--wrong)',
          color: '#000000',
          fontWeight: 700,
          fontSize: '0.85rem',
          padding: '12px 20px',
          borderRadius: '12px',
          maxWidth: '90%',
          textAlign: 'center',
          boxShadow: '0 4px 16px rgba(0,0,0,0.3)',
          zIndex: 200
        }}>
          {feedback.text}
        </div>
      )}

      <ConfirmDialog
        abierto={Boolean(compraMonedasPendiente)}
        titulo={compraMonedasPendiente?.nombre}
        mensaje={compraMonedasPendiente?.comidaCantidad
          ? undefined
          : `Costo: ${compraMonedasPendiente?.priceCoins ?? 0} monedas.`}
        textoCancelar="Cancelar"
        textoConfirmar="Comprar"
        colorCancelar="#ef4444"
        colorConfirmar="#22c55e"
        acciones={compraMonedasPendiente?.comidaCantidad ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 4, marginTop: 8 }}>
            <span
              aria-label={`Se descontarán ${compraMonedasPendiente.priceCoins * cantidadCompra} monedas`}
              style={{
                flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                gap: 4, color: 'var(--text)', fontSize: '0.82rem', fontWeight: 800,
                fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap',
                minHeight: 32, padding: '0 8px', border: '1px solid var(--text-muted)',
                borderRadius: 9,
              }}
            >
              <span aria-hidden="true">−</span>
              <PiHexagonDuotone aria-hidden="true" style={{ color: '#facc15', fontSize: '1rem', flexShrink: 0 }} />
              {compraMonedasPendiente.priceCoins * cantidadCompra}
            </span>
            <button
              type="button"
              aria-label="Quitar un paquete"
              title="Quitar un paquete"
              disabled={cantidadCompra <= 1}
              onClick={() => setCantidadCompra(cantidad => Math.max(1, cantidad - 1))}
              style={estiloControlCantidad(cantidadCompra <= 1)}
            >
              <HiOutlineMinus />
            </button>
            <span aria-live="polite" aria-label={`${cantidadCompra} paquetes`} style={{
              width: 24, flexShrink: 0, textAlign: 'center', color: 'var(--text)', fontWeight: 800,
              fontVariantNumeric: 'tabular-nums',
            }}>
              {cantidadCompra}
            </span>
            <button
              type="button"
              aria-label="Agregar un paquete"
              title="Agregar un paquete"
              disabled={cantidadCompra >= Math.floor(coins / compraMonedasPendiente.priceCoins)}
              onClick={() => setCantidadCompra(cantidad => Math.min(
                Math.floor(coins / compraMonedasPendiente.priceCoins),
                cantidad + 1,
              ))}
              style={estiloControlCantidad(cantidadCompra >= Math.floor(coins / compraMonedasPendiente.priceCoins))}
            >
              <HiOutlinePlus />
            </button>
            <button
              type="button"
              aria-label="Cancelar compra"
              title="Cancelar"
              onClick={() => setCompraMonedasPendiente(null)}
              style={{
                ...estiloControlCantidad(false),
                borderColor: '#ef4444',
                background: 'rgba(239,68,68,0.14)',
                color: '#ef4444',
              }}
            >
              <HiOutlineXMark />
            </button>
            <button
              type="button"
              aria-label={`Comprar por ${compraMonedasPendiente.priceCoins * cantidadCompra} monedas`}
              title="Comprar"
              onClick={() => {
                const item = compraMonedasPendiente
                setCompraMonedasPendiente(null)
                if (item) manejarCompra(item, cantidadCompra)
              }}
              style={{
                ...estiloControlCantidad(false, true),
                borderColor: '#22c55e',
                background: '#22c55e',
                color: '#052e16',
              }}
            >
              <HiOutlineShoppingBag />
            </button>
          </div>
        ) : undefined}
        onCancelar={() => setCompraMonedasPendiente(null)}
        onConfirmar={() => {
          const item = compraMonedasPendiente
          setCompraMonedasPendiente(null)
          if (item) manejarCompra(item, cantidadCompra)
        }}
      />

      {/* Panel de pruebas para admin: solo llega a existir en el DOM si
          esAdmin (ver tocarSaldo) — nada que un usuario normal pueda
          "encontrar" inspeccionando el árbol, ni con esAdmin en false. */}
      {esAdmin && panelAdminAbierto && (
        <div
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: 20, zIndex: 300,
          }}
          onClick={() => setPanelAdminAbierto(false)}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              width: '100%', maxWidth: 320,
              background: 'var(--surface)',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: 16,
              padding: 20,
              display: 'flex', flexDirection: 'column', gap: 14,
              boxShadow: '0 20px 50px -12px rgba(0,0,0,0.6)',
            }}
          >
            <div>
              <p style={{ margin: 0, fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)' }}>
                Solo admin · pruebas
              </p>
              <p style={{ margin: '2px 0 0', fontSize: '0.95rem', fontWeight: 700, color: 'var(--text)' }}>
                Saldo actual: {coins} monedas
              </p>
            </div>

            <input
              type="number"
              inputMode="numeric"
              min={1}
              value={montoAdmin}
              onChange={e => setMontoAdmin(e.target.value)}
              style={{
                width: '100%', minHeight: 44, borderRadius: 10,
                border: '1px solid rgba(255,255,255,0.12)',
                background: 'var(--surface2)', color: 'var(--text)',
                fontSize: '1rem', fontWeight: 600, padding: '0 14px',
              }}
            />

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                onClick={() => aplicarAjusteAdmin(1)}
                style={{
                  flex: 1, minHeight: 44, borderRadius: 10, border: 'none',
                  background: 'var(--correct)', color: '#04140c',
                  fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer',
                }}
              >
                + Añadir
              </button>
              <button
                type="button"
                onClick={() => aplicarAjusteAdmin(-1)}
                style={{
                  flex: 1, minHeight: 44, borderRadius: 10, border: 'none',
                  background: 'var(--wrong)', color: '#2a0a0a',
                  fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer',
                }}
              >
                − Quitar
              </button>
            </div>

            <button
              type="button"
              onClick={() => setPanelAdminAbierto(false)}
              style={{
                minHeight: 44, borderRadius: 10, border: 'none',
                background: 'transparent', color: 'var(--text-muted)',
                fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer',
              }}
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}