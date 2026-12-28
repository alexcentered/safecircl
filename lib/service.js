import { sql } from "./db.js";
import { hashPassword, hashesEqual, hashToken, id, resetCode, token, verifyPassword } from "./ids.js";
import { planOf } from "./plans.js";
import {
  birthYearOk,
  cleanName,
  emailOk,
  hoursOk,
  nameOk,
  normalizePhone,
  passwordOk,
  phoneOk,
  placeOk,
  postalOk,
  smsLengthOk,
} from "./validate.js";
import { accountNow, activeTimezone, addLocalDays, greeting, inQuietHours, zonedParts, zonedTimeToUtc } from "./time.js";
import { DEFAULT_MISSED_SMS, noticePhrase, quoteFor } from "./copy.js";
import {
  effectiveDue,
  nextAfterCheckin,
  nextRecurringDue,
  nextStreak,
  schedulePhase,
} from "./schedule.js";
import { dueStep, shouldOpenEscalation } from "./escalation.js";
import {
  CONTACT_DISCLOSURE,
  DISCLOSURE_VERSION,
  HELP_REPLY,
  MEMBER_CONFIRMATION,
  MEMBER_DISCLOSURE,
  STOP_WORDS,
  canEmailContact,
  canTextContact,
  canTextMember,
  contactAgreed,
  inboundKind,
  reachableContacts,
} from "./consent.js";
import { emailProvider, paymentProvider, smsProvider, voiceProvider } from "./providers.js";
import { withBase } from "./base-path.js";

const SESSION_DAYS = 14;
const REMEMBER_DAYS = 30;
const AUTH_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_LIMIT = 8;
const FORGOT_LIMIT = 5;
const RESET_LIMIT = 5;
const SIGNUP_LIMIT = 8;
const CONFIRM_LIMIT = 3;
const PUBLIC_LIMIT = 8;
const DEMO_LIMIT = 30;
const RESET_UNAVAILABLE =
  "If that email has an account, a reset would be sent to it. This preview cannot send real email, so a reset code is not shown. If you are signed in, change the password in Settings. You can also explore the demo account.";

/** Bump when the sample household identity changes so returning browsers re-seed. */
export const DEMO_SEED_VERSION = "jordan-hale-v1";

const DEMO_MEMBER = { firstName: "Jordan", lastName: "Hale" };

function publicAccount(row) {
  if (!row) return null;
  const { password_hash, ...rest } = row;
  return rest;
}

async function one(text, params) {
  const rows = await sql(text, params);
  return rows[0] || null;
}

function authKey(kind, subject) {
  return `${kind}:${String(subject || "").trim().toLowerCase()}`.slice(0, 240);
}

async function authLimited(kind, subject, max) {
  const row = await one("select attempts, window_start from auth_limits where limit_key = $1", [authKey(kind, subject)]);
  if (!row) return false;
  if (Date.now() - new Date(row.window_start).getTime() > AUTH_WINDOW_MS) return false;
  return Number(row.attempts) >= max;
}

async function recordAuthAttempt(kind, subject) {
  const key = authKey(kind, subject);
  const row = await one("select attempts, window_start from auth_limits where limit_key = $1", [key]);
  if (!row || Date.now() - new Date(row.window_start).getTime() > AUTH_WINDOW_MS) {
    await sql(
      `insert into auth_limits (limit_key, window_start, attempts) values ($1, now(), 1)
       on conflict (limit_key) do update set window_start = now(), attempts = 1`,
      [key],
    );
    return;
  }
  await sql("update auth_limits set attempts = attempts + 1 where limit_key = $1", [key]);
}

async function clearAuthAttempts(kind, subject) {
  await sql("delete from auth_limits where limit_key = $1", [authKey(kind, subject)]);
}

async function takeLimit(kind, subject, max) {
  if (await authLimited(kind, subject, max)) return false;
  await recordAuthAttempt(kind, subject);
  return true;
}

export async function getAccount(accountId) {
  return one("select * from accounts where id = $1 and deleted_at is null", [accountId]);
}

export async function accountByEmail(email) {
  return one("select * from accounts where email = $1 and deleted_at is null", [email.trim().toLowerCase()]);
}

async function logActivity(accountId, kind, detail) {
  await sql(
    "insert into activity (id, account_id, kind, detail) values ($1, $2, $3, $4)",
    [id("act_"), accountId, kind, detail],
  );
}

async function recordConsent({ accountId, subjectType, subjectId, phone, action, text, method }) {
  await sql(
    `insert into consent_records
      (id, account_id, subject_type, subject_id, phone, action, disclosure_version, disclosure_text, method)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [id("cns_"), accountId, subjectType, subjectId, phone || "", action, DISCLOSURE_VERSION, text, method],
  );
}

async function suppressions() {
  return sql("select phone, reason from sms_suppressions");
}

async function saveMessage(accountId, result, relatedKind) {
  await sql(
    `insert into messages (id, account_id, channel, recipient, subject, body, status, provider, related_kind)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [
      id("msg_"),
      accountId,
      result.channel,
      result.to,
      result.subject || "",
      result.body,
      "simulated",
      "demo",
      relatedKind || "",
    ],
  );
}

async function sendSms(accountId, to, body, relatedKind) {
  const result = await smsProvider.send({ to, body });
  await saveMessage(accountId, result, relatedKind);
  return result;
}

async function sendEmail(accountId, to, subject, body, relatedKind) {
  const result = await emailProvider.send({ to, subject, body });
  await saveMessage(accountId, result, relatedKind);
  return result;
}

async function placeCall(accountId, to, script, relatedKind) {
  const result = await voiceProvider.call({ to, script });
  await saveMessage(accountId, result, relatedKind);
  return result;
}

export async function createSession(accountId, remember) {
  const raw = token();
  const days = remember ? REMEMBER_DAYS : SESSION_DAYS;
  const expires = new Date(Date.now() + days * 86400000);
  await sql(
    "insert into sessions (id, account_id, token_hash, expires_at) values ($1,$2,$3,$4)",
    [id("ses_"), accountId, hashToken(raw), expires.toISOString()],
  );
  return { token: raw, expires, remember: Boolean(remember) };
}

export async function accountFromSession(raw) {
  if (!raw) return null;
  const row = await one(
    `select a.* from sessions s
     join accounts a on a.id = s.account_id
     where s.token_hash = $1 and s.expires_at > now() and a.deleted_at is null`,
    [hashToken(raw)],
  );
  return row;
}

export async function destroySession(raw) {
  if (!raw) return;
  await sql("delete from sessions where token_hash = $1", [hashToken(raw)]);
}

function signupErrors(input) {
  const errors = [];
  if (!nameOk(input.firstName)) errors.push("Enter a first name. Letters, spaces, hyphens, and accents are fine.");
  if (!nameOk(input.lastName)) errors.push("Enter a last name. Letters, spaces, hyphens, and accents are fine.");
  if (!emailOk(input.email)) errors.push("Enter a valid email address.");
  if (input.phone && !phoneOk(input.phoneCountry || "+1", input.phone)) {
    errors.push("Enter a phone number that matches the country code, or leave phone blank.");
  }
  if (!passwordOk(input.password)) errors.push("Use a password with at least 8 characters, including uppercase, lowercase, a number, and a special character.");
  if (input.password !== input.confirm) errors.push("The password confirmation does not match.");
  if (!input.acceptTerms) errors.push("Agree to the Terms and Privacy Policy to create an account.");
  if (input.smsOptIn && !input.phone) errors.push("Add a mobile number before turning on text reminders.");
  return errors;
}

