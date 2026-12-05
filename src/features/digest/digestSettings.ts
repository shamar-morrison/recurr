/** The weekly digest preference, stored with the user's other settings. */
export interface DigestSettings {
  enabled: boolean;
  /** 0 = Sunday, like Date.getDay(). */
  weekday: number;
  hour: number;
  minute: number;
}

/** Off until turned on; when turned on, Sunday at 6 pm. */
export const DEFAULT_DIGEST: DigestSettings = { enabled: false, weekday: 0, hour: 18, minute: 0 };

const int = (v: unknown, min: number, max: number) =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

/** A stored value, or the default for anything missing or invalid. */
export function normalizeDigest(raw: unknown): DigestSettings {
  if (!raw || typeof raw !== 'object') return DEFAULT_DIGEST;
  const v = raw as Partial<Record<keyof DigestSettings, unknown>>;
  return {
    enabled: v.enabled === true,
    weekday: int(v.weekday, 0, 6) ? (v.weekday as number) : DEFAULT_DIGEST.weekday,
    hour: int(v.hour, 0, 23) ? (v.hour as number) : DEFAULT_DIGEST.hour,
    minute: int(v.minute, 0, 59) ? (v.minute as number) : DEFAULT_DIGEST.minute,
  };
}
