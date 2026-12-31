import React, { useState } from 'react';
import NumericFormat from '../../src/numeric_format';
import { render, simulateKeyInput, simulateBlurEvent } from '../test_util';

function Input({
  valueOverride,
  initialValue,
  allowLeadingZeros,
  allowNegative,
  decimalScale = 2,
  fixedDecimalScale = false,
  suffix = 'x',
  decimalSeparator = '.',
  onValueChange,
}) {
  const [values, setValues] = useState({ floatValue: initialValue });
  return (
    <NumericFormat
      value={valueOverride === undefined ? values.floatValue : valueOverride}
      suffix={suffix}
      decimalSeparator={decimalSeparator}
      decimalScale={decimalScale}
      fixedDecimalScale={fixedDecimalScale}
      allowLeadingZeros={allowLeadingZeros}
      allowNegative={allowNegative}
      onValueChange={(next, sourceInfo) => {
        setValues(next);
        onValueChange?.(next, sourceInfo);
      }}
    />
  );
}

describe('NumericFormat controlled floating-point value', () => {
  it('keeps a typed trailing decimal zero when the parent stores floatValue (#895)', async () => {
    const onValueChange = vi.fn();
    const { input, user } = await render(<Input onValueChange={onValueChange} />);
    await simulateKeyInput(user, input, '5.08', 0);
    expect(input).toHaveValue('5.08x');
    onValueChange.mockClear();
    await simulateKeyInput(user, input, '{Backspace}', 4);
    expect(input).toHaveValue('5.0x');
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenLastCalledWith(
      { formattedValue: '5.0x', value: '5.0', floatValue: 5 },
      expect.objectContaining({ source: 'event' }),
    );
    await simulateKeyInput(user, input, '9', 3);
    expect(input).toHaveValue('5.09x');
  });

  it('keeps typed trailing zeros when display props change, without overriding precision', async () => {
    const { input, user, rerender } = await render(<Input decimalScale={3} />);
    await simulateKeyInput(user, input, '5.100', 0);
    expect(input).toHaveValue('5.100x');
    rerender(<Input suffix="kg" decimalScale={3} />);
    expect(input).toHaveValue('5.100kg');
    rerender(<Input suffix="kg" decimalScale={1} />);
    expect(input).toHaveValue('5.1kg');
  });

  it('does not preserve prior zeros when a different numeric value or an explicit string arrives', async () => {
    const { input, user, rerender } = await render(<Input />);
    await simulateKeyInput(user, input, '5.00', 0);
    expect(input).toHaveValue('5.00x');
    rerender(<Input valueOverride="5" />);
    expect(input).toHaveValue('5x');
    rerender(<Input />);
    await simulateKeyInput(user, input, '.0', 1);
    expect(input).toHaveValue('5.0x');
    rerender(<Input valueOverride={6} />);
    expect(input).toHaveValue('6x');
  });

  it('does not retain padding from a prop-derived fixed decimal scale when fixed scale is disabled', async () => {
    const onValueChange = vi.fn();
    const { input, rerender } = await render(
      <NumericFormat value={5} decimalScale={2} fixedDecimalScale onValueChange={onValueChange} />,
    );
    expect(input).toHaveValue('5.00');
    expect(onValueChange).not.toHaveBeenCalled();
    rerender(<NumericFormat value={5} decimalScale={2} onValueChange={onValueChange} />);
    expect(input).toHaveValue('5');
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenLastCalledWith(
      { formattedValue: '5', value: '5', floatValue: 5 },
      { event: undefined, source: 'prop' },
    );
  });

  it('does not retain fixed-scale generated padding after typing', async () => {
    const { input, user, rerender } = await render(<Input fixedDecimalScale />);
    await simulateKeyInput(user, input, '5', 0);
    expect(input).toHaveValue('5.00x');
    rerender(<Input />);
    expect(input).toHaveValue('5x');
  });

  it('respects switching from an explicit controlled numeric string to a number', async () => {
    const onValueChange = vi.fn();
    const { input, rerender } = await render(
      <NumericFormat value="5.00" valueIsNumericString onValueChange={onValueChange} />,
    );
    expect(input).toHaveValue('5.00');
    expect(onValueChange).not.toHaveBeenCalled();
    rerender(<NumericFormat value={5} onValueChange={onValueChange} />);
    expect(input).toHaveValue('5');
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenLastCalledWith(
      { formattedValue: '5', value: '5', floatValue: 5 },
      { event: undefined, source: 'prop' },
    );
  });

  it('respects switching from a default numeric string to a controlled number', async () => {
    const onValueChange = vi.fn();
    const { input, rerender } = await render(
      <NumericFormat defaultValue="5.00" valueIsNumericString onValueChange={onValueChange} />,
    );
    expect(input).toHaveValue('5.00');
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenLastCalledWith(
      { formattedValue: '5.00', value: '5.00', floatValue: 5 },
      { event: undefined, source: 'prop' },
    );
    rerender(<NumericFormat value={5} onValueChange={onValueChange} />);
    expect(input).toHaveValue('5');
    expect(onValueChange).toHaveBeenCalledTimes(2);
    expect(onValueChange).toHaveBeenLastCalledWith(
      { formattedValue: '5', value: '5', floatValue: 5 },
      { event: undefined, source: 'prop' },
    );
  });

  it('preserves trailing zeros in negative, nonzero numbers', async () => {
    const { input, user } = await render(<Input />);
    await simulateKeyInput(user, input, '-5.08', 0);
    expect(input).toHaveValue('-5.08x');
    await simulateKeyInput(user, input, '{Backspace}', 5);
    expect(input).toHaveValue('-5.0x');
  });

  it('preserves the decimal separator and caret after deleting the final fractional zero', async () => {
    const onValueChange = vi.fn();
    const { input, user } = await render(<Input initialValue={5} onValueChange={onValueChange} />);
    await simulateKeyInput(user, input, '.0', 1);
    expect(input).toHaveValue('5.0x');
    onValueChange.mockClear();
    await simulateKeyInput(user, input, '{Backspace}', 3);
    expect(input).toHaveValue('5.x');
    expect(input.selectionStart).toBe(2);
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenLastCalledWith(
      { formattedValue: '5.x', value: '5.', floatValue: 5 },
      expect.objectContaining({ source: 'event' }),
    );
    await simulateKeyInput(user, input, '8');
    expect(input).toHaveValue('5.8x');
  });

  it('preserves negative zero while editing a controlled float', async () => {
    const onValueChange = vi.fn();
    const { input, user } = await render(<Input initialValue={0} onValueChange={onValueChange} />);
    await simulateKeyInput(user, input, '.0', 1);
    expect(input).toHaveValue('0.0x');
    onValueChange.mockClear();
    await simulateKeyInput(user, input, '-', 0);
    expect(input).toHaveValue('-0.0x');
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenLastCalledWith(
      { formattedValue: '-0.0x', value: '-0.0', floatValue: -0 },
      expect.objectContaining({ source: 'event' }),
    );
  });

  it('keeps the separator when toggling the sign of zero during editing', async () => {
    const onValueChange = vi.fn();
    const { input, user } = await render(<Input initialValue={0} onValueChange={onValueChange} />);
    await simulateKeyInput(user, input, '.', 1);
    expect(input).toHaveValue('0.x');
    await simulateKeyInput(user, input, '-', 0);
    expect(input).toHaveValue('-0.x');
    expect(onValueChange).toHaveBeenCalledTimes(2);
    expect(onValueChange).toHaveBeenLastCalledWith(
      { formattedValue: '-0.x', value: '-0.', floatValue: -0 },
      expect.objectContaining({ source: 'event' }),
    );
    await simulateKeyInput(user, input, '5', 3);
    expect(input).toHaveValue('-0.5x');
  });

  it('preserves leading zeros while editing and on blur when permitted', async () => {
    const onValueChange = vi.fn();
    const { input, user } = await render(
      <Input initialValue={0} allowLeadingZeros onValueChange={onValueChange} />,
    );
    await simulateKeyInput(user, input, '.0', 1);
    expect(input).toHaveValue('0.0x');
    onValueChange.mockClear();
    await simulateKeyInput(user, input, '0', 0);
    expect(input).toHaveValue('00.0x');
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenLastCalledWith(
      { formattedValue: '00.0x', value: '00.0', floatValue: 0 },
      expect.objectContaining({ source: 'event' }),
    );
    simulateBlurEvent(input);
    expect(input).toHaveValue('00.0x');
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it('cleans leading zeros on blur when allowLeadingZeros is false', async () => {
    const { input, user } = await render(<Input initialValue={0} allowLeadingZeros={false} />);
    await simulateKeyInput(user, input, '.0', 1);
    await simulateKeyInput(user, input, '0', 0);
    expect(input).toHaveValue('00.0x');
    simulateBlurEvent(input);
    expect(input).toHaveValue('0.0x');
  });

  it('preserves omitted integer digits with a decimal value and normalizes them on blur', async () => {
    const { input, user } = await render(<Input />);
    await simulateKeyInput(user, input, '.0', 0);
    expect(input).toHaveValue('.0x');
    await simulateKeyInput(user, input, '-', 0);
    expect(input).toHaveValue('-.0x');
    simulateBlurEvent(input);
    expect(input).toHaveValue('-0.0x');
  });

  it('honors a change to allowNegative while a negative zero is displayed', async () => {
    const { input, user, rerender } = await render(<Input initialValue={0} />);
    await simulateKeyInput(user, input, '.0', 1);
    await simulateKeyInput(user, input, '-', 0);
    expect(input).toHaveValue('-0.0x');
    rerender(<Input initialValue={0} allowNegative={false} />);
    expect(input).toHaveValue('0x');
  });

  it('does not preserve different decimals that round to the same JavaScript number on a prop change', async () => {
    const { input, user, rerender } = await render(
      <Input initialValue={1} valueOverride={1} decimalScale={19} />,
    );
    await simulateKeyInput(user, input, '.0', 1);
    expect(input).toHaveValue('1.0x');
    await simulateKeyInput(user, input, '00000000000000010', 3);
    expect(input).toHaveValue('1.000000000000000010x');
    rerender(<Input initialValue={1} valueOverride={1} decimalScale={19} suffix="kg" />);
    expect(input).toHaveValue('1kg');
  });

  it('does not reset a new edit just because preservation ended with an unchanged numeric prop', async () => {
    const onValueChange = vi.fn();
    const { input, user, rerender } = await render(
      <NumericFormat value={5} suffix="x" decimalScale={2} onValueChange={onValueChange} />,
    );
    await simulateKeyInput(user, input, '.0', 1);
    expect(input).toHaveValue('5.0x');
    onValueChange.mockClear();
    await simulateKeyInput(user, input, '8', 3);
    expect(input).toHaveValue('5.08x');
    expect(input.selectionStart).toBe(4);
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith(
      { formattedValue: '5.08x', value: '5.08', floatValue: 5.08 },
      expect.objectContaining({ source: 'event' }),
    );
    rerender(<NumericFormat value={7} suffix="x" decimalScale={2} onValueChange={onValueChange} />);
    expect(input).toHaveValue('7x');
    expect(onValueChange).toHaveBeenLastCalledWith(
      { formattedValue: '7x', value: '7', floatValue: 7 },
      { event: undefined, source: 'prop' },
    );
  });

  it('clears input provenance when an explicit controlled string shows the same decimal', async () => {
    const { input, user, rerender } = await render(<Input initialValue={5} />);
    await simulateKeyInput(user, input, '.0', 1);
    expect(input).toHaveValue('5.0x');
    rerender(<Input initialValue={5} valueOverride="5.0" />);
    expect(input).toHaveValue('5.0x');
    rerender(<Input initialValue={5} valueOverride={5} />);
    expect(input).toHaveValue('5x');
  });

  it('preserves a localized decimal separator and caret when deleting the final zero', async () => {
    const { input, user } = await render(<Input initialValue={5} decimalSeparator="," />);
    await simulateKeyInput(user, input, ',0', 1);
    expect(input).toHaveValue('5,0x');
    await simulateKeyInput(user, input, '{Backspace}', 3);
    expect(input).toHaveValue('5,x');
    expect(input.selectionStart).toBe(2);
    await simulateKeyInput(user, input, '8');
    expect(input).toHaveValue('5,8x');
  });

  it('does not preserve an intermediate separator when decimalScale becomes zero', async () => {
    const { input, user, rerender } = await render(<Input initialValue={5} />);
    await simulateKeyInput(user, input, '.0', 1);
    await simulateKeyInput(user, input, '{Backspace}', 3);
    expect(input).toHaveValue('5.x');
    rerender(<Input initialValue={5} decimalScale={0} />);
    expect(input).toHaveValue('5x');
  });

  it('handles a localized separator and does not lose zero on blur', async () => {
    const { input, user } = await render(<Input decimalSeparator="," />);
    await simulateKeyInput(user, input, '5,08', 0);
    expect(input).toHaveValue('5,08x');
    await simulateKeyInput(user, input, '{Backspace}', 4);
    expect(input).toHaveValue('5,0x');
    simulateBlurEvent(input);
    expect(input).toHaveValue('5,0x');
  });
});
