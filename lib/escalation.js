import { schedulePhase } from "./schedule.js";

export const STEPS = ["missed", "text_member", "call_member", "notify_contacts", "release_safety"];

export function hoursAfter(missedAt, hours) {
  return new Date(new Date(missedAt).getTime() + Number(hours) * 3600000);
}

export function dueStep(escalation, schedule, now) {
  if (!escalation || escalation.status !== "open") return null;
  const missedAt = new Date(escalation.missed_at);
  if (!escalation.member_texted_at && now >= hoursAfter(missedAt, schedule.text_hours)) return "text_member";
  if (!escalation.member_called_at && now >= hoursAfter(missedAt, schedule.call_hours)) return "call_member";
  if (!escalation.contacts_notified_at && now >= hoursAfter(missedAt, schedule.contact_hours)) return "notify_contacts";
  if (escalation.contacts_notified_at && !escalation.safety_released_at) return "release_safety";
  return null;
}

export function shouldOpenEscalation(schedule, now, openEscalation) {
  if (openEscalation) return false;
  return schedulePhase(schedule, now) === "missed";
}

export function timeline(schedule, missedAt, contacts) {
  const start = new Date(missedAt);
  return [
    { key: "missed", title: "Missed check-in", at: start },
    { key: "text_member", title: "Text you", at: hoursAfter(start, schedule.text_hours) },
    { key: "call_member", title: "Call you", at: hoursAfter(start, schedule.call_hours) },
    {
      key: "notify_contacts",
      title: "Trusted contacts, in order",
      at: hoursAfter(start, schedule.contact_hours),
      contacts: contacts.map((c) => `${c.first_name} ${c.last_name}`),
    },
    { key: "release_safety", title: "Release the safety page you prepared", at: hoursAfter(start, schedule.contact_hours) },
  ];
}
