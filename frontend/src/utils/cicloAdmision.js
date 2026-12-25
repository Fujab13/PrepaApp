/**
 * Configuracion central de los ciclos de admision.
 *
 * Cada intervalo representa el periodo real durante el cual debe mostrarse
 * el ciclo identificado por "anio". Las fechas deben ser inclusivas.
 *
 * IMPORTANTE: estas son fechas de configuracion inicial. Antes de publicar
 * una convocatoria nueva, confirma el intervalo con la fuente oficial.
 */
export const CICLOS_ADMISION = [
  { anio: 2027, inicio: '2026-09-01', fin: '2027-08-31' },
  { anio: 2028, inicio: '2027-09-01', fin: '2028-08-31' },
  { anio: 2029, inicio: '2028-09-01', fin: '2029-08-31' },
]

function aFechaUtc(fecha) {
  if (fecha instanceof Date) {
    return new Date(Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()))
  }

  if (typeof fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    const [anio, mes, dia] = fecha.split('-').map(Number)
    const resultado = new Date(Date.UTC(anio, mes - 1, dia))

    if (
      resultado.getUTCFullYear() !== anio ||
      resultado.getUTCMonth() !== mes - 1 ||
      resultado.getUTCDate() !== dia
    ) {
      throw new Error(`Fecha de ciclo invalida: ${fecha}`)
    }

    return resultado
  }

  throw new Error('La fecha debe ser un objeto Date o una cadena YYYY-MM-DD')
}

function validarCiclo(ciclo) {
  if (!Number.isInteger(ciclo.anio) || ciclo.anio < 2000) {
    throw new Error(`Año de admision invalido: ${ciclo.anio}`)
  }

  const inicio = aFechaUtc(ciclo.inicio)
  const fin = aFechaUtc(ciclo.fin)

  if (inicio > fin) {
    throw new Error(`El inicio del ciclo ${ciclo.anio} debe ser anterior al fin`)
  }

  return { ...ciclo, inicioFecha: inicio, finFecha: fin }
}

export function obtenerCiclosAdmision(ciclos = CICLOS_ADMISION) {
  const validados = ciclos.map(validarCiclo)

  for (let indice = 1; indice < validados.length; indice += 1) {
    if (validados[indice].inicioFecha <= validados[indice - 1].finFecha) {
      throw new Error(
        `Los ciclos ${validados[indice - 1].anio} y ${validados[indice].anio} se solapan`
      )
    }
  }

  return validados
}

/**
 * Devuelve el ciclo vigente para una fecha.
 *
 * Si no hay un ciclo configurado para esa fecha, devuelve null. Esto evita
 * inventar un año o saltar silenciosamente a otro ciclo.
 */
export function obtenerCicloAdmision(fecha = new Date(), ciclos = CICLOS_ADMISION) {
  const fechaConsulta = aFechaUtc(fecha)

  return (
    obtenerCiclosAdmision(ciclos).find(
      (ciclo) =>
        fechaConsulta >= ciclo.inicioFecha &&
        fechaConsulta <= ciclo.finFecha
    ) || null
  )
}

/**
 * Forma simplificada lista para componentes y textos:
 * obtenerAnioAdmision() -> 2027
 *
 * Si no existe un ciclo configurado, devuelve null.
 */
export function obtenerAnioAdmision(fecha = new Date(), ciclos = CICLOS_ADMISION) {
  return obtenerCicloAdmision(fecha, ciclos)?.anio ?? null
}
