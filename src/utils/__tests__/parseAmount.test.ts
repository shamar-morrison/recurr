import { parseAmount } from '../parseAmount';

it('reads plain amounts', () => {
  expect(parseAmount('15.49')).toBe(15.49);
  expect(parseAmount(' 12 ')).toBe(12);
  expect(parseAmount('.5')).toBe(0.5);
  expect(parseAmount('15.')).toBe(15);
  expect(parseAmount('0')).toBe(0);
});

it('reads a decimal comma, as Spanish keyboards type it', () => {
  expect(parseAmount('9,99')).toBe(9.99);
  expect(parseAmount('59,5')).toBe(59.5);
});

it('reads thousands grouping', () => {
  expect(parseAmount('1,234.50')).toBe(1234.5);
  expect(parseAmount('12,345')).toBe(12345);
});

it('ignores currency symbols and spaces', () => {
  expect(parseAmount('$ 15.49')).toBe(15.49);
  expect(parseAmount('€9,99')).toBe(9.99);
  expect(parseAmount('£1,234.50')).toBe(1234.5);
  expect(parseAmount('9,99 €')).toBe(9.99);
});

it('rejects what it can’t read for certain, rather than guessing', () => {
  for (const text of [
    '',
    ' ',
    'abc',
    '12abc',
    '-5',
    '9,9,9',
    '1,2345',
    '1.2.3',
    '.',
    ',',
    '1/2',
    '1+1',
    '(5)',
    '5%',
  ])
    expect(parseAmount(text)).toBeNaN();
});