export async function signup(input) {
  const errors = signupErrors(input);
  if (errors.length) return { ok: false, errors };
  const email = input.email.trim().toLowerCase();
  if (!(await takeLimit("signup", email, SIGNUP_LIMIT))) {
    return { ok: false, limited: true, errors: ["Too many sign-up attempts. Wait 15 minutes and try again."] };
  }
  if (await accountByEmail(email)) {
    return { ok: false, errors: ["An account already uses that email. Log in or reset the password."] };
  }
  const accountId = id("acct_");
  const phone = input.phone ? normalizePhone(input.phoneCountry || "+1", input.phone) : "";
  await sql(
    `insert into accounts
      (id, email, password_hash, first_name, last_name, phone, phone_country, timezone, sms_opt_in)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [
      accountId,
      email,
      hashPassword(input.password),
      cleanName(input.firstName),
      cleanName(input.lastName),
      phone,
      input.phoneCountry || "+1",
      input.timezone || "America/Los_Angeles",
      Boolean(input.smsOptIn && phone),
    ],
  );
  await recordConsent({
    accountId,
    subjectType: "member",
    subjectId: accountId,
    phone,
    action: input.smsOptIn && phone ? "sms_opt_in" : "sms_declined",
    text: MEMBER_DISCLOSURE,
    method: "signup",
  });
  if (input.smsOptIn && phone && (await takeLimit("sms-confirm", phone, CONFIRM_LIMIT))) {
    await sendSms(accountId, phone, MEMBER_CONFIRMATION, "sms_confirm");
  }
  await logActivity(accountId, "signup", "Account created.");
  const session = await createSession(accountId, input.remember);
  return { ok: true, session, account: publicAccount(await getAccount(accountId)) };
}

export async function login(input) {
  const email = input.email || "";
  if (await authLimited("login", email, LOGIN_LIMIT)) {
    return { ok: false, limited: true, errors: ["Too many log-in attempts. Wait 15 minutes and try again."] };
  }
  const account = await accountByEmail(email);
  if (!account || !verifyPassword(input.password || "", account.password_hash)) {
    await recordAuthAttempt("login", email);
    return { ok: false, errors: ["Email or password is incorrect. Reset the password if you need a new one."] };
  }
  await clearAuthAttempts("login", email);
  const session = await createSession(account.id, input.remember);
  return { ok: true, session, account: publicAccount(account) };
}

export async function requestPasswordReset(email) {
  if (await authLimited("forgot", email, FORGOT_LIMIT)) {
    return { ok: false, limited: true, errors: ["Too many reset requests. Wait 15 minutes and try again."] };
  }
  await recordAuthAttempt("forgot", email);
  const account = await accountByEmail(email || "");
  if (account) {
    const code = resetCode();
    await sql("update password_resets set used_at = now() where account_id = $1 and used_at is null", [account.id]);
    await sql(
      "insert into password_resets (id, account_id, code_hash, expires_at) values ($1,$2,$3,$4)",
      [id("rst_"), account.id, hashToken(code), new Date(Date.now() + 15 * 60000).toISOString()],
    );
    await sendEmail(
      account.id,
      account.email,
      "SafeCircl password reset",
      "A SafeCircl password reset was requested. This preview cannot send real email, so no reset code was delivered. If you are signed in, change the password in Settings.",
      "password_reset",
    );
  }
  return { ok: true, message: RESET_UNAVAILABLE };
}

export async function resetPassword({ email, code, password, confirm }) {
  if (await authLimited("reset", email, RESET_LIMIT)) {
    return { ok: false, limited: true, errors: ["Too many reset attempts. Wait 15 minutes and try again."] };
  }
  if (!passwordOk(password) || password !== confirm) {
    return { ok: false, errors: ["Use a matching password that meets every rule."] };
  }
  const account = await accountByEmail(email || "");
  if (!account) {
    await recordAuthAttempt("reset", email);
    return { ok: false, errors: ["That reset code does not match."] };
  }
  const row = await one(
    `select * from password_resets
     where account_id = $1 and used_at is null and expires_at > now()
     order by expires_at desc limit 1`,
    [account.id],
  );
  if (!row || !hashesEqual(row.code_hash, hashToken(String(code || "").trim()))) {
    await recordAuthAttempt("reset", email);
    if (await authLimited("reset", email, RESET_LIMIT)) {
      await sql("update password_resets set used_at = now() where account_id = $1 and used_at is null", [account.id]);
    }
    return { ok: false, errors: ["That reset code does not match."] };
  }
  await sql("update accounts set password_hash = $1 where id = $2", [hashPassword(password), account.id]);
  await sql("update password_resets set used_at = now() where id = $1", [row.id]);
  await sql("delete from sessions where account_id = $1", [account.id]);
  await clearAuthAttempts("reset", email);
  return { ok: true };
}

export async function changePassword(account, { current, password, confirm }) {
  if (!verifyPassword(current || "", account.password_hash)) {
    return { ok: false, errors: ["The current password is incorrect."] };
  }
  if (!passwordOk(password) || password !== confirm) {
    return { ok: false, errors: ["Use a matching new password that meets every rule."] };
  }
  await sql("update accounts set password_hash = $1 where id = $2", [hashPassword(password), account.id]);
  await logActivity(account.id, "password", "Password changed.");
  return { ok: true };
}

async function contactsFor(accountId) {
  return sql("select * from contacts where account_id = $1 order by sort_order, created_at", [accountId]);
}

async function schedulesFor(accountId) {
  return sql("select * from schedules where account_id = $1 order by created_at", [accountId]);
}

async function openEscalation(accountId) {
  return one(
    "select * from escalations where account_id = $1 and status = 'open' order by created_at desc limit 1",
    [accountId],
  );
}

export async function tickAccount(account) {
  const now = accountNow(account);
  const schedules = await schedulesFor(account.id);
  const stops = await suppressions();
  for (const schedule of schedules) {
    if (schedulePhase(schedule, now) === "grace" && !inQuietHours(account, now) && canTextMember({ ...account, sms_phone: account.phone }, stops)) {
      const already = await one(
        "select id from messages where account_id = $1 and related_kind = $2 and created_at > $3 limit 1",
        [account.id, `grace:${schedule.id}`, new Date(effectiveDue(schedule, now)).toISOString()],
      );
      if (!already) {
        await sendSms(
          account.id,
          account.phone,
          `SafeCircl: ${account.first_name}, your check-in is due. Open the app to check in. Reply STOP to opt out.`,
          `grace:${schedule.id}`,
        );
      }
    }
    const open = await openEscalation(account.id);
    if (shouldOpenEscalation(schedule, now, open && open.schedule_id === schedule.id ? open : null)) {
      const missedAt = effectiveDue(schedule, now) || now;
      await sql(
        `insert into escalations (id, account_id, schedule_id, missed_at, step, status)
         values ($1,$2,$3,$4,'missed','open')`,
        [id("esc_"), account.id, schedule.id, missedAt.toISOString()],
      );
      await logActivity(account.id, "missed", `Missed check-in for ${schedule.title}.`);
      if (account.notify_email) {
        await sendEmail(
          account.id,
          account.email,
          "SafeCircl: you missed a check-in",
          `${account.first_name}, you missed your check-in. Open SafeCircl and tap I'm OK if you are safe.`,
          "missed_member",
        );
      }
    }
  }

  let escalation = await openEscalation(account.id);
  if (!escalation) return;
  const schedule = schedules.find((row) => row.id === escalation.schedule_id);
  if (!schedule) return;
  const contacts = await contactsFor(account.id);

  for (let guard = 0; guard < 5; guard += 1) {
    escalation = await openEscalation(account.id);
    if (!escalation) return;
    const step = dueStep(escalation, schedule, now);
    if (!step) return;
    if (step === "text_member") {
      if (canTextMember({ ...account, sms_phone: account.phone }, stops)) {
        await sendSms(
          account.id,
          account.phone,
          `SafeCircl: ${account.first_name}, you missed your check-in. Reply or open the app if you are OK. Reply STOP to opt out.`,
          "escalation_text",
        );
      } else if (account.notify_email) {
        await sendEmail(account.id, account.email, "SafeCircl missed check-in", "You missed a check-in. Open the app if you are OK.", "escalation_text");
      }
      await sql("update escalations set member_texted_at = $1, step = 'text_member' where id = $2", [now.toISOString(), escalation.id]);
      await logActivity(account.id, "escalation", "Member reminder recorded in the demo outbox.");
    } else if (step === "call_member") {
      if (account.phone) {
        await placeCall(account.id, account.phone, `SafeCircl calling ${account.first_name} about a missed check-in.`, "escalation_call");
      }
      await sql("update escalations set member_called_at = $1, step = 'call_member' where id = $2", [now.toISOString(), escalation.id]);
      await logActivity(account.id, "escalation", "Member call recorded in the demo outbox.");
    } else if (step === "notify_contacts") {
      const targets = reachableContacts(contacts, "missed", stops);
      for (const contact of targets) {
        const body = `SafeCircl: ${account.first_name} ${account.last_name} missed a check-in. Please contact them directly. Reply STOP to opt out.`;
        if (canTextContact(contact, stops)) await sendSms(account.id, contact.phone, body, "missed_contact");
        if (canEmailContact(contact)) {
          await sendEmail(
            account.id,
            contact.email,
            "SafeCircl missed check-in",
            `${account.first_name} missed a check-in. Open the status link from the invitation if you have it, or contact them directly.`,
            "missed_contact",
          );
        }
      }
      await sql("update escalations set contacts_notified_at = $1, step = 'notify_contacts' where id = $2", [now.toISOString(), escalation.id]);
      await logActivity(
        account.id,
        "escalation",
        targets.length
          ? `Missed-check-in notices recorded for ${targets.length} reachable contact(s). Delivery is simulated.`
          : "No reachable contacts were available for the missed check-in.",
      );
    } else if (step === "release_safety") {
      const plan = planOf(account);
      if (plan.safetyPages) {
        const page = await one(
          "select * from safety_pages where account_id = $1 and revoked_at is null order by created_at desc limit 1",
          [account.id],
        );
        if (page) {
          const expires = new Date(now.getTime() + 72 * 3600000);
          await sql(
            "update safety_pages set released_at = $1, expires_at = $2 where id = $3 and account_id = $4",
            [now.toISOString(), expires.toISOString(), page.id, account.id],
          );
          await logActivity(account.id, "safety", "Safety page released to the private link after the missed check-in.");
        }
      }
      await sql("update escalations set safety_released_at = $1, step = 'release_safety' where id = $2", [now.toISOString(), escalation.id]);
    }
  }
}

