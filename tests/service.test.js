import test from "node:test";
import assert from "node:assert/strict";

process.env.SAFECIRCL_MEMORY_DB = "1";
process.env.NODE_ENV = "test";

const service = await import("../lib/service.js");
const { closeDb, sql } = await import("../lib/db.js");

test("signup keeps SMS off unless the separate box is checked", async () => {
  const result = await service.signup({
    firstName: "Riley",
    lastName: "Ng",
    email: "riley.ng.demo@example.com",
    phone: "2025550199",
    phoneCountry: "+1",
    password: "SafeHome1!",
    confirm: "SafeHome1!",
    acceptTerms: true,
    smsOptIn: false,
  });
  assert.equal(result.ok, true);
  assert.equal(result.account.sms_opt_in, false);
  const texts = await sql("select * from messages where account_id = $1 and channel = 'sms'", [result.account.id]);
  assert.equal(texts.length, 0);
});

test("check-in is idempotent and a miss escalates only to opted-in contacts by text", async () => {
  const demo = await service.startDemo();
  const account = await service.getAccount(demo.account.id);
  const first = await service.recordCheckin(account, { kind: "im_ok", idempotencyKey: "same-tap", template: "I'm okay" });
  const second = await service.recordCheckin(account, { kind: "im_ok", idempotencyKey: "same-tap", template: "I'm okay" });
  assert.equal(first.ok, true);
  assert.equal(second.duplicate, true);

  await service.previewMiss(await service.getAccount(account.id));
  await service.advanceClock(await service.getAccount(account.id), 5);
  const messages = await sql("select recipient, body, channel from messages where account_id = $1 and related_kind = 'missed_contact'", [account.id]);
  const sms = messages.filter((row) => row.channel === "sms").map((row) => row.recipient);
  assert.ok(sms.includes("+12025550148"));
  assert.equal(sms.includes("+12025550174"), false);
  const priyaEmail = messages.filter((row) => row.channel === "email" && row.recipient === "priya.shah.demo@example.com");
  assert.equal(priyaEmail.length, 0);
  const alexEmail = messages.filter((row) => row.channel === "email" && row.recipient === "alex.rivera.demo@example.com");
  assert.ok(alexEmail.length >= 1);
});

test("bootstrap renames an older Maya demo household to Jordan Hale", async () => {
  const demo = await service.startDemo();
  await sql(
    `update accounts set first_name = 'Maya', last_name = 'Chen', gender = 'woman', notes = ''
     where id = $1`,
    [demo.account.id],
  );
  const state = await service.bootstrap(await service.getAccount(demo.account.id));
  assert.equal(state.account.first_name, "Jordan");
  assert.equal(state.account.last_name, "Hale");
  assert.equal(state.account.gender, "");
  assert.match(state.greeting, /Jordan/);
});

test("contact consent is personal, and STOP suppresses later texts", async () => {
  const demo = await service.startDemo();
  const contacts = await sql("select * from contacts where account_id = $1 order by sort_order", [demo.account.id]);
  const priya = contacts.find((row) => row.first_name === "Priya");
  const denied = await service.submitContactConsent(priya.consent_token, { agree: true, smsConsent: false });
  assert.equal(denied.ok, false);
  const accepted = await service.submitContactConsent(priya.consent_token, { agree: true, smsConsent: true });
  assert.equal(accepted.status, "opted_in");
  const stop = await service.simulateInbound(await service.getAccount(demo.account.id), priya.phone, "STOP");
  assert.equal(stop.kind, "stop");
  const updated = await sql("select consent_status from contacts where id = $1", [priya.id]);
  assert.equal(updated[0].consent_status, "opted_out");
});

test("the demo inbound simulator cannot opt out a number from another account", async () => {
  const demo = await service.startDemo();
  const account = await service.getAccount(demo.account.id);
  const denied = await service.simulateInbound(account, "+12025550999", "STOP");
  assert.equal(denied.ok, false);
  const allowed = await service.simulateInbound(account, account.phone, "HELP");
  assert.equal(allowed.ok, true);
  assert.match(allowed.reply, /HELP|help|information@safecircl.com/);

  const other = await service.signup({
    firstName: "Sam",
    lastName: "Ortiz",
    email: "sam.ortiz.demo@example.com",
    phone: "2025550166",
    phoneCountry: "+1",
    password: "SafeHome1!",
    confirm: "SafeHome1!",
    acceptTerms: true,
    smsOptIn: true,
  });
  assert.equal(other.ok, true);
  const blocked = await service.simulateInbound(await service.getAccount(other.account.id), other.account.phone, "STOP");
  assert.equal(blocked.ok, false);
  await service.saveContact(account, {
    firstName: "Sam",
    lastName: "Ortiz",
    phone: "2025550166",
    phoneCountry: "+1",
  });
  const scoped = await service.simulateInbound(account, "+12025550166", "STOP");
  assert.equal(scoped.ok, true);
  const untouched = await service.getAccount(other.account.id);
  assert.equal(untouched.sms_opt_in, true);
});

