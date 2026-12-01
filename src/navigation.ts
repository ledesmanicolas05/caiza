import type { Horizon, MovementsPreset, TabKey } from './types';

/** Route for each dock tab (src/app/(tabs)). */
export const TAB_HREF: Record<TabKey, '/' | '/movimientos' | '/tarjetas' | '/pareja'> = {
  inicio: '/',
  movimientos: '/movimientos',
  tarjetas: '/tarjetas',
  pareja: '/pareja',
};

/** Search params used to open Movimientos with filters already applied. */
export type MovementsParams = {
  mode?: string;
  horizon?: string;
  hormiga?: string;
  /** Changes on every jump so the screen resets even with the same filters. */
  n?: string;
};

const HORIZONS: Horizon[] = ['diario', 'mensual', 'anual'];

export function presetToParams(preset: MovementsPreset, nonce = Date.now()): MovementsParams {
  return {
    ...(preset.mode ? { mode: preset.mode } : {}),
    ...(preset.horizon ? { horizon: preset.horizon } : {}),
    ...(preset.hormiga ? { hormiga: '1' } : {}),
    n: String(nonce),
  };
}

/** Reads untrusted URL params back into a preset, ignoring unknown values. */
export function paramsToPreset(params: MovementsParams): MovementsPreset {
  const preset: MovementsPreset = {};
  if (params.mode === 'lista' || params.mode === 'calendario') preset.mode = params.mode;
  if (params.horizon && (HORIZONS as string[]).includes(params.horizon)) preset.horizon = params.horizon as Horizon;
  if (params.hormiga === '1') preset.hormiga = true;
  return preset;
}
