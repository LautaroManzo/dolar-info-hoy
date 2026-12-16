import type { VariationData, DolarResponse } from '../types/dolar';
import { API_DOLAR_AMBITO } from '../constants/api';
import { toApiCasa } from '../constants/dolarTypes';

export type { VariationData, DolarResponse };

export interface DolarData {
  compra: number;
  venta: number;
  fechaActualizacion: string;
  variacion: number;
  casa: string;
}

export interface FetchDolarsResult {
  data: DolarData[];
  isStale: boolean;
  staleAt?: string;
}
const REVALIDATE_SECONDS = 300;
const TZ_BA = 'America/Argentina/Buenos_Aires';
const FETCH_TIMEOUT_MS = 5000;

let memCache: { data: DolarData[]; formattedAt: string } | null = null;

const getSign = (n: number): "up" | "down" | "neutral" => (n > 0 ? "up" : n < 0 ? "down" : "neutral");

function formatFechaHoraArgentina(fechaISO: string): string {
  if (!fechaISO) return "—";
  const fecha = new Date(fechaISO);
  const formatter = new Intl.DateTimeFormat('es-AR', {
    timeZone: TZ_BA,
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(formatter.formatToParts(fecha).map(p => [p.type, p.value]));
  return `${parts.day}/${parts.month} ${parts.hour}:${parts.minute} hs`;
}

function validateDolarData(data: unknown): DolarData[] {
  if (!Array.isArray(data)) return [];
  return data.filter(
    (item): item is DolarData =>
      typeof item === 'object' && item !== null &&
      typeof item.compra === 'number' &&
      typeof item.venta === 'number' &&
      typeof item.casa === 'string'
  );
}

async function fetchJson<T>(url: string, revalidateTime: number = REVALIDATE_SECONDS): Promise<T> {
  const controller = new AbortController();
  const tid = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { next: { revalidate: revalidateTime }, signal: controller.signal });
    clearTimeout(tid);
    if (!res.ok) throw new Error(`Error en fetch: ${res.status}`);
    return res.json();
  } catch (err) {
    clearTimeout(tid);
    throw err;
  }
}

function formatNowArgentina(): string {
  return new Intl.DateTimeFormat('es-AR', {
    timeZone: TZ_BA,
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date()).replace(',', '');
}

export async function fetchAllDolars(): Promise<FetchDolarsResult> {
  if (process.env.FORCE_API_FAILURE === 'true') {
    if (memCache) return { data: memCache.data, isStale: true, staleAt: memCache.formattedAt };
    throw new Error('API no disponible (forzado) y sin datos en caché');
  }
  try {
    const raw = await fetchJson<unknown>(API_DOLAR_AMBITO, REVALIDATE_SECONDS);
    const data = validateDolarData(raw);
    if (data.length === 0) throw new Error('API devolvió datos inválidos');
    memCache = { data, formattedAt: formatNowArgentina() };
    return { data, isStale: false };
  } catch {
    if (memCache) {
      return { data: memCache.data, isStale: true, staleAt: memCache.formattedAt };
    }
    throw new Error('API no disponible y sin datos en caché');
  }
}

export function processDolar(dolarData: DolarData): DolarResponse {
  const spread = dolarData.venta - dolarData.compra;
  const variacionPercent = dolarData.variacion || 0;

  const buyVariation: VariationData = {
    percent: Number(variacionPercent.toFixed(2)),
    percentAbs: Number(Math.abs(variacionPercent).toFixed(2)),
    sign: getSign(variacionPercent),
    dailyDiff: Number((dolarData.venta * variacionPercent / 100).toFixed(2)),
    dailyDiffSign: getSign(variacionPercent)
  };

  return {
    buy: dolarData.compra,
    sell: dolarData.venta,
    buyVariation,
    spread: Number(spread.toFixed(2)),
    spreadSign: getSign(spread),
    fechaActualizacion: dolarData.fechaActualizacion,
    horaActualizacion: formatFechaHoraArgentina(dolarData.fechaActualizacion),
  };
}

export async function getDolar(type: string): Promise<DolarResponse & { isStale: boolean; staleAt?: string }> {
  const { data: allDolars, isStale, staleAt } = await fetchAllDolars();
  const apiCasa = toApiCasa(type);
  const dolarData = allDolars.find(d => d.casa === apiCasa);
  if (!dolarData) throw new Error(`No se encontró el tipo de dólar: ${apiCasa}`);
  return { ...processDolar(dolarData), isStale, staleAt };
}