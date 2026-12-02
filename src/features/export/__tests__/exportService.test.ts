import { generateCSV, generateMarkdown } from '@/src/features/export/exportService';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';

jest.mock('expo-file-system', () => ({ File: jest.fn(), Paths: { cache: '' } }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));

const trial = makeSubscription({
  id: 't1',
  trialStartedAt: localDate(2026, 3, 10),
  trialEndsAt: localDate(2026, 3, 24),
  startDate: localDate(2026, 3, 24),
});
const plain = makeSubscription({ id: 'p1', serviceName: 'Spotify' });

describe('generateCSV', () => {
  it('appends trial columns after the existing ones', () => {
    const [header] = generateCSV([trial], 'DD/MM/YYYY').split('\n');
    const cols = header.split(',');
    expect(cols.slice(-4)).toEqual(['Created At', 'Updated At', 'Trial Started', 'Trial Ends']);
    expect(cols[0]).toBe('ID'); // existing positions unchanged
    expect(cols[7]).toBe('Start Date');
  });

  it('writes trial dates for trials and blanks otherwise', () => {
    const [, trialRow, plainRow] = generateCSV([trial, plain], 'DD/MM/YYYY').split('\n');
    expect(trialRow.endsWith(',10/03/2026,24/03/2026')).toBe(true);
    expect(plainRow.endsWith(',,')).toBe(true);
  });
});

describe('generateMarkdown', () => {
  it('adds a Trial Ends column', () => {
    const md = generateMarkdown([trial, plain]);
    expect(md).toContain('| Payment Method | Trial Ends |');
    const rows = md
      .split('\n')
      .filter((l) => l.startsWith('| Netflix') || l.startsWith('| Spotify'));
    expect(rows[0]).toContain(new Date(localDate(2026, 3, 24)).toLocaleDateString());
    expect(rows[1].trim().endsWith('| - |')).toBe(true);
  });
});
