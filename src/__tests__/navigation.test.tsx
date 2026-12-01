import { beforeEach, describe, expect, it } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { paramsToPreset, presetToParams } from '../navigation';

describe('movements params', () => {
  it('round-trips a preset through URL params', () => {
    const params = presetToParams({ mode: 'lista', horizon: 'anual', hormiga: true }, 42);
    expect(params).toEqual({ mode: 'lista', horizon: 'anual', hormiga: '1', n: '42' });
    expect(paramsToPreset(params)).toEqual({ mode: 'lista', horizon: 'anual', hormiga: true });
  });

  it('ignores unknown values coming from a URL', () => {
    expect(paramsToPreset({ mode: 'x', horizon: 'semanal', hormiga: 'true' })).toEqual({});
  });
});

describe('app routes', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('opens on Inicio and switches tabs from the floating dock', async () => {
    await renderRouter('./src/app', { initialUrl: '/' });
    expect(await screen.findByText('Disponible este mes')).toBeTruthy();
    expect(screen).toHavePathname('/');

    await fireEvent.press(screen.getByLabelText('Tarjetas'));
    expect(await screen.findByText('LÍMITE TOTAL OCUPADO')).toBeTruthy();
    expect(screen).toHavePathname('/tarjetas');

    await fireEvent.press(screen.getByLabelText('Pareja'));
    expect(await screen.findByText('La pareja')).toBeTruthy();
    expect(screen).toHavePathname('/pareja');
  });

  it('jumps from Inicio to Movimientos with the hormiga filter on', async () => {
    const app = await renderRouter('./src/app', { initialUrl: '/' });
    await fireEvent.press(await screen.findByText('Gastos hormiga'));
    await waitFor(() => expect(screen).toHavePathname('/movimientos'));
    expect(app.getSearchParams().hormiga).toBe('1');
    // Only ant expenses are listed, so the "clear filters" counter shows one active filter.
    expect(await screen.findByText('Limpiar (1)')).toBeTruthy();
  });

  it('deep-links straight into the calendar', async () => {
    await renderRouter('./src/app', { initialUrl: '/movimientos?mode=calendario' });
    expect(await screen.findByText('Incluir gastos fijos')).toBeTruthy();
  });
});
