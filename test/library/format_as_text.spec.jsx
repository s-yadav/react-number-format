import React from 'react';
import { render, screen } from '@testing-library/react';

import NumericFormat from '../../src/numeric_format';
import PatternFormat from '../../src/pattern_format';

/*** format_number input as text ****/
describe('NumberFormat as text', () => {
  it('should format numbers to currency', () => {
    render(
      <NumericFormat value={2456981} displayType={'text'} thousandSeparator={true} prefix={'$'} />,
    );

    const span = screen.getByText(/\$2,456,981/);
    expect(span).toBeVisible();
  });

  it('should format as given format', () => {
    render(
      <PatternFormat value={4111111111111111} displayType={'text'} format="#### #### #### ####" />,
    );

    const span = screen.getByText(/4111 1111 1111 1111/);
    expect(span).toBeVisible();
  });

  it('should format as given format when input is string', () => {
    render(
      <PatternFormat
        value="4111111111111111"
        valueIsNumericString
        displayType={'text'}
        format="#### #### #### ####"
      />,
    );

    const span = screen.getByText(/4111 1111 1111 1111/);
    expect(span).toBeVisible();
  });

  it('should format as given format when input length is less than format length', () => {
    render(
      <PatternFormat
        value="41111111111111"
        valueIsNumericString
        displayType={'text'}
        format="#### #### #### ####"
      />,
    );

    const span = screen.getByText(/4111 1111 1111 11  /, {
      collapseWhitespace: false,
      trim: false,
    });
    expect(span).toBeVisible();
  });

  it('should format as given format with mask', () => {
    render(
      <PatternFormat
        value="41111111111111"
        valueIsNumericString
        displayType={'text'}
        format="#### #### #### ####"
        mask="_"
      />,
    );

    const span = screen.getByText('4111 1111 1111 11__');
    expect(span).toBeVisible();
  });

  it('should limit decimal scale to given value', () => {
    const { rerender } = render(
      <NumericFormat value={4111.344} displayType={'text'} decimalScale={2} />,
    );

    const span = screen.getByText('4111.34');
    expect(span).toBeVisible();

    rerender(<NumericFormat value={4111.358} displayType={'text'} decimalScale={2} />);

    expect(span.textContent).toEqual('4111.36');
  });

  it.each([
    [{ value: 2.825 }, '2.83'],
    [{ value: -1.005 }, '-1.00'],
    [{ value: 0.175 }, '0.17'],
    [{ defaultValue: 99.995 }, '100.00'],
    [{ value: '9007199254740993.999' }, '9007199254740994.00'],
  ])('should round %o to two decimal places (#415)', (props, expected) => {
    render(<NumericFormat {...props} displayType="text" decimalScale={2} />);

    expect(screen.getByText(expected)).toBeVisible();
  });

  it('should add zeros if fixedDecimalScale is provided', () => {
    const { rerender } = render(
      <NumericFormat
        value="4111.11"
        valueIsNumericString
        displayType={'text'}
        decimalScale={4}
        fixedDecimalScale={true}
      />,
    );

    const span = screen.getByText('4111.1100');
    expect(span).toBeVisible();

    rerender(
      <NumericFormat
        value="4111.11"
        valueIsNumericString
        displayType={'text'}
        decimalScale={1}
        fixedDecimalScale={true}
      />,
    );
    expect(span.textContent).toEqual('4111.1');
  });

  it('should accept custom renderText method', () => {
    render(
      <NumericFormat
        value="4111.11"
        valueIsNumericString
        thousandSeparator=","
        renderText={(value) => <div data-testid="rnf-renderText-div">{value}</div>}
        displayType={'text'}
      />,
    );

    const div = screen.getByTestId('rnf-renderText-div');
    expect(div.textContent).toEqual('4,111.11');
  });
});
