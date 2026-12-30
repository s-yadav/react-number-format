import React, { useState } from 'react';
import NumericFormat from '../../src/numeric_format';
import { render, simulateKeyInput, simulateBlurEvent } from '../test_util';

function Input({
  valueOverride,
  decimalScale = 2,
  fixedDecimalScale = false,
  suffix = 'x',
  decimalSeparator = '.',
  onValueChange,
}) {
  const [values, setValues] = useState({});
  return (
    <NumericFormat
      value={valueOverride === undefined ? values.floatValue : valueOverride}
      suffix={suffix}
      decimalSeparator={decimalSeparator}
      decimalScale={decimalScale}
      fixedDecimalScale={fixedDecimalScale}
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
