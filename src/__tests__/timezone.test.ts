// Date-sensitive tests assume a fixed zone with DST. It must apply however
// Jest is launched (pnpm test, npx jest, IDE runners, Windows cmd.exe).
it('runs in America/New_York', () => {
  expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('America/New_York');
  expect(new Date(2026, 0, 15).getTimezoneOffset()).toBe(300);
});