async function resolveEscalations(accountId, now) {
  await sql(
    "update escalations set status = 'resolved', resolved_at = $1 where account_id = $2 and status = 'open'",
    [now.toISOString(), accountId],
  );
}

async function notifyCircle(account, purpose, template, locationNote) {
  const stops = await suppressions();
  const contacts = await contactsFor(account.id);
  const targets = reachableContacts(contacts, purpose, stops);
  const phrase = template || "I'm okay";
  for (const contact of targets) {
    const sms = `SafeCircl: ${account.first_name} ${account.last_name} says ${phrase}${locationNote} Reply STOP to opt out.`;
    if (canTextContact(contact, stops)) await sendSms(account.id, contact.phone, sms.slice(0, 160), purpose);
    if (canEmailContact(contact)) {
      await sendEmail(
        account.id,
        contact.email,
        `SafeCircl: ${account.first_name} is OK`,
        `${account.first_name} says ${phrase}${locationNote}`.slice(0, 240),
        purpose,
      );
    }
  }
  return targets.length;
}

export async function recordCheckin(account, input) {
  await tickAccount(account);
  const fresh = await getAccount(account.id);
  const now = accountNow(fresh);
  const key = String(input.idempotencyKey || "").trim() || id("idem_");
  const existing = await one("select * from checkins where account_id = $1 and idempotency_key = $2", [fresh.id, key]);
  if (existing) return { ok: true, duplicate: true, checkin: existing };

  const kind = input.kind || "im_ok";
  let schedule = null;
  if (input.scheduleId) {
    schedule = await one("select * from schedules where id = $1 and account_id = $2", [input.scheduleId, fresh.id]);
  } else if (kind === "scheduled") {
    const schedules = await schedulesFor(fresh.id);
    schedule = schedules.find((row) => ["grace", "missed", "upcoming"].includes(schedulePhase(row, now))) || schedules[0] || null;
  }

  const shareLocation = Boolean(input.shareLocation && fresh.location_enabled && input.lat != null && input.lng != null);
  const checkinId = id("chk_");
  await sql(
    `insert into checkins
      (id, account_id, schedule_id, kind, template, note, idempotency_key, location_lat, location_lng, location_shared, delivery_status)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'simulated')`,
    [
      checkinId,
      fresh.id,
      schedule?.id || null,
      kind,
      String(input.template || "").slice(0, 80),
      String(input.note || "").slice(0, 240),
      key,
      shareLocation ? Number(input.lat) : null,
      shareLocation ? Number(input.lng) : null,
      shareLocation,
    ],
  );

  if (schedule && (kind === "scheduled" || kind === "im_ok")) {
    const missed = schedulePhase(schedule, now) === "missed";
    const streak = kind === "scheduled" ? nextStreak(schedule, missed) : schedule.streak;
    let nextDue = schedule.next_due_at;
    if (schedule.kind === "recurring") {
      nextDue = nextAfterCheckin({
        checkedInAt: now,
        frequency: schedule.frequency,
        localTime: schedule.local_time,
        timeZone: activeTimezone(fresh),
        previousDue: schedule.next_due_at,
      }).toISOString();
    } else if (kind === "scheduled") {
      await sql("update schedules set status = 'completed', last_checkin_at = $1 where id = $2 and account_id = $3", [
        now.toISOString(),
        schedule.id,
        fresh.id,
      ]);
    }
    if (schedule.kind === "recurring" || kind === "scheduled") {
      await sql(
        `update schedules set last_checkin_at = $1, streak = $2, next_due_at = $3, snooze_until = null
         where id = $4 and account_id = $5`,
        [now.toISOString(), streak, schedule.kind === "recurring" ? nextDue : schedule.next_due_at, schedule.id, fresh.id],
      );
    }
  }

  await resolveEscalations(fresh.id, now);
  const locationNote = shareLocation ? " Location was attached to this message only." : " ";
  const purpose = kind === "help" ? "help" : kind === "check_on_me" ? "missed" : kind === "scheduled" ? "checkin" : "im_ok";
  const template = noticePhrase(kind, input.template);
  const notified = await notifyCircle(fresh, purpose === "checkin" ? "checkin" : purpose === "help" ? "help" : purpose === "missed" ? "missed" : "im_ok", template, locationNote);
  await logActivity(
    fresh.id,
    kind,
    `${kind === "scheduled" ? "Checked in" : kind === "help" ? "Emergency help recorded" : "I'm OK recorded"}. ${notified} reachable contact notice(s) placed in the demo outbox.`,
  );
  return { ok: true, duplicate: false, notified, locationShared: shareLocation };
}

export async function snoozeSchedule(account, scheduleId, minutes) {
  const mins = Number(minutes);
  if (![15, 30, 60].includes(mins)) return { ok: false, errors: ["Choose 15, 30, or 60 minutes."] };
  const schedule = await one("select * from schedules where id = $1 and account_id = $2", [scheduleId, account.id]);
  if (!schedule) return { ok: false, errors: ["That check-in is not on this account."] };
  const now = accountNow(account);
  const base = effectiveDue(schedule, now) || now;
  const until = new Date(Math.max(base.getTime(), now.getTime()) + mins * 60000);
  await sql("update schedules set snooze_until = $1 where id = $2 and account_id = $3", [until.toISOString(), scheduleId, account.id]);
  await resolveEscalations(account.id, now);
  await logActivity(account.id, "snooze", `Check-in extended by ${mins} minutes.`);
  return { ok: true, until };
}

