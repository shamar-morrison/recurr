/**
 * Pin the time zone for every test run, however Jest is launched (pnpm test,
 * npx jest, IDE runners, Windows cmd.exe). Runs in the parent process before
 * workers start, so workers inherit it. America/New_York is used because it
 * has DST, which the date-math tests rely on.
 */
module.exports = async () => {
  process.env.TZ = 'America/New_York';
};
