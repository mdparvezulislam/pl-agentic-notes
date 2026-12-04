/**
 * Minimal, dependency-free 5-field cron parser.
 *
 * Supported syntax per field: `*`, step syntax (star slash n), `a`, `a-b`,
 * `a-b/n`, `a/n` and comma-separated lists of those. Ranges are validated against the real field
 * bounds (minute 0-59, hour 0-23, day-of-month 1-31, month 1-12, day-of-week
 * 0-7 where 7 is Sunday). Standard cron semantics are used for day-of-month /
 * day-of-week: when both are restricted, either match is enough.
 *
 * Timezone conversion uses `Intl.DateTimeFormat`, so DST gaps are skipped and
 * repeated local times resolve to the earlier instant. Pure module (no DB, no
 * `server-only`) so it can run in tests, the web bundle and the worker.
 */

export class CronParseError extends Error {
  readonly field: string | null;

  constructor(message: string, field: string | null = null) {
    super(message);
    this.name = "CronParseError";
    this.field = field;
  }
}

export interface ParsedCron {
  source: string;
  raw: [string, string, string, string, string];
  minutes: number[];
  hours: number[];
  daysOfMonth: number[];
  months: number[];
  daysOfWeek: number[];
  domWildcard: boolean;
  dowWildcard: boolean;
}

interface FieldDef {
  name: string;
  min: number;
  max: number;
  allowSevenAsSunday?: boolean;
}

const FIELDS: FieldDef[] = [
  { name: "minute", min: 0, max: 59 },
  { name: "hour", min: 0, max: 23 },
  { name: "day-of-month", min: 1, max: 31 },
  { name: "month", min: 1, max: 12 },
  { name: "day-of-week", min: 0, max: 7, allowSevenAsSunday: true },
];

const MAX_DAYS_AHEAD = 366 * 3;

function parseInteger(value: string, field: string): number {
  if (!/^\d+$/.test(value)) {
    throw new CronParseError(`Invalid ${field} value "${value}"`, field);
  }
  return Number(value);
}

function range(start: number, end: number, step: number): number[] {
  const values: number[] = [];
  for (let value = start; value <= end; value += step) values.push(value);
  return values;
}

function expandPart(part: string, def: FieldDef): number[] {
  const [base, stepRaw, ...rest] = part.split("/");
  if (rest.length > 0) {
    throw new CronParseError(`Invalid ${def.name} expression "${part}"`, def.name);
  }

  let step = 1;
  if (stepRaw !== undefined) {
    step = parseInteger(stepRaw, def.name);
    if (step < 1) {
      throw new CronParseError(`Step must be at least 1 in ${def.name}`, def.name);
    }
  }

  if (base === "*") {
    return range(def.min, def.max, step);
  }

  if (base.includes("-")) {
    const [startRaw, endRaw, extra] = base.split("-");
    if (extra !== undefined) {
      throw new CronParseError(`Invalid ${def.name} range "${base}"`, def.name);
    }
    const start = parseInteger(startRaw, def.name);
    const end = parseInteger(endRaw, def.name);
    if (start < def.min || end > def.max || start > end) {
      throw new CronParseError(
        `${def.name} range "${base}" is outside ${def.min}-${def.max}`,
        def.name,
      );
    }
    return range(start, end, step);
  }

  const single = parseInteger(base, def.name);
  if (single < def.min || single > def.max) {
    throw new CronParseError(
      `${def.name} value ${single} is outside ${def.min}-${def.max}`,
      def.name,
    );
  }
  // `a/n` means "start at a, then every n up to the field maximum".
  if (stepRaw !== undefined) return range(single, def.max, step);
  return [single];
}

function parseField(raw: string, def: FieldDef): { values: number[]; wildcard: boolean } {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new CronParseError(`Empty ${def.name} field`, def.name);
  }
  const wildcard = trimmed === "*";
  const values = new Set<number>();

  for (const part of trimmed.split(",")) {
    if (!part) {
      throw new CronParseError(`Empty ${def.name} list item`, def.name);
    }
    for (const value of expandPart(part, def)) {
      values.add(def.allowSevenAsSunday && value === 7 ? 0 : value);
    }
  }

  return { values: [...values].sort((a, b) => a - b), wildcard };
}

