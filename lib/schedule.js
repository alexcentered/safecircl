import { addLocalDays, zonedParts, zonedTimeToUtc } from "./time.js";

export const FREQUENCIES = [
  { id: "daily", label: "Daily" },
  { id: "mwf", label: "Mon · Wed · Fri" },
  { id: "tts", label: "Tue · Thu · Sat" },
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" },
  { id: "quarterly", label: "Quarterly" },
  { id: "yearly", label: "Yearly" },
];

const WEEKDAY_SETS = {
  mwf: [1, 3, 5],
  tts: [2, 4, 6],
};

function parseTime(localTime) {
  const [hour, minute] = String(localTime || "21:00").split(":").map(Number);
  return {
    hour: Number.isFinite(hour) ? hour : 21,
    minute: Number.isFinite(minute) ? minute : 0,
  };
}

function atLocal(parts, localTime, timeZone) {
  const time = parseTime(localTime);
  return zonedTimeToUtc({ ...parts, hour: time.hour, minute: time.minute }, timeZone);
}

function matchesFrequency(parts, frequency, anchorWeekday) {
  if (frequency === "daily") return true;
  if (WEEKDAY_SETS[frequency]) return WEEKDAY_SETS[frequency].includes(parts.weekday);
  if (frequency === "weekly") return parts.weekday === anchorWeekday;
  return true;
}

export function nextRecurringDue({ from, frequency, localTime, timeZone, anchorWeekday }) {
  const start = zonedParts(from, timeZone);
  const anchor = anchorWeekday ?? start.weekday;
  for (let offset = 0; offset < 400; offset += 1) {
    const day = addLocalDays(start, offset);
    const probe = zonedTimeToUtc({ ...day, hour: 12, minute: 0 }, timeZone);
    const parts = zonedParts(probe, timeZone);
    if (!matchesFrequency(parts, frequency, anchor) && frequency !== "monthly" && frequency !== "quarterly" && frequency !== "yearly") {
      continue;
    }
    if (frequency === "monthly" || frequency === "quarterly" || frequency === "yearly") {
      if (offset === 0) {
        const candidate = atLocal(parts, localTime, timeZone);
        if (candidate.getTime() > from.getTime()) return candidate;
      }
      continue;
    }
    const candidate = atLocal(parts, localTime, timeZone);
    if (candidate.getTime() > from.getTime()) return candidate;
  }
  return new Date(from.getTime() + 86400000);
}

export function nextAfterCheckin({ checkedInAt, frequency, localTime, timeZone, previousDue }) {
  const checked = new Date(checkedInAt);
  const previous = previousDue ? new Date(previousDue) : null;
  const from = previous && previous.getTime() > checked.getTime() ? previous : checked;
  if (frequency === "monthly" || frequency === "quarterly" || frequency === "yearly") {
    const parts = zonedParts(from, timeZone);
    const months = frequency === "monthly" ? 1 : frequency === "quarterly" ? 3 : 12;
    const monthIndex = parts.month - 1 + months;
    const year = parts.year + Math.floor(monthIndex / 12);
    const month = (monthIndex % 12) + 1;
    const day = Math.min(parts.day, 28);
    return atLocal({ year, month, day }, localTime, timeZone);
  }
  const anchor = zonedParts(from, timeZone).weekday;
  const minGap = frequency === "weekly" ? 6 * 86400000 : 0;
  const searchFrom = new Date(from.getTime() + Math.max(minGap, 60 * 1000));
  return nextRecurringDue({
    from: searchFrom,
    frequency,
    localTime,
    timeZone,
    anchorWeekday: frequency === "weekly" ? anchor : undefined,
  });
}

export function effectiveDue(schedule, now) {
  if (!schedule || schedule.status !== "active") return null;
  if (schedule.paused_until && new Date(schedule.paused_until) > now) return null;
  const due = schedule.snooze_until || schedule.next_due_at || schedule.due_at;
  return due ? new Date(due) : null;
}

export function schedulePhase(schedule, now) {
  if (!schedule || schedule.status !== "active") return "inactive";
  if (schedule.paused_until && new Date(schedule.paused_until) > now) return "paused";
  const due = effectiveDue(schedule, now);
  if (!due) return "unset";
  if (now.getTime() < due.getTime()) return "upcoming";
  const grace = Number(schedule.grace_minutes || 30) * 60000;
  if (now.getTime() < due.getTime() + grace) return "grace";
  return "missed";
}

export function nextStreak(schedule, missed) {
  if (!schedule?.last_checkin_at || missed) return 1;
  return Number(schedule.streak || 0) + 1;
}