export async function saveSchedule(account, input) {
  const plan = planOf(account);
  const schedules = (await schedulesFor(account.id)).filter((row) => row.status === "active");
  if (!input.id && plan.checkinsPerDay === 1 && schedules.length >= 1) {
    return { ok: false, errors: ["The Free plan includes one active scheduled check-in. Upgrade for more."] };
  }
  const kind = input.kind === "one_off" || input.kind === "timer" ? input.kind : "recurring";
  const localTime = /^\d{2}:\d{2}$/.test(input.localTime || "") ? input.localTime : "";
  if (kind === "recurring" && !localTime) return { ok: false, errors: ["Enter a check-in time."] };
  if (!hoursOk(input.textHours ?? 1) || !hoursOk(input.callHours ?? 2) || !hoursOk(input.contactHours ?? 4)) {
    return { ok: false, errors: ["Escalation hours must be between 0 and 72."] };
  }
  if (Number(input.callHours ?? 2) < Number(input.textHours ?? 1) || Number(input.contactHours ?? 4) < Number(input.callHours ?? 2)) {
    return { ok: false, errors: ["Call time must be after the text, and contacts must be after the call."] };
  }
  const tz = activeTimezone(account);
  const now = accountNow(account);
  let nextDue = null;
  let dueAt = null;
  if (kind === "recurring") {
    nextDue = nextRecurringDue({
      from: now,
      frequency: input.frequency || "daily",
      localTime,
      timeZone: tz,
    }).toISOString();
  } else {
    const due = new Date(input.dueAt);
    if (Number.isNaN(due.getTime()) || due.getTime() <= now.getTime() - 60000) {
      return { ok: false, errors: ["Choose a future date and time."] };
    }
    dueAt = due.toISOString();
    nextDue = dueAt;
  }
  const scheduleId = input.id || id("sch_");
  if (input.id) {
    const existing = await one("select id from schedules where id = $1 and account_id = $2", [input.id, account.id]);
    if (!existing) return { ok: false, errors: ["That schedule is not on this account."] };
    await sql(
      `update schedules set kind=$1, title=$2, frequency=$3, local_time=$4, due_at=$5, next_due_at=$6,
        text_hours=$7, call_hours=$8, contact_hours=$9, grace_minutes=$10
       where id=$11 and account_id=$12`,
      [
        kind,
        String(input.title || "Check-in").slice(0, 80),
        input.frequency || "",
        localTime || "21:00",
        dueAt,
        nextDue,
        Number(input.textHours ?? 1),
        Number(input.callHours ?? 2),
        Number(input.contactHours ?? 4),
        Math.min(180, Math.max(5, Number(input.graceMinutes || 30))),
        scheduleId,
        account.id,
      ],
    );
  } else {
    await sql(
      `insert into schedules
        (id, account_id, kind, title, frequency, local_time, due_at, next_due_at, text_hours, call_hours, contact_hours, grace_minutes)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [
        scheduleId,
        account.id,
        kind,
        String(input.title || "Check-in").slice(0, 80),
        input.frequency || "",
        localTime || "21:00",
        dueAt,
        nextDue,
        Number(input.textHours ?? 1),
        Number(input.callHours ?? 2),
        Number(input.contactHours ?? 4),
        Math.min(180, Math.max(5, Number(input.graceMinutes || 30))),
      ],
    );
  }
  await logActivity(account.id, "schedule", "Check-in schedule saved.");
  return { ok: true, id: scheduleId };
}

export async function pauseSchedule(account, scheduleId, until) {
  const schedule = await one("select * from schedules where id = $1 and account_id = $2", [scheduleId, account.id]);
  if (!schedule) return { ok: false, errors: ["That schedule is not on this account."] };
  const when = until ? new Date(until) : null;
  if (until && Number.isNaN(when.getTime())) return { ok: false, errors: ["Choose a resume date."] };
  await sql("update schedules set paused_until = $1 where id = $2 and account_id = $3", [
    when ? when.toISOString() : null,
    scheduleId,
    account.id,
  ]);
  await logActivity(account.id, "schedule", when ? "Check-ins paused." : "Check-ins resumed.");
  return { ok: true };
}

export async function cancelSchedule(account, scheduleId) {
  await sql("update schedules set status = 'cancelled' where id = $1 and account_id = $2", [scheduleId, account.id]);
  await logActivity(account.id, "schedule", "Check-in schedule cancelled.");
  return { ok: true };
}

export async function saveContact(account, input) {
  const plan = planOf(account);
  const contacts = await contactsFor(account.id);
  if (!input.id && contacts.length >= plan.contacts) {
    return { ok: false, errors: [`This plan allows ${plan.contacts} trusted contact${plan.contacts === 1 ? "" : "s"}.`] };
  }
  if (!nameOk(input.firstName) || !nameOk(input.lastName)) {
    return { ok: false, errors: ["Enter the contact's first and last name."] };
  }
  const phone = input.phone ? normalizePhone(input.phoneCountry || "+1", input.phone) : "";
  if (input.phone && !phoneOk(input.phoneCountry || "+1", input.phone)) {
    return { ok: false, errors: ["Enter a phone number that matches the country code."] };
  }
  if (input.email && !emailOk(input.email)) return { ok: false, errors: ["Enter a valid email, or leave email blank."] };
  if (!phone && !input.email) return { ok: false, errors: ["Add a phone number or an email so this person can be reached."] };

  if (input.id) {
    const existing = await one("select * from contacts where id = $1 and account_id = $2", [input.id, account.id]);
    if (!existing) return { ok: false, errors: ["That contact is not on this account."] };
    const phoneChanged = phone !== existing.phone;
    await sql(
      `update contacts set first_name=$1, last_name=$2, phone=$3, phone_country=$4, email=$5,
        notify_im_ok=$6, notify_checkin=$7, notify_missed=$8, notify_help=$9,
        consent_status=case when $12 then 'pending' else consent_status end,
        consent_at=case when $12 then null else consent_at end,
        stopped_at=case when $12 then null else stopped_at end,
        email_consent=case when $12 or $13 then false else email_consent end
       where id=$10 and account_id=$11`,
      [
        cleanName(input.firstName),
        cleanName(input.lastName),
        phone,
        input.phoneCountry || "+1",
        (input.email || "").trim().toLowerCase(),
        input.notifyImOk !== false,
        Boolean(input.notifyCheckin),
        input.notifyMissed !== false,
        input.notifyHelp !== false,
        input.id,
        account.id,
        phoneChanged,
        (input.email || "").trim().toLowerCase() !== existing.email,
      ],
    );
    if (phoneChanged) {
      await logActivity(account.id, "contact", "Contact phone changed. They stay pending until they consent again.");
    }
    return { ok: true, id: input.id };
  }

  const contactId = id("ctc_");
  await sql(
    `insert into contacts
      (id, account_id, first_name, last_name, phone, phone_country, email, sort_order, notify_im_ok, notify_checkin, notify_missed, notify_help, consent_token, status_token)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
    [
      contactId,
      account.id,
      cleanName(input.firstName),
      cleanName(input.lastName),
      phone,
      input.phoneCountry || "+1",
      (input.email || "").trim().toLowerCase(),
      contacts.length + 1,
      input.notifyImOk !== false,
      Boolean(input.notifyCheckin),
      input.notifyMissed !== false,
      input.notifyHelp !== false,
      token(),
      token(),
    ],
  );
  await logActivity(account.id, "contact", "Trusted contact added. They stay pending until they consent.");
  return { ok: true, id: contactId };
}

export async function deleteContact(account, contactId) {
  await sql("delete from contacts where id = $1 and account_id = $2", [contactId, account.id]);
  const left = await contactsFor(account.id);
  for (let i = 0; i < left.length; i += 1) {
    await sql("update contacts set sort_order = $1 where id = $2 and account_id = $3", [i + 1, left[i].id, account.id]);
  }
  return { ok: true };
}

export async function moveContact(account, contactId, direction) {
  const contacts = await contactsFor(account.id);
  const index = contacts.findIndex((row) => row.id === contactId);
  const swap = index + Number(direction);
  if (index < 0 || swap < 0 || swap >= contacts.length) return { ok: true };
  const a = contacts[index];
  const b = contacts[swap];
  await sql("update contacts set sort_order = $1 where id = $2 and account_id = $3", [b.sort_order, a.id, account.id]);
  await sql("update contacts set sort_order = $1 where id = $2 and account_id = $3", [a.sort_order, b.id, account.id]);
  return { ok: true };
}

export async function inviteContact(account, contactId) {
  const contact = await one("select * from contacts where id = $1 and account_id = $2", [contactId, account.id]);
  if (!contact) return { ok: false, errors: ["That contact is not on this account."] };
  if (!contact.email) return { ok: false, errors: ["Add an email, or copy the consent link. Invitations are not sent by text."] };
  const link = withBase(`/consent/${contact.consent_token}`);
  await sendEmail(
    account.id,
    contact.email,
    `${account.first_name} invited you to their SafeCircl circle`,
    `${account.first_name} ${account.last_name} asked you to be a trusted contact on SafeCircl. This invitation does not sign you up for texts. Open ${link} to choose.`,
    "contact_invite",
  );
  await logActivity(account.id, "invite", `Invitation recorded for ${contact.first_name}. No text was sent.`);
  return { ok: true, link };
}

export async function contactByConsentToken(raw) {
  return one("select * from contacts where consent_token = $1", [raw]);
}

export async function contactByStatusToken(raw) {
  return one("select * from contacts where status_token = $1", [raw]);
}

export async function submitContactConsent(raw, input) {
  const contact = await contactByConsentToken(raw);
  if (!contact) return { ok: false, errors: ["This invitation link is not valid."] };
  const account = await getAccount(contact.account_id);
  if (!account) return { ok: false, errors: ["This invitation is no longer active."] };
  if (!(await takeLimit("consent", raw, PUBLIC_LIMIT))) {
    return { ok: false, limited: true, errors: ["Too many consent submissions. Wait 15 minutes and try again."] };
  }
  if (!input.agree) {
    if (contact.consent_status === "opted_out" && !contact.email_consent) {
      return { ok: true, status: "opted_out" };
    }
    await sql("update contacts set consent_status = 'opted_out', email_consent = false, consent_at = now() where id = $1", [contact.id]);
    await recordConsent({
      accountId: account.id,
      subjectType: "contact",
      subjectId: contact.id,
      phone: contact.phone,
      action: "sms_declined",
      text: CONTACT_DISCLOSURE,
      method: "contact_form",
    });
    return { ok: true, status: "opted_out" };
  }
  const smsConsent = Boolean(input.smsConsent);
  const emailConsent = Boolean(input.emailConsent);
  if (!smsConsent && !emailConsent) {
    return { ok: false, errors: ["Choose texts, email notices, or both. Each choice stays off until you check it."] };
  }
  if (smsConsent && !contact.phone) return { ok: false, errors: ["This contact has no mobile number for texts."] };
  if (emailConsent && !contact.email) return { ok: false, errors: ["This contact has no email address for notices."] };
  const alreadySms = !smsConsent || contact.consent_status === "opted_in";
  const alreadyEmail = !emailConsent || Boolean(contact.email_consent);
  if (alreadySms && alreadyEmail && contact.consent_status !== "opted_out") {
    return { ok: true, status: contact.consent_status === "opted_in" ? "opted_in" : "email_agreed" };
  }
  await sql(
    `update contacts set
      consent_status = case when $2 then 'opted_in' else consent_status end,
      email_consent = case when $3 then true else email_consent end,
      consent_at = now(),
      stopped_at = case when $2 then null else stopped_at end
     where id = $1`,
    [contact.id, smsConsent, emailConsent],
  );
  if (smsConsent && contact.consent_status !== "opted_in") {
    await sql("delete from sms_suppressions where phone = $1", [contact.phone]);
    await recordConsent({
      accountId: account.id,
      subjectType: "contact",
      subjectId: contact.id,
      phone: contact.phone,
      action: "sms_opt_in",
      text: CONTACT_DISCLOSURE,
      method: "contact_form",
    });
    if (await takeLimit("sms-confirm", contact.phone, CONFIRM_LIMIT)) {
      await sendSms(
        account.id,
        contact.phone,
        "SafeCircl: You're signed up for trusted-contact alerts. Message frequency varies. Msg & data rates may apply. Reply HELP for help or STOP to opt out.",
        "contact_confirm",
      );
    }
  }
  if (emailConsent && !contact.email_consent) {
    await recordConsent({
      accountId: account.id,
      subjectType: "contact",
      subjectId: contact.id,
      phone: contact.phone,
      action: "email_opt_in",
      text: CONTACT_DISCLOSURE,
      method: "contact_form",
    });
  }
  return { ok: true, status: smsConsent ? "opted_in" : "email_agreed" };
}

export async function publicStatus(raw) {
  const contact = await contactByStatusToken(raw);
  if (!contact || !contactAgreed(contact)) return { ok: false, errors: ["This status link is not available."] };
  const account = await getAccount(contact.account_id);
  if (!account) return { ok: false, errors: ["This status link is no longer active."] };
  const now = accountNow(account);
  const schedules = await schedulesFor(account.id);
  const active = schedules.filter((row) => row.status === "active");
  const next = active
    .map((row) => ({ due: effectiveDue(row, now), phase: schedulePhase(row, now) }))
    .filter((item) => item.due)
    .sort((a, b) => a.due - b.due)[0] || null;
  const escalation = await openEscalation(account.id);
  const acknowledgements = escalation
    ? await sql(
      `select c.first_name, c.last_name from acknowledgements a
       join contacts c on c.id = a.contact_id
       where a.escalation_id = $1`,
      [escalation.id],
    )
    : [];
  return {
    ok: true,
    memberName: `${account.first_name} ${account.last_name}`,
    contactName: contact.first_name,
    consent: contact.consent_status,
    emailConsent: Boolean(contact.email_consent),
    phase: next?.phase || "unset",
    escalationOpen: Boolean(escalation),
    acknowledgements: acknowledgements.map((row) => `${row.first_name} ${row.last_name}`),
  };
}

export async function acknowledge(raw) {
  if (!(await takeLimit("ack", raw, PUBLIC_LIMIT))) {
    return { ok: false, limited: true, errors: ["Too many status updates. Wait 15 minutes and try again."] };
  }
  const contact = await contactByStatusToken(raw);
  if (!contact || !contactAgreed(contact)) return { ok: false, errors: ["This status link is not available."] };
  const escalation = await openEscalation(contact.account_id);
  if (!escalation) return { ok: false, errors: ["There is no open missed check-in to acknowledge."] };
  const already = await one(
    "select id from acknowledgements where escalation_id = $1 and contact_id = $2",
    [escalation.id, contact.id],
  );
  if (already) return { ok: true, duplicate: true };
  await sql(
    `insert into acknowledgements (id, escalation_id, contact_id, account_id)
     values ($1,$2,$3,$4)
     on conflict (escalation_id, contact_id) do nothing`,
    [id("ack_"), escalation.id, contact.id, contact.account_id],
  );
  const account = await getAccount(contact.account_id);
  const others = (await contactsFor(contact.account_id)).filter((row) => row.id !== contact.id);
  const stops = await suppressions();
  for (const other of others) {
    const body = `SafeCircl: ${contact.first_name} ${contact.last_name} is checking on ${account.first_name}. Reply STOP to opt out.`;
    if (canTextContact(other, stops)) await sendSms(account.id, other.phone, body, "ack");
  }
  await logActivity(account.id, "ack", `${contact.first_name} acknowledged the missed check-in.`);
  return { ok: true };
}

export async function simulateInbound(account, phone, body) {
  if (!account?.is_demo) return { ok: false, errors: ["The inbound text simulator is only available on a demo account."] };
  const normalized = normalizePhone("+1", phone || "");
  const contacts = await contactsFor(account.id);
  const allowed = normalized === account.phone || contacts.some((contact) => contact.phone === normalized);
  if (!allowed) return { ok: false, errors: ["That number is not on this sample account."] };
  return handleInboundSms(normalized, body, account.id);
}

export async function handleInboundSms(phone, body, accountId) {
  if (!accountId) return { ok: false, errors: ["That inbound text is not tied to an account."] };
  const kind = inboundKind(body);
  const normalized = phone.startsWith("+") ? phone : normalizePhone("+1", phone);
  if (kind === "stop") {
    await sql("update accounts set sms_opt_in = false where id = $1 and phone = $2", [accountId, normalized]);
    await sql(
      "update contacts set consent_status = 'opted_out', email_consent = false, stopped_at = now() where account_id = $1 and phone = $2",
      [accountId, normalized],
    );
    const member = await one("select id from accounts where id = $1 and phone = $2 and deleted_at is null", [accountId, normalized]);
    await recordConsent({
      accountId,
      subjectType: member ? "member" : "contact",
      subjectId: member?.id || normalized,
      phone: normalized,
      action: "sms_stop",
      text: "STOP",
      method: "inbound_sms",
    });
    return { ok: true, kind, reply: "SafeCircl: You are opted out and will get no further texts. Reply HELP for help." };
  }
  if (kind === "help") {
    return { ok: true, kind, reply: HELP_REPLY };
  }
  return { ok: true, kind, reply: "SafeCircl: Open the app to check in. Reply HELP for help or STOP to opt out." };
}

export async function updateProfile(account, input) {
  if (!nameOk(input.firstName) || !nameOk(input.lastName)) return { ok: false, errors: ["Enter your first and last name."] };
  if (input.phone && !phoneOk(input.phoneCountry || account.phone_country || "+1", input.phone)) return { ok: false, errors: ["Enter a valid phone number."] };
  if (!placeOk(input.city) || !placeOk(input.region) || !postalOk(input.postalCode)) {
    return { ok: false, errors: ["City, region, and postal code need a letter or number."] };
  }
  if (!birthYearOk(input.birthYear)) return { ok: false, errors: ["Enter a birth year, or leave it blank. SafeCircl is for people 13 and older."] };
  if (input.gender === "self" && !String(input.genderSelfDescribe || "").trim()) {
    return { ok: false, errors: ["Add the description you want saved, or choose another option."] };
  }
  const phoneCountry = input.phoneCountry || account.phone_country || "+1";
  const phone = input.phone ? normalizePhone(phoneCountry, input.phone) : "";
  await sql(
    `update accounts set first_name=$1, last_name=$2, phone=$3, phone_country=$4, address=$5, address2=$6,
      city=$7, region=$8, postal_code=$9, country=$10, timezone=$11, travel_timezone=$12, birth_year=$13,
      gender=$14, gender_self_describe=$15, notes=$16
     where id=$17`,
    [
      cleanName(input.firstName),
      cleanName(input.lastName),
      phone,
      phoneCountry,
      String(input.address || "").slice(0, 120),
      String(input.address2 || "").slice(0, 120),
      String(input.city || "").trim(),
      String(input.region || "").trim(),
      String(input.postalCode || "").trim(),
      String(input.country || "United States").slice(0, 80),
      input.timezone || account.timezone,
      input.travelTimezone || "",
      input.birthYear ? Number(input.birthYear) : null,
      input.gender || "",
      input.gender === "self" ? String(input.genderSelfDescribe || "").trim().slice(0, 80) : "",
      String(input.notes || "").slice(0, 500),
      account.id,
    ],
  );
  return { ok: true };
}

export async function updateSettings(account, input) {
  if (input.reminderSms != null && !smsLengthOk(input.reminderSms)) {
    return { ok: false, errors: ["The reminder text must be 160 characters or fewer."] };
  }
  if (input.missedSms != null && !smsLengthOk(input.missedSms)) {
    return { ok: false, errors: ["The missed-check-in text must be 160 characters or fewer."] };
  }
  if (input.smsOptIn && !account.phone && !input.phone) {
    return { ok: false, errors: ["Add a mobile number before turning on texts."] };
  }
  const smsOptIn = input.smsOptIn == null ? account.sms_opt_in : Boolean(input.smsOptIn);
  await sql(
    `update accounts set home_mode=$1, location_enabled=$2, notify_push=$3, notify_email=$4,
      quiet_start=$5, quiet_end=$6, sms_opt_in=$7, reminder_sms=$8, missed_sms=$9, onboarding_step=$10
     where id=$11`,
    [
      input.homeMode === "simple" ? "simple" : input.homeMode === "standard" ? "standard" : account.home_mode,
      input.locationEnabled == null ? account.location_enabled : Boolean(input.locationEnabled),
      input.notifyPush == null ? account.notify_push : Boolean(input.notifyPush),
      input.notifyEmail == null ? account.notify_email : Boolean(input.notifyEmail),
      input.quietStart ?? account.quiet_start,
      input.quietEnd ?? account.quiet_end,
      smsOptIn,
      input.reminderSms ?? account.reminder_sms,
      input.missedSms ?? account.missed_sms,
      input.onboardingStep ?? account.onboarding_step,
      account.id,
    ],
  );
  if (input.smsOptIn === true && !account.sms_opt_in) {
    await recordConsent({
      accountId: account.id,
      subjectType: "member",
      subjectId: account.id,
      phone: account.phone,
      action: "sms_opt_in",
      text: MEMBER_DISCLOSURE,
      method: "settings",
    });
    if (account.phone && (await takeLimit("sms-confirm", account.phone, CONFIRM_LIMIT))) {
      await sendSms(account.id, account.phone, MEMBER_CONFIRMATION, "sms_confirm");
    }
  }
  if (input.smsOptIn === false && account.sms_opt_in) {
    await recordConsent({
      accountId: account.id,
      subjectType: "member",
      subjectId: account.id,
      phone: account.phone,
      action: "sms_opt_out",
      text: MEMBER_DISCLOSURE,
      method: "settings",
    });
  }
  return { ok: true };
}

export async function saveSafetyPage(account, input) {
  const plan = planOf(account);
  if (!plan.safetyPages) return { ok: false, errors: ["Secure Safety Pages are included with Plus and Family."] };
  if (!String(input.title || "").trim()) return { ok: false, errors: ["Name the safety page."] };
  if (input.photoData && !plan.photos) return { ok: false, errors: ["Photo uploads are included with Plus and Family."] };
  if (input.photoData && String(input.photoData).length > 400000) return { ok: false, errors: ["Choose a smaller photo."] };
  const existing = await one("select * from safety_pages where account_id = $1 order by created_at desc limit 1", [account.id]);
  if (existing) {
    await sql(
      `update safety_pages set title=$1, event_details=$2, notes=$3, meeting_location=$4, vehicle=$5, photo_name=$6, photo_data=$7
       where id=$8 and account_id=$9`,
      [
        String(input.title).trim().slice(0, 80),
        String(input.eventDetails || "").slice(0, 1000),
        String(input.notes || "").slice(0, 1000),
        String(input.meetingLocation || "").slice(0, 200),
        String(input.vehicle || "").slice(0, 200),
        String(input.photoName || "").slice(0, 120),
        input.photoData || existing.photo_data,
        existing.id,
        account.id,
      ],
    );
    return { ok: true, id: existing.id, token: existing.share_token };
  }
  const pageId = id("saf_");
  const share = token();
  await sql(
    `insert into safety_pages
      (id, account_id, title, event_details, notes, meeting_location, vehicle, photo_name, photo_data, share_token)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [
      pageId,
      account.id,
      String(input.title).trim().slice(0, 80),
      String(input.eventDetails || "").slice(0, 1000),
      String(input.notes || "").slice(0, 1000),
      String(input.meetingLocation || "").slice(0, 200),
      String(input.vehicle || "").slice(0, 200),
      String(input.photoName || "").slice(0, 120),
      input.photoData || "",
      share,
    ],
  );
  return { ok: true, id: pageId, token: share };
}

export async function revokeSafetyPage(account) {
  await sql("update safety_pages set revoked_at = now() where account_id = $1 and revoked_at is null", [account.id]);
  await logActivity(account.id, "safety", "Safety page link revoked.");
  return { ok: true };
}

export async function safetyByToken(raw) {
  const page = await one("select * from safety_pages where share_token = $1", [raw]);
  if (!page || page.revoked_at || !page.released_at) return null;
  if (page.expires_at && new Date(page.expires_at) < new Date()) return null;
  const account = await getAccount(page.account_id);
  if (!account) return null;
  return { page, firstName: account.first_name };
}

export async function checkout(account, { plan, period, smsOptIn }) {
  if (!["plus", "family"].includes(plan)) return { ok: false, errors: ["Choose Plus or Family."] };
  if (!["monthly", "yearly"].includes(period)) return { ok: false, errors: ["Choose monthly or yearly billing."] };
  if (smsOptIn === true && !account.phone) return { ok: false, errors: ["Add a mobile number before turning on texts. You can buy a plan with texts off."] };
  const info = planOf({ plan });
  const amount = period === "yearly" ? info.yearly : info.monthly;
  const result = await paymentProvider.charge({ plan, period, amount });
  await saveMessage(account.id, { ...result, to: account.email, subject: "Demo receipt", body: result.label }, "checkout");
  const renews = new Date(Date.now() + (period === "yearly" ? 365 : 30) * 86400000);
  await sql(
    "update accounts set plan=$1, billing_period=$2, plan_renews_at=$3, cancel_at_period_end=false where id=$4",
    [plan, period, renews.toISOString(), account.id],
  );
  if (plan === "family" && !account.family_id) {
    const familyId = id("fam_");
    await sql("insert into families (id, owner_account_id, name) values ($1,$2,$3)", [familyId, account.id, `${account.first_name}'s family`]);
    await sql("update accounts set family_id=$1, family_role='owner' where id=$2", [familyId, account.id]);
  }
  if (smsOptIn === true) await updateSettings(await getAccount(account.id), { smsOptIn: true });
  await logActivity(account.id, "plan", `Demo checkout for ${info.name}. Nothing was charged.`);
  return { ok: true, simulated: true };
}

export async function cancelPlan(account) {
  if (account.plan === "free") return { ok: false, errors: ["There is no paid plan to cancel."] };
  await sql("update accounts set cancel_at_period_end = true where id = $1", [account.id]);
  await logActivity(account.id, "plan", "Cancellation scheduled. The plan stays active until the period ends.");
  return { ok: true };
}

export async function inviteFamily(account, email) {
  if (account.plan !== "family" || account.family_role !== "owner") {
    return { ok: false, errors: ["Only the Family plan owner can invite members."] };
  }
  if (!emailOk(email)) return { ok: false, errors: ["Enter the email for the family member."] };
  const members = await sql("select id from accounts where family_id = $1 and deleted_at is null", [account.family_id]);
  if (members.length >= 6) return { ok: false, errors: ["A Family plan includes up to 6 accounts."] };
  const raw = token();
  await sql(
    "insert into family_invites (id, family_id, email, token_hash) values ($1,$2,$3,$4)",
    [id("fin_"), account.family_id, email.trim().toLowerCase(), hashToken(raw)],
  );
  await sendEmail(
    account.id,
    email.trim().toLowerCase(),
    "SafeCircl family invitation",
    `${account.first_name} invited you to a SafeCircl family plan. Create your own login.`,
    "family_invite",
  );
  return { ok: true };
}

export async function exportAccount(account) {
  const [contacts, schedules, checkins, messages, activity, consents, pages] = await Promise.all([
    contactsFor(account.id),
    schedulesFor(account.id),
    sql("select * from checkins where account_id = $1 order by created_at", [account.id]),
    sql("select id, channel, recipient, subject, body, status, created_at from messages where account_id = $1 order by created_at", [account.id]),
    sql("select kind, detail, created_at from activity where account_id = $1 order by created_at", [account.id]),
    sql("select subject_type, action, disclosure_version, method, created_at from consent_records where account_id = $1 order by created_at", [account.id]),
    sql("select title, event_details, notes, meeting_location, vehicle, released_at, revoked_at from safety_pages where account_id = $1", [account.id]),
  ]);
  return {
    exportedAt: new Date().toISOString(),
    profile: publicAccount(account),
    contacts: contacts.map(({ consent_token, status_token, ...rest }) => rest),
    schedules,
    checkins,
    messages,
    activity,
    consents,
    safetyPages: pages,
  };
}

export async function deleteAccount(account) {
  const now = new Date().toISOString();
  await sql("update schedules set status = 'cancelled' where account_id = $1", [account.id]);
  await sql("update escalations set status = 'resolved', resolved_at = $1 where account_id = $2 and status = 'open'", [now, account.id]);
  await sql("delete from sessions where account_id = $1", [account.id]);
  await sql("delete from contacts where account_id = $1", [account.id]);
  await sql("update safety_pages set revoked_at = now(), photo_data = '' where account_id = $1", [account.id]);
  await sql(
    `update accounts set deleted_at = $1, email = $2, password_hash = 'deleted', phone = '', first_name = 'Deleted', last_name = 'Account',
      address = '', notes = '', sms_opt_in = false where id = $3`,
    [now, `deleted-${account.id}@invalid.example`, account.id],
  );
  return { ok: true };
}

export async function advanceClock(account, hours) {
  if (!account.is_demo) return { ok: false, errors: ["The demo clock is only available on a demo account."] };
  const add = Math.min(72, Math.max(0, Number(hours) || 0)) * 3600000;
  await sql("update accounts set clock_offset_ms = clock_offset_ms + $1 where id = $2", [add, account.id]);
  const fresh = await getAccount(account.id);
  await tickAccount(fresh);
  return { ok: true };
}

export async function previewMiss(account) {
  if (!account.is_demo) return { ok: false, errors: ["Missed check-in preview is available on the demo account."] };
  const schedule = (await schedulesFor(account.id)).find((row) => row.status === "active");
  if (!schedule) return { ok: false, errors: ["Add a schedule first."] };
  const now = accountNow(account);
  const timeZone = activeTimezone(account);
  const grace = Number(schedule.grace_minutes || 30);
  const localTime = schedule.local_time || "21:00";
  const weekday = schedule.frequency === "weekly"
    ? zonedParts(new Date(schedule.next_due_at || schedule.last_checkin_at || now), timeZone).weekday
    : zonedParts(now, timeZone).weekday;
  let missedAt = previousWeeklyDue(now, timeZone, weekday, localTime);
  if (schedule.frequency && schedule.frequency !== "weekly" && schedule.frequency !== "daily") {
    missedAt = new Date(now.getTime() - (grace + 5) * 60000);
  } else if (now.getTime() < missedAt.getTime() + (grace + 1) * 60000) {
    missedAt = schedule.frequency === "weekly"
      ? shiftWeekly(missedAt, -1, timeZone, localTime)
      : previousDailyDue(new Date(missedAt.getTime() - 60000), timeZone, localTime);
  }
  await sql("update schedules set next_due_at = $1, snooze_until = null, paused_until = null where id = $2 and account_id = $3", [
    missedAt.toISOString(),
    schedule.id,
    account.id,
  ]);
  await tickAccount(await getAccount(account.id));
  return { ok: true };
}

function previousWeeklyDue(now, timeZone, weekday, localTime) {
  const [hour, minute] = String(localTime).split(":").map(Number);
  const parts = zonedParts(now, timeZone);
  const back = (parts.weekday - weekday + 7) % 7;
  let day = addLocalDays(parts, -back);
  let due = zonedTimeToUtc({ ...day, hour, minute }, timeZone);
  if (due.getTime() > now.getTime()) {
    day = addLocalDays(day, -7);
    due = zonedTimeToUtc({ ...day, hour, minute }, timeZone);
  }
  return due;
}

function previousDailyDue(now, timeZone, localTime) {
  const [hour, minute] = String(localTime).split(":").map(Number);
  const parts = zonedParts(now, timeZone);
  let due = zonedTimeToUtc({ ...parts, hour, minute }, timeZone);
  if (due.getTime() > now.getTime()) {
    due = zonedTimeToUtc({ ...addLocalDays(parts, -1), hour, minute }, timeZone);
  }
  return due;
}

function shiftWeekly(date, weeks, timeZone, localTime) {
  const [hour, minute] = String(localTime).split(":").map(Number);
  const day = addLocalDays(zonedParts(date, timeZone), weeks * 7);
  return zonedTimeToUtc({ ...day, hour, minute }, timeZone);
}

async function demoSeedApplied(accountId) {
  const row = await one(
    "select id from activity where account_id = $1 and kind = 'demo_seed' and detail = $2 limit 1",
    [accountId, DEMO_SEED_VERSION],
  );
  return Boolean(row);
}

async function ensureCurrentDemoIdentity(account) {
  if (!account?.is_demo) return account;
  const seeded = await demoSeedApplied(account.id);
  const identityMatches =
    account.first_name === DEMO_MEMBER.firstName && account.last_name === DEMO_MEMBER.lastName;
  if (seeded && identityMatches && account.gender === "" && !account.gender_self_describe) {
    return account;
  }
  await sql(
    `update accounts set first_name = $1, last_name = $2, gender = '', gender_self_describe = ''
     where id = $3 and is_demo = true and deleted_at is null`,
    [DEMO_MEMBER.firstName, DEMO_MEMBER.lastName, account.id],
  );
  if (!seeded) {
    await logActivity(account.id, "demo_seed", DEMO_SEED_VERSION);
  }
  await logActivity(account.id, "demo", "Sample household updated to Jordan Hale.");
  return getAccount(account.id);
}

export async function startDemo() {
  if (!(await takeLimit("demo", "start", DEMO_LIMIT))) {
    return { ok: false, limited: true, errors: ["Too many demo accounts were opened. Wait 15 minutes and try again."] };
  }
  const accountId = id("acct_");
  const email = `demo-${accountId.slice(-8)}@example.com`;
  const password = token();
  const timeZone = "America/Los_Angeles";
  const localTime = "21:00";
  await sql(
    `insert into accounts
      (id, email, password_hash, first_name, last_name, phone, phone_country, timezone, plan, home_mode, onboarding_step, is_demo, notify_email, sms_opt_in, address, city, region, postal_code, country, birth_year, gender, missed_sms)
     values ($1,$2,$3,$4,$5,'+12025550142','+1',$6,'plus','standard','done', true, true, true, '42 Cedar Lane', 'Portland', 'OR', '97205', 'United States', 1988, '', $7)`,
    [
      accountId,
      email,
      hashPassword(password),
      DEMO_MEMBER.firstName,
      DEMO_MEMBER.lastName,
      timeZone,
      DEFAULT_MISSED_SMS,
    ],
  );
  await recordConsent({
    accountId,
    subjectType: "member",
    subjectId: accountId,
    phone: "+12025550142",
    action: "sms_opt_in",
    text: MEMBER_DISCLOSURE,
    method: "demo_seed",
  });
  const now = new Date();
  const last = previousWeeklyDue(now, timeZone, 0, localTime);
  const scheduleId = id("sch_");
  const nextDue = nextAfterCheckin({
    checkedInAt: last,
    frequency: "weekly",
    localTime,
    timeZone,
  });
  await sql(
    `insert into schedules (id, account_id, kind, title, frequency, local_time, next_due_at, last_checkin_at, streak)
     values ($1,$2,'recurring','Sunday check-in','weekly',$3,$4,$5,4)`,
    [scheduleId, accountId, localTime, nextDue.toISOString(), last.toISOString()],
  );
  const people = [
    ["Alex", "Rivera", "+12025550148", "alex.rivera.demo@example.com", "opted_in", 1],
    ["Priya", "Shah", "+12025550174", "priya.shah.demo@example.com", "pending", 2],
    ["Chris", "Nguyen", "", "chris.nguyen.demo@example.com", "pending", 3],
  ];
  for (const [first, lastName, phone, contactEmail, status, order] of people) {
    const contactId = id("ctc_");
    await sql(
      `insert into contacts
        (id, account_id, first_name, last_name, phone, email, sort_order, consent_status, email_consent, consent_token, status_token, consent_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [
        contactId,
        accountId,
        first,
        lastName,
        phone,
        contactEmail,
        order,
        status,
        status === "opted_in",
        token(),
        token(),
        status === "opted_in" ? last.toISOString() : null,
      ],
    );
    if (status === "opted_in") {
      await recordConsent({
        accountId,
        subjectType: "contact",
        subjectId: contactId,
        phone,
        action: "sms_opt_in",
        text: CONTACT_DISCLOSURE,
        method: "demo_seed",
      });
    }
  }
  await sql(
    `insert into safety_pages (id, account_id, title, event_details, notes, meeting_location, vehicle, share_token)
     values ($1,$2,'Sunday dinner','Dinner with a friend at 6:30 PM.','If I miss the 9:00 PM check-in, please call me first.','Juniper Cafe, 18 Pine Street, Portland','Blue hatchback, plate SAFE01',$3)`,
    [id("saf_"), accountId, token()],
  );
  for (let week = 3; week >= 0; week -= 1) {
    const checkedAt = shiftWeekly(last, -week, timeZone, localTime);
    await sql(
      "insert into checkins (id, account_id, schedule_id, kind, template, idempotency_key, delivery_status, created_at) values ($1,$2,$3,'scheduled','I checked in successfully.',$4,'simulated',$5)",
      [id("chk_"), accountId, scheduleId, id("idem_"), checkedAt.toISOString()],
    );
  }
  await logActivity(accountId, "demo_seed", DEMO_SEED_VERSION);
  await logActivity(accountId, "demo", "Sample household opened. All people and messages are fictional.");
  const session = await createSession(accountId, true);
  return { ok: true, session, account: publicAccount(await getAccount(accountId)) };
}

export async function bootstrap(account) {
  const seeded = await ensureCurrentDemoIdentity(account);
  await tickAccount(seeded);
  const fresh = await getAccount(seeded.id);
  const now = accountNow(fresh);
  const tz = activeTimezone(fresh);
  const contacts = await contactsFor(fresh.id);
  const schedules = await schedulesFor(fresh.id);
  const active = schedules.filter((row) => row.status === "active");
  const next = active
    .map((row) => ({ row, due: effectiveDue(row, now), phase: schedulePhase(row, now) }))
    .filter((item) => item.due)
    .sort((a, b) => a.due - b.due)[0] || null;
  const escalation = await openEscalation(fresh.id);
  const acknowledgements = escalation
    ? await sql(
      `select a.*, c.first_name, c.last_name from acknowledgements a
       join contacts c on c.id = a.contact_id
       where a.escalation_id = $1`,
      [escalation.id],
    )
    : [];
  const checkins = await sql("select * from checkins where account_id = $1 order by created_at desc limit 30", [fresh.id]);
  const activity = await sql("select * from activity where account_id = $1 order by created_at desc limit 40", [fresh.id]);
  const messages = await sql("select * from messages where account_id = $1 order by created_at desc limit 40", [fresh.id]);
  const safety = await one("select id, title, event_details, notes, meeting_location, vehicle, photo_name, share_token, released_at, revoked_at, expires_at from safety_pages where account_id = $1 order by created_at desc limit 1", [fresh.id]);
  const familyMembers = fresh.family_id
    ? await sql(
      "select id, first_name, last_name, home_mode, family_role from accounts where family_id = $1 and deleted_at is null",
      [fresh.family_id],
    )
    : [];
  const familyStatus = [];
  for (const member of familyMembers) {
    const memberSchedules = await schedulesFor(member.id);
    const current = memberSchedules.find((row) => row.status === "active");
    familyStatus.push({
      id: member.id,
      name: `${member.first_name} ${member.last_name}`,
      role: member.family_role,
      mode: member.home_mode,
      phase: current ? schedulePhase(current, accountNow(await getAccount(member.id))) : "unset",
    });
  }
  return {
    account: publicAccount(fresh),
    now: now.toISOString(),
    timezone: tz,
    greeting: greeting(now, tz, fresh.first_name),
    quote: quoteFor(now),
    plan: planOf(fresh),
    contacts,
    schedules,
    next: next
      ? { id: next.row.id, title: next.row.title, due: next.due.toISOString(), phase: next.phase, streak: next.row.streak, kind: next.row.kind }
      : null,
    escalation,
    acknowledgements,
    checkins,
    activity,
    messages,
    safety,
    familyStatus,
    disclosureVersion: DISCLOSURE_VERSION,
    memberDisclosure: MEMBER_DISCLOSURE,
  };
}

export { publicAccount, STOP_WORDS };
