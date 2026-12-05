// frontendUrl.ts
// Los edge functions se despliegan UNA sola vez (no hay un ambiente de
// Supabase por cada frontend), así que la variable de entorno FRONTEND_URL
// solo puede tener un valor fijo a la vez. Eso rompía las pruebas: si
// FRONTEND_URL apuntaba a producción (Vercel), un checkout iniciado desde
// localhost regresaba a Vercel tras pagar; si apuntaba a localhost, un
// usuario real en producción (o alguien probando desde el celular vía el
// túnel de ngrok, ver vite.config.js) terminaba redirigido a localhost.
//
// La solución: el navegador SIEMPRE manda el header `Origin` en un fetch
// cross-origin (como el que hace el frontend hacia *.supabase.co) — no se
// puede falsificar desde JS del lado del cliente, así que sirve para saber
// desde dónde se originó la llamada sin que el cliente tenga que mandar
// nada explícito en el body. Se valida contra una lista blanca (no se
// confía ciegamente en el Origin) para no abrir un open-redirect a través
// de Stripe: cualquier dominio fuera de la lista cae al FRONTEND_URL fijo
// de siempre.
//
// Nota: la lista antes aceptaba CUALQUIER subdominio de '.vercel.app' o
// '.ngrok-free.dev' (dominios públicos multi-tenant) vía `endsWith` — eso
// dejaba colar un Origin forjado (una llamada directa, no desde el
// navegador real) apuntando a un subdominio que un atacante ya controla,
// tanto en el redirectTo del magic link de admin como en success_url/
// cancel_url de Stripe. Ahora son hostnames exactos, uno por entorno real.
const ORIGENES_PERMITIDOS = new Set([
  'prepa-app-iota.vercel.app',
  'prepaapp.fujab13.workers.dev', // Host anterior, conservado para compatibilidad durante la transición.
  'prepaiq.fujab13.workers.dev',
  'skid-uncolored-napped.ngrok-free.dev',
])

function esOrigenPermitido(origin: string): boolean {
  try {
    const url = new URL(origin)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return false
    if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return true
    return ORIGENES_PERMITIDOS.has(url.hostname)
  } catch {
    return false
  }
}

export function resolverFrontendUrl(req: Request): string {
  const origin = req.headers.get('Origin')
  if (origin && esOrigenPermitido(origin)) {
    return origin
  }
  return Deno.env.get('FRONTEND_URL') ?? 'http://localhost:5173'
}
