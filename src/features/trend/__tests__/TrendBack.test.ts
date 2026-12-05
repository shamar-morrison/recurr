import { changeText } from '../TrendBack';

jest.mock('react-native-gifted-charts', () => ({ LineChart: () => null }));

it('words the change since last month', () => {
  expect(changeText({ kind: 'up', percent: 12 })).toBe('▲ 12% vs last month');
  expect(changeText({ kind: 'down', percent: 8 })).toBe('▼ 8% vs last month');
  expect(changeText({ kind: 'same', percent: 0 })).toBe('Same as last month');
  expect(changeText({ kind: 'new' })).toBe('New this month');
  expect(changeText(null)).toBeNull();
});
