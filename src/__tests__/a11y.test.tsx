import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Chip, PrimaryButton, ProgressBar, Segmented, Toggle } from '../components/ui';

describe('accessible UI primitives', () => {
  it('chips are buttons that announce their selected state', async () => {
    await render(<Chip label="Hormiga" selected onPress={() => {}} />);
    const chip = screen.getByRole('button', { name: 'Hormiga' });
    expect(chip.props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
  });

  it('toggles are switches with a name and checked state', async () => {
    const onChange = jest.fn();
    await render(<Toggle value={false} onChange={onChange} label="Gasto hormiga" />);
    const sw = screen.getByRole('switch', { name: 'Gasto hormiga' });
    expect(sw.props.accessibilityState).toEqual(expect.objectContaining({ checked: false }));
    await fireEvent.press(sw);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('segmented controls are tabs with one selected', async () => {
    await render(
      <Segmented
        options={[
          { key: 'a', label: 'Lista' },
          { key: 'b', label: 'Calendario' },
        ]}
        value="b"
        onChange={() => {}}
      />,
    );
    expect(screen.getByRole('tab', { name: 'Calendario' }).props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
    expect(screen.getByRole('tab', { name: 'Lista' }).props.accessibilityState).toEqual(
      expect.objectContaining({ selected: false }),
    );
  });

  it('disabled buttons say so', async () => {
    await render(<PrimaryButton label="Guardar" onPress={() => {}} disabled />);
    expect(screen.getByRole('button', { name: 'Guardar' }).props.accessibilityState).toEqual(
      expect.objectContaining({ disabled: true }),
    );
  });

  it('progress bars expose their percentage', async () => {
    await render(<ProgressBar value={0.71} />);
    expect(screen.getByRole('progressbar').props.accessibilityValue).toEqual({ min: 0, max: 100, now: 71 });
  });
});
