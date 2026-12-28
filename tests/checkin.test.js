import test from "node:test";
import assert from "node:assert/strict";
import { nextAfterCheckin, nextRecurringDue, schedulePhase, nextStreak } from "../lib/schedule.js";
import { dueStep, shouldOpenEscalation } from "../lib/escalation.js";
import { passwordOk, nameOk, phoneOk, smsLengthOk } from "../lib/validate.js";
import { channelLabel, formatPhone, hoursLater } from "../lib/format.js";
import { inQuietHours } from "../lib/time.js";

test("weekly next due follows the last check-in", () => {
  const last = new Date("2026-12-21T05:03:00.000Z"); // Sunday evening Pacific, previous week
  const next = nextAfterCheckin({
    checkedInAt: new Date("2026-12-28T05:10:00.000Z"),
    frequency: "weekly",
    localTime: "21:03",
    timeZone: "America/Los_Angeles",
  });
  assert.equal(next.toISOString(), "2027-01-04T05:03:00.000Z");
  assert.ok(last);
});

test("an early check-in moves the next due past the occurrence just completed", () => {
  const next = nextAfterCheckin({
    checkedInAt: new Date("2026-12-28T22:00:00.000Z"),
    previousDue: "2026-12-29T05:00:00.000Z",
    frequency: "daily",
    localTime: "21:00",
    timeZone: "America/Los_Angeles",
  });
  assert.equal(next.toISOString(), "2026-12-30T05:00:00.000Z");
});

test("daily next due is the following local evening", () => {
  const next = nextRecurringDue({
    from: new Date("2026-12-28T18:00:00.000Z"),
    frequency: "daily",
    localTime: "21:03",
    timeZone: "America/Los_Angeles",
  });
  assert.equal(next.toISOString(), "2026-12-29T05:03:00.000Z");
});

test("missed phase starts after the grace period", () => {
  const schedule = {
    status: "active",
    next_due_at: "2026-12-28T05:03:00.000Z",
    grace_minutes: 30,
  };
  assert.equal(schedulePhase(schedule, new Date("2026-12-28T05:10:00.000Z")), "grace");
  assert.equal(schedulePhase(schedule, new Date("2026-12-28T05:40:00.000Z")), "missed");
});

test("a missed check-in opens escalation only once", () => {
  const schedule = { status: "active", next_due_at: "2026-12-28T04:00:00.000Z", grace_minutes: 30 };
  const now = new Date("2026-12-28T05:00:00.000Z");
  assert.equal(shouldOpenEscalation(schedule, now, null), true);
  assert.equal(shouldOpenEscalation(schedule, now, { status: "open" }), false);
});

test("escalation texts, then calls, then contacts", () => {
  const schedule = { text_hours: 1, call_hours: 2, contact_hours: 4 };
  const escalation = { status: "open", missed_at: "2026-12-28T00:00:00.000Z" };
  assert.equal(dueStep(escalation, schedule, new Date("2026-12-28T01:00:00.000Z")), "text_member");
  escalation.member_texted_at = "2026-12-28T01:00:00.000Z";
  assert.equal(dueStep(escalation, schedule, new Date("2026-12-28T02:00:00.000Z")), "call_member");
  escalation.member_called_at = "2026-12-28T02:00:00.000Z";
  assert.equal(dueStep(escalation, schedule, new Date("2026-12-28T04:00:00.000Z")), "notify_contacts");
});

test("streak restarts after a miss", () => {
  assert.equal(nextStreak({ last_checkin_at: "2026-12-01", streak: 4 }, false), 5);
  assert.equal(nextStreak({ last_checkin_at: "2026-12-01", streak: 4 }, true), 1);
});

test("quiet hours cover an overnight window", () => {
  const account = { timezone: "America/Los_Angeles", quiet_start: "22:00", quiet_end: "07:00" };
  assert.equal(inQuietHours(account, new Date("2026-12-28T07:30:00.000Z")), true);
  assert.equal(inQuietHours(account, new Date("2026-12-28T18:00:00.000Z")), false);
});

test("password, name, phone, and SMS length rules", () => {
  assert.equal(passwordOk("Short1!"), false);
  assert.equal(passwordOk("Longenough1!"), true);
  assert.equal(nameOk("Zoë"), true);
  assert.equal(nameOk("Anne-Marie"), true);
  assert.equal(phoneOk("+1", "2025550142"), true);
  assert.equal(phoneOk("+1", "20255501429999"), false);
  assert.equal(smsLengthOk("x".repeat(160)), true);
  assert.equal(smsLengthOk("x".repeat(161)), false);
});

test("phones and hour counts are written for people", () => {
  assert.equal(formatPhone("+12025550174"), "(202) 555-0174");
  assert.equal(formatPhone("2025550148"), "(202) 555-0148");
  assert.equal(hoursLater(1), "1 hour later");
  assert.equal(hoursLater(2, "after the miss"), "2 hours after the miss");
  assert.equal(channelLabel("sms"), "SMS");
  assert.equal(channelLabel("voice"), "Call");
});