/** Parses and validates a cron expression. Throws `CronParseError`. */
export function parseCron(expression: string): ParsedCron {
  if (typeof expression !== "string") {
    throw new CronParseError("Cron expression must be a string");
  }
  const parts = expression.trim().split(/\s+/);
  if (parts.length !== 5) {
    throw new CronParseError(
      `Cron expression must have exactly 5 fields (got ${parts.length})`,
    );
  }

  const parsed = FIELDS.map((def, index) => parseField(parts[index], def));

  return {
    source: parts.join(" "),
    raw: [parts[0], parts[1], parts[2], parts[3], parts[4]],
    minutes: parsed[0].values,
    hours: parsed[1].values,
    daysOfMonth: parsed[2].values,
    months: parsed[3].values,
    daysOfWeek: parsed[4].values,
    domWildcard: parsed[2].wildcard,
    dowWildcard: parsed[4].wildcard,
  };
}

export function isValidCron(expression: string): boolean {
  try {
    parseCron(expression);
    return true;
  } catch {
    return false;
  }
}

export function validateCron(expression: string): { valid: true } | { valid: false; error: string } {
  try {
    parseCron(expression);
    return { valid: true };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : "Invalid cron expression",
    };
  }
}

/* ───────────────────────────── timezone helpers ───────────────────────────── */

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  const cached = formatterCache.get(timeZone);
  if (cached) return cached;
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  formatterCache.set(timeZone, formatter);
  return formatter;
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    formatterFor(timeZone);
    return true;
  } catch {
    return false;
  }
}

export function assertTimeZone(timeZone: string): void {
  if (!isValidTimeZone(timeZone)) {
    throw new CronParseError(`Unknown timezone "${timeZone}"`, "timezone");
  }
}

export interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export function zonedParts(date: Date, timeZone: string): ZonedParts {
  const parts = formatterFor(timeZone).formatToParts(date);
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") map[part.type] = part.value;
  }
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour),
    minute: Number(map.minute),
    second: Number(map.second),
  };
}

/** Offset (ms) such that `local = utc + offset` for the given instant. */
function offsetMs(date: Date, timeZone: string): number {
  const parts = zonedParts(date, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  const truncated = Math.floor(date.getTime() / 1000) * 1000;
  return asUtc - truncated;
}

/**
 * Converts a wall-clock time in `timeZone` to a UTC instant.
 * Returns null for times that do not exist (spring-forward DST gaps).
 */
export function zonedTimeToUtc(
  wall: { year: number; month: number; day: number; hour: number; minute: number },
  timeZone: string,
): Date | null {
  const guess = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, 0, 0);
  let candidate = new Date(guess);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const offset = offsetMs(candidate, timeZone);
    const next = new Date(guess - offset);
    if (next.getTime() === candidate.getTime()) break;
    candidate = next;
  }

  const check = zonedParts(candidate, timeZone);
  if (
    check.year !== wall.year ||
    check.month !== wall.month ||
    check.day !== wall.day ||
    check.hour !== wall.hour ||
    check.minute !== wall.minute
  ) {
    return null;
  }
  return candidate;
}

/**
 * Next run instant strictly after `from`. Returns null when no occurrence
 * exists within three years (e.g. `0 0 30 2 *`, February 30th).
 */