test("the demo household has a coherent weekly check-in history", async () => {
  const demo = await service.startDemo();
  const state = await service.bootstrap(await service.getAccount(demo.account.id));
  assert.equal(state.account.sms_opt_in, true);
  assert.equal(state.schedules[0].title, "Sunday check-in");
  assert.equal(state.schedules[0].local_time, "21:00");
  assert.equal(state.schedules[0].streak, 4);
  assert.equal(state.checkins.length, 4);
  assert.ok(new Date(state.next.due).getTime() > new Date(state.now).getTime());
  assert.equal(state.safety.title, "Sunday dinner");
  assert.match(state.safety.notes, /9:00 PM/);
  assert.match(state.safety.vehicle, /SAFE01/);
  await service.previewMiss(await service.getAccount(demo.account.id));
  const missed = await service.bootstrap(await service.getAccount(demo.account.id));
  const missedAt = new Date(missed.escalation.missed_at);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(missedAt);
  assert.match(parts, /Sun/);
  assert.match(parts, /9:00/);
});

test("a new account does not see another account's contacts or family", async () => {
  const demo = await service.startDemo();
  const other = await service.signup({
    firstName: "Noah",
    lastName: "Patel",
    email: "noah.patel.demo@example.com",
    password: "SafeHome1!",
    confirm: "SafeHome1!",
    acceptTerms: true,
    smsOptIn: false,
  });
  const state = await service.bootstrap(await service.getAccount(other.account.id));
  assert.equal(state.contacts.length, 0);
  assert.equal(state.familyStatus.length, 0);
  const demoState = await service.bootstrap(await service.getAccount(demo.account.id));
  assert.ok(demoState.contacts.length >= 1);
});

test("safety page stays closed until release, then export and deletion work", async () => {
  const demo = await service.startDemo();
  const account = await service.getAccount(demo.account.id);
  const page = await sql("select share_token from safety_pages where account_id = $1", [account.id]);
  assert.equal(await service.safetyByToken(page[0].share_token), null);
  await service.previewMiss(account);
  await service.advanceClock(await service.getAccount(account.id), 5);
  const released = await service.safetyByToken(page[0].share_token);
  assert.equal(released.page.title, "Sunday dinner");
  const exported = await service.exportAccount(await service.getAccount(account.id));
  assert.equal(exported.profile.first_name, "Jordan");
  assert.equal(exported.profile.last_name, "Hale");
  await service.deleteAccount(await service.getAccount(account.id));
  assert.equal(await service.getAccount(account.id), null);
});

test("password reset never returns or stores a code for the requester", async () => {
  const created = await service.signup({
    firstName: "Avery",
    lastName: "Cole",
    email: "avery.cole.demo@example.com",
    password: "SafeHome1!",
    confirm: "SafeHome1!",
    acceptTerms: true,
    smsOptIn: false,
  });
  const reset = await service.requestPasswordReset("avery.cole.demo@example.com");
  assert.equal(reset.ok, true);
  assert.equal(reset.demoCode, undefined);
  assert.equal(JSON.stringify(reset).includes("demoCode"), false);
  assert.match(reset.message, /cannot send real email/);
  const unknown = await service.requestPasswordReset("nobody.demo@example.com");
  assert.equal(unknown.message, reset.message);
  const inbox = await sql("select body from messages where account_id = $1 and related_kind = 'password_reset'", [created.account.id]);
  assert.equal(inbox.length, 1);
  assert.equal(/\b\d{6}\b/.test(inbox[0].body), false);
  const denied = await service.resetPassword({
    email: "avery.cole.demo@example.com",
    code: "000000",
    password: "SafeHome2!",
    confirm: "SafeHome2!",
  });
  assert.equal(denied.ok, false);
});

