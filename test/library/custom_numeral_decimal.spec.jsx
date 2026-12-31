import React, { useState } from 'react';
import NumberFormatBase from '../../src/number_format_base';
import { useNumericFormat } from '../../src/numeric_format';
import { render, simulateKeyInput } from '../test_util';

// Same extension mechanism shown by the custom numeral documentation.
const persianNumerals = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
const arabicNumerals = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
function CustomNumeralNumericFormat({ numerals = persianNumerals, ...props }) {
  const { format, removeFormatting, isCharacterSame, ...rest } = useNumericFormat(props);
  const customFormat = (value) => format(value).replace(/\d/g, (char) => numerals[Number(char)]);
  const customRemove = (value) =>
    removeFormatting(
      value.replace(new RegExp(numerals.join('|'), 'g'), (char) => numerals.indexOf(char)),
    );
  const customSame = (meta) => {
    const { currentValue, formattedValue, currentValueIndex, formattedValueIndex } = meta;
    const currentChar = currentValue[currentValueIndex];
    const formattedChar = formattedValue[formattedValueIndex];
    return (
      isCharacterSame(meta) ||
      (numerals[Number(currentChar)] ?? currentChar) ===
        (numerals[Number(formattedChar)] ?? formattedChar)
    );
  };
  return (
    <NumberFormatBase
      {...rest}
      format={customFormat}
      removeFormatting={customRemove}
      isCharacterSame={customSame}
    />
  );
}

function Controlled({ valueOverride, initialValue = 5, onValueChange, ...props }) {
  const [value, setValue] = useState(initialValue);
  return (
    <CustomNumeralNumericFormat
      {...props}
      value={valueOverride ?? value}
      onValueChange={(next, sourceInfo) => {
        setValue(next.floatValue);
        onValueChange?.(next, sourceInfo);
      }}
    />
  );
}

describe('NumericFormat custom numerals with controlled decimal values', () => {
  it('keeps separator, fractional zero and caret when the numeric prop remains 5', async () => {
    const onValueChange = vi.fn();
    const { input, user, rerender } = await render(
      <CustomNumeralNumericFormat value={5} onValueChange={onValueChange} />,
    );
    expect(input).toHaveValue('۵');
    await simulateKeyInput(user, input, '.', 1);
    expect(input).toHaveValue('۵.');
    expect(input.selectionStart).toBe(2);
    await simulateKeyInput(user, input, '0', 2);
    expect(input).toHaveValue('۵.۰');
    expect(input.selectionStart).toBe(3);
    onValueChange.mockClear();
    await simulateKeyInput(user, input, '8', 3);
    expect(input).toHaveValue('۵.۰۸');
    expect(input.selectionStart).toBe(4);
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenLastCalledWith(
      { formattedValue: '۵.۰۸', value: '5.08', floatValue: 5.08 },
      expect.objectContaining({ source: 'event' }),
    );
    rerender(<CustomNumeralNumericFormat value={7} onValueChange={onValueChange} />);
    expect(input).toHaveValue('۷');
  });
  it('keeps fractional zero after backspace when the parent stores floatValue', async () => {
    const onValueChange = vi.fn();
    const { input, user } = await render(<Controlled onValueChange={onValueChange} />);
    await simulateKeyInput(user, input, '.08', 1);
    expect(input).toHaveValue('۵.۰۸');
    onValueChange.mockClear();
    await simulateKeyInput(user, input, '{Backspace}', 4);
    expect(input).toHaveValue('۵.۰');
    expect(input.selectionStart).toBe(3);
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenLastCalledWith(
      { formattedValue: '۵.۰', value: '5.0', floatValue: 5 },
      expect.objectContaining({ source: 'event' }),
    );
    onValueChange.mockClear();
    await simulateKeyInput(user, input, '{Backspace}', 3);
    expect(input).toHaveValue('۵.');
    expect(input.selectionStart).toBe(2);
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenLastCalledWith(
      { formattedValue: '۵.', value: '5.', floatValue: 5 },
      expect.objectContaining({ source: 'event' }),
    );
    await simulateKeyInput(user, input, '9', 2);
    expect(input).toHaveValue('۵.۹');
  });
  it('respects sign and precision props for localized intermediate forms', async () => {
    const { input, user, rerender } = await render(<Controlled initialValue={0} />);
    await simulateKeyInput(user, input, '.0', 1);
    await simulateKeyInput(user, input, '-', 0);
    expect(input).toHaveValue('-۰.۰');
    rerender(<Controlled initialValue={0} allowNegative={false} />);
    expect(input).toHaveValue('۰');
    await simulateKeyInput(user, input, '.', 1);
    expect(input).toHaveValue('۰.');
    rerender(<Controlled initialValue={0} allowNegative={false} decimalScale={0} />);
    expect(input).toHaveValue('۰');
  });
  it('preserves equivalent decimal digits on display changes but resets on a different number or explicit string', async () => {
    const { input, user, rerender } = await render(<Controlled decimalScale={3} />);
    await simulateKeyInput(user, input, '.100', 1);
    expect(input).toHaveValue('۵.۱۰۰');
    rerender(<Controlled decimalScale={3} suffix="kg" />);
    expect(input).toHaveValue('۵.۱۰۰kg');
    rerender(<Controlled decimalScale={1} suffix="kg" />);
    expect(input).toHaveValue('۵.۱kg');
    rerender(<Controlled valueOverride="5" decimalScale={1} />);
    expect(input).toHaveValue('۵');
    rerender(<Controlled valueOverride={6} decimalScale={1} />);
    expect(input).toHaveValue('۶');
  });
  it('retains the numeric value when a custom formatter changes its supported glyph set', async () => {
    const onValueChange = vi.fn();
    const { input, user, rerender } = await render(<Controlled onValueChange={onValueChange} />);
    await simulateKeyInput(user, input, '.0', 1);
    expect(input).toHaveValue('۵.۰');
    onValueChange.mockClear();
    rerender(<Controlled numerals={arabicNumerals} onValueChange={onValueChange} />);
    expect(input).toHaveValue('٥.٠');
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenLastCalledWith(
      { formattedValue: '٥.٠', value: '5.0', floatValue: 5 },
      expect.objectContaining({ source: 'prop' }),
    );
    await simulateKeyInput(user, input, '9', 3);
    expect(input).toHaveValue('٥.٠٩');
    rerender(<Controlled numerals={persianNumerals} onValueChange={onValueChange} />);
    expect(input).toHaveValue('۵.۰۹');
  });
});