export function nextRunAt(
  expression: string,
  timeZone = "Asia/Dhaka",
  from: Date = new Date(),
): Date | null {
  const parsed = parseCron(expression);
  assertTimeZone(timeZone);

  const start = zonedParts(from, timeZone);
  const startDayUtc = Date.UTC(start.year, start.month - 1, start.day);
  const dayMs = 24 * 60 * 60 * 1000;

  for (let dayOffset = 0; dayOffset <= MAX_DAYS_AHEAD; dayOffset += 1) {
    // Pure calendar arithmetic: build a "local date token" in UTC to avoid DST.
    const token = new Date(startDayUtc + dayOffset * dayMs);
    const year = token.getUTCFullYear();
    const month = token.getUTCMonth() + 1;
    const day = token.getUTCDate();
    if (!parsed.months.includes(month)) continue;

    const domMatch = parsed.daysOfMonth.includes(day);
    const dowMatch = parsed.daysOfWeek.includes(token.getUTCDay());

    let dayMatches: boolean;
    if (parsed.domWildcard && parsed.dowWildcard) dayMatches = true;
    else if (parsed.domWildcard) dayMatches = dowMatch;
    else if (parsed.dowWildcard) dayMatches = domMatch;
    else dayMatches = domMatch || dowMatch;
    if (!dayMatches) continue;

    for (const hour of parsed.hours) {
      for (const minute of parsed.minutes) {
        const candidate = zonedTimeToUtc({ year, month, day, hour, minute }, timeZone);
        if (candidate && candidate.getTime() > from.getTime()) return candidate;
      }
    }
  }

  return null;
}

/** Every upcoming occurrence (bounded) — handy for schedule previews. */
export function nextRuns(
  expression: string,
  timeZone = "Asia/Dhaka",
  from: Date = new Date(),
  count = 3,
): Date[] {
  const runs: Date[] = [];
  let cursor = from;
  for (let index = 0; index < count; index += 1) {
    const next = nextRunAt(expression, timeZone, cursor);
    if (!next) break;
    runs.push(next);
    cursor = next;
  }
  return runs;
}

/* ───────────────────────────── humanising ───────────────────────────── */

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAY_NAMES_BN = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"];