test("login and reset attempts lock after repeated failures", async () => {
  await service.signup({
    firstName: "Morgan",
    lastName: "Lee",
    email: "morgan.lee.demo@example.com",
    password: "SafeHome1!",
    confirm: "SafeHome1!",
    acceptTerms: true,
    smsOptIn: false,
  });
  for (let i = 0; i < 8; i += 1) {
    const failed = await service.login({ email: "morgan.lee.demo@example.com", password: "WrongPass1!" });
    assert.equal(failed.ok, false);
  }
  const locked = await service.login({ email: "morgan.lee.demo@example.com", password: "SafeHome1!" });
  assert.equal(locked.limited, true);

  await service.requestPasswordReset("morgan.lee.demo@example.com");
  for (let i = 0; i < 5; i += 1) {
    const failed = await service.resetPassword({
      email: "morgan.lee.demo@example.com",
      code: "111111",
      password: "SafeHome2!",
      confirm: "SafeHome2!",
    });
    assert.equal(failed.ok, false);
  }
  const resetLocked = await service.resetPassword({
    email: "morgan.lee.demo@example.com",
    code: "111111",
    password: "SafeHome2!",
    confirm: "SafeHome2!",
  });
  assert.equal(resetLocked.limited, true);
});

test("a repeated acknowledgement does not text the circle again", async () => {
  const demo = await service.startDemo();
  const account = await service.getAccount(demo.account.id);
  const contacts = await sql("select * from contacts where account_id = $1", [account.id]);
  const alex = contacts.find((row) => row.first_name === "Alex");
  const priya = contacts.find((row) => row.first_name === "Priya");
  await service.submitContactConsent(priya.consent_token, { agree: true, smsConsent: true });
  await service.previewMiss(account);
  const first = await service.acknowledge(alex.status_token);
  assert.equal(first.ok, true);
  const second = await service.acknowledge(alex.status_token);
  assert.equal(second.ok, true);
  assert.equal(second.duplicate, true);
  const texts = await sql("select id from messages where account_id = $1 and related_kind = 'ack'", [account.id]);
  assert.equal(texts.length <= 1, true);
});

test("a repeated consent choice does not send another confirmation text", async () => {
  const demo = await service.startDemo();
  const contacts = await sql("select * from contacts where account_id = $1", [demo.account.id]);
  const priya = contacts.find((row) => row.first_name === "Priya");
  const first = await service.submitContactConsent(priya.consent_token, { agree: true, smsConsent: true });
  assert.equal(first.status, "opted_in");
  const second = await service.submitContactConsent(priya.consent_token, { agree: true, smsConsent: true });
  assert.equal(second.ok, true);
  const texts = await sql("select id from messages where account_id = $1 and related_kind = 'contact_confirm' and recipient = $2", [demo.account.id, priya.phone]);
  assert.equal(texts.length, 1);
});

test("notice text is limited and pending contacts are not notified", async () => {
  const demo = await service.startDemo();
  const account = await service.getAccount(demo.account.id);
  const long = `I'm okay ${"please call everyone now ".repeat(20)}`;
  await service.recordCheckin(account, { kind: "im_ok", idempotencyKey: "long-note", template: long });
  const notices = await sql("select recipient, body, channel from messages where account_id = $1 and related_kind = 'im_ok'", [account.id]);
  assert.ok(notices.length >= 1);
  assert.equal(notices.some((row) => row.body.includes("please call everyone now")), false);
  assert.equal(notices.some((row) => row.recipient === "priya.shah.demo@example.com"), false);
  assert.equal(notices.some((row) => row.recipient === "+12025550174"), false);
  assert.ok(notices.some((row) => row.recipient === "+12025550148" || row.recipient === "alex.rivera.demo@example.com"));
});

test("a contact status link stays closed until that contact agrees", async () => {
  const demo = await service.startDemo();
  const contacts = await sql("select * from contacts where account_id = $1 order by sort_order", [demo.account.id]);
  const alex = contacts.find((row) => row.first_name === "Alex");
  const priya = contacts.find((row) => row.first_name === "Priya");
  const open = await service.publicStatus(alex.status_token);
  assert.equal(open.ok, true);
  assert.equal(open.memberName, "Jordan Hale");
  const closed = await service.publicStatus(priya.status_token);
  assert.equal(closed.ok, false);
  const ack = await service.acknowledge(priya.status_token);
  assert.equal(ack.ok, false);
  const agreed = await service.submitContactConsent(priya.consent_token, { agree: true, smsConsent: false, emailConsent: true });
  assert.equal(agreed.ok, true);
  const opened = await service.publicStatus(priya.status_token);
  assert.equal(opened.ok, true);
});

test.after(async () => {
  await closeDb();
});