function formatTime(hour: number, minute: number): string {
  const suffix = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${displayHour}:${String(minute).padStart(2, "0")} ${suffix}`;
}

function peakStep(raw: string): number | null {
  const match = /^\*\/(\d+)$/.exec(raw.trim());
  return match ? Number(match[1]) : null;
}

/** "Every day at 8:00 AM" style description for a schedule list. */
export function describeCron(expression: string, timeZone = "Asia/Dhaka"): string {
  let parsed: ParsedCron;
  try {
    parsed = parseCron(expression);
  } catch {
    return expression;
  }

  const suffix = `, ${timeZone}`;
  const minuteRaw = parsed.raw[0];
  const hourRaw = parsed.raw[1];
  const domRaw = parsed.raw[2];
  const monthRaw = parsed.raw[3];
  const dowRaw = parsed.raw[4];

  if (expression.trim() === "* * * * *") return `Every minute${suffix}`;

  const minuteStep = peakStep(minuteRaw);
  if (
    minuteStep &&
    hourRaw === "*" &&
    domRaw === "*" &&
    monthRaw === "*" &&
    dowRaw === "*"
  ) {
    return `Every ${minuteStep} minutes${suffix}`;
  }

  const hourStep = peakStep(hourRaw);
  if (minuteStep === null && parsed.minutes.length === 1 && hourStep) {
    return `Every ${hourStep} hours at :${String(parsed.minutes[0]).padStart(2, "0")}${suffix}`;
  }

  if (
    parsed.minutes.length === 1 &&
    parsed.minutes[0] === 0 &&
    hourRaw === "*" &&
    domRaw === "*" &&
    monthRaw === "*" &&
    dowRaw === "*"
  ) {
    return `Every hour${suffix}`;
  }

  const times = parsed.hours.flatMap((hour) =>
    parsed.minutes.map((minute) => formatTime(hour, minute)),
  );
  const timeText = times.slice(0, 3).join(", ") + (times.length > 3 ? "…" : "");

  if (domRaw === "*" && monthRaw === "*" && dowRaw === "*") {
    return `Every day at ${timeText}${suffix}`;
  }

  if (domRaw === "*" && monthRaw === "*" && dowRaw !== "*") {
    const days = parsed.daysOfWeek.map((day) => DAY_NAMES[day] ?? String(day));
    const dayText = days.length === 7 ? "every day" : days.join(", ");
    return `Every ${dayText} at ${timeText}${suffix}`;
  }

  if (monthRaw === "*" && dowRaw === "*" && domRaw !== "*") {
    return `Day ${parsed.daysOfMonth.join(", ")} of every month at ${timeText}${suffix}`;
  }

  return `${parsed.source} (${timeZone})`;
}

/** Bangla version used as helper text under the English label. */
export function describeCronBn(expression: string, timeZone = "Asia/Dhaka"): string {
  let parsed: ParsedCron;
  try {
    parsed = parseCron(expression);
  } catch {
    return expression;
  }

  const bnDigits = (value: number | string): string =>
    String(value).replace(/[0-9]/g, (digit) => "০১২৩৪৫৬৭৮৯"[Number(digit)] ?? digit);

  if (expression.trim() === "* * * * *") return "প্রতি মিনিটে";
  const minuteStep = peakStep(parsed.raw[0]);
  if (minuteStep && parsed.raw[1] === "*" && parsed.raw[2] === "*") {
    return `প্রতি ${bnDigits(minuteStep)} মিনিটে, ${timeZone}`;
  }

  const times = parsed.hours.flatMap((hour) =>
    parsed.minutes.map((minute) => {
      const suffix = hour >= 12 ? "বিকাল/রাত" : "সকাল";
      const displayHour = hour % 12 === 0 ? 12 : hour % 12;
      return `${suffix} ${bnDigits(displayHour)}:${bnDigits(String(minute).padStart(2, "0"))}`;
    }),
  );

  if (parsed.raw[2] === "*" && parsed.raw[4] === "*") {
    return `প্রতিদিন ${times.slice(0, 2).join(", ")} (${timeZone})`;
  }
  if (parsed.raw[2] === "*" && parsed.raw[4] !== "*") {
    const days = parsed.daysOfWeek.map((day) => DAY_NAMES_BN[day] ?? String(day));
    return `প্রতি ${days.join(", ")} ${times[0] ?? ""} (${timeZone})`;
  }
  return `${parsed.source} (${timeZone})`;
}

/** Ready-made schedules offered in the schedule form (cron + friendly labels). */
export const CRON_PRESETS: Array<{
  id: string;
  label: string;
  labelBn: string;
  cron: string;
}> = [
  { id: "daily-8am", label: "Every day · 8:00 AM", labelBn: "প্রতিদিন সকাল ৮টা", cron: "0 8 * * *" },
  { id: "daily-8pm", label: "Every day · 8:00 PM", labelBn: "প্রতিদিন রাত ৮টা", cron: "0 20 * * *" },
  {
    id: "weekdays-8am",
    label: "Weekdays · 8:00 AM",
    labelBn: "কর্মদিবস সকাল ৮টা",
    cron: "0 8 * * 1-5",
  },
  {
    id: "weekly-monday",
    label: "Every Monday · 8:00 AM",
    labelBn: "প্রতি সোমবার সকাল ৮টা",
    cron: "0 8 * * 1",
  },
  { id: "hourly", label: "Every hour", labelBn: "প্রতি ঘণ্টায়", cron: "0 * * * *" },
  { id: "every-15m", label: "Every 15 minutes", labelBn: "প্রতি ১৫ মিনিটে", cron: "*/15 * * * *" },
];

/** Common timezones for the schedule form. */
export const SCHEDULE_TIMEZONES = [
  "Asia/Dhaka",
  "Asia/Kolkata",
  "Asia/Karachi",
  "Asia/Dubai",
  "Asia/Singapore",
  "Europe/London",
  "America/New_York",
  "UTC",
];

/** Adds a readable 24h→12h time for UI previews. */
export function timeLabel(hour: number, minute: number): string {
  return formatTime(hour, minute);
}
