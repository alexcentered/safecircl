import {
  acknowledge,
  advanceClock,
  bootstrap,
  cancelPlan,
  cancelSchedule,
  changePassword,
  checkout,
  contactByConsentToken,
  deleteAccount,
  deleteContact,
  destroySession,
  exportAccount,
  getAccount,
  simulateInbound,
  inviteContact,
  inviteFamily,
  login,
  moveContact,
  pauseSchedule,
  previewMiss,
  publicStatus,
  recordCheckin,
  requestPasswordReset,
  resetPassword,
  revokeSafetyPage,
  safetyByToken,
  saveContact,
  saveSafetyPage,
  saveSchedule,
  signup,
  snoozeSchedule,
  startDemo,
  submitContactConsent,
  updateProfile,
  updateSettings,
  accountFromSession,
} from "./service.js";
import { CONTACT_DISCLOSURE, MEMBER_DISCLOSURE } from "./consent.js";
import { EMERGENCY_DISCLAIMER } from "./copy.js";
import { clearSessionToken, readSessionToken, writeSessionToken } from "./session-client.js";

function ok(data, status = 200) {
  return { status, data };
}

function fail(errors, status = 400, extra = {}) {
  return { status, data: { ok: false, errors: Array.isArray(errors) ? errors : [errors], ...extra } };
}

async function requireAccount() {
  const account = await accountFromSession(readSessionToken());
  if (!account) {
    return { error: fail(["Your session ended. Log in again to continue. Your data is still saved."], 401) };
  }
  return { account };
}

function withSession(result) {
  if (!result.ok) return fail(result.errors || ["Could not continue."], result.limited ? 429 : 400, { limited: result.limited });
  writeSessionToken(result.session.token, result.session.remember);
  return ok({ ok: true, account: result.account });
}

function normalizePath(path) {
  return String(path || "").replace(/^\/api\/?/, "").replace(/\/+$/, "");
}

export async function handleClientApi(path, options = {}) {
  const route = normalizePath(path);
  const method = String(options.method || "GET").toUpperCase();
  let body = {};
  if (options.body) {
    try {
      body = typeof options.body === "string" ? JSON.parse(options.body) : options.body;
    } catch {
      body = {};
    }
  }

  if (method === "GET" && route === "health") return ok({ ok: true, demo: true });

  if (method === "GET" && route === "me") {
    const gate = await requireAccount();
    if (gate.error) return gate.error;
    return ok({ ok: true, ...(await bootstrap(gate.account)) });
  }

  if (method === "GET" && route === "export") {
    const gate = await requireAccount();
    if (gate.error) return gate.error;
    return ok(await exportAccount(gate.account));
  }

  if (method === "GET" && route === "disclosures") {
    return ok({ ok: true, member: MEMBER_DISCLOSURE, contact: CONTACT_DISCLOSURE, disclaimer: EMERGENCY_DISCLAIMER });
  }

  const publicParts = route.split("/");
  if (method === "GET" && publicParts[0] === "public" && publicParts[1] === "consent" && publicParts[2]) {
    const contact = await contactByConsentToken(publicParts[2]);
    if (!contact) return fail(["This invitation link is not valid."], 404);
    const account = await getAccount(contact.account_id);
    return ok({
      ok: true,
      memberName: account ? `${account.first_name} ${account.last_name}` : "A SafeCircl member",
      contactName: `${contact.first_name} ${contact.last_name}`,
      phone: contact.phone,
      email: contact.email,
      status: contact.consent_status,
      emailConsent: Boolean(contact.email_consent),
      disclosure: CONTACT_DISCLOSURE,
      disclaimer: EMERGENCY_DISCLAIMER,
    });
  }

  if (method === "GET" && publicParts[0] === "public" && publicParts[1] === "status" && publicParts[2]) {
    const status = await publicStatus(publicParts[2]);
    if (!status.ok) return fail(status.errors || ["Not found."], 404);
    return ok({ ...status, disclaimer: EMERGENCY_DISCLAIMER });
  }

  if (method === "GET" && publicParts[0] === "public" && publicParts[1] === "safety" && publicParts[2]) {
    const found = await safetyByToken(publicParts[2]);
    if (!found) return fail(["This safety page is not available."], 404);
    return ok({
      ok: true,
      firstName: found.firstName,
      title: found.page.title,
      eventDetails: found.page.event_details,
      notes: found.page.notes,
      meetingLocation: found.page.meeting_location,
      vehicle: found.page.vehicle,
      photoName: found.page.photo_name,
      photoData: found.page.photo_data,
      disclaimer: EMERGENCY_DISCLAIMER,
    });
  }

  if (method !== "POST") return fail(["Not found."], 404);

  if (route === "auth/signup") return withSession(await signup(body));
  if (route === "auth/login") return withSession(await login(body));
  if (route === "auth/demo") return withSession(await startDemo());
  if (route === "auth/forgot") {
    const reset = await requestPasswordReset(body.email);
    return reset.ok ? ok(reset) : fail(reset.errors, 429, { limited: true });
  }
  if (route === "auth/reset") {
    const reset = await resetPassword(body);
    return reset.ok ? ok(reset) : fail(reset.errors, reset.limited ? 429 : 400, { limited: reset.limited });
  }
  if (route === "auth/logout") {
    await destroySession(readSessionToken());
    clearSessionToken();
    return ok({ ok: true });
  }

  if (publicParts[0] === "public" && publicParts[1] === "consent" && publicParts[2]) {
    const result = await submitContactConsent(publicParts[2], body);
    return result.ok ? ok(result) : fail(result.errors, result.limited ? 429 : 400, { limited: result.limited });
  }
  if (publicParts[0] === "public" && publicParts[1] === "status" && publicParts[2] && publicParts[3] === "ack") {
    const result = await acknowledge(publicParts[2]);
    return result.ok ? ok(result) : fail(result.errors, result.limited ? 429 : 400, { limited: result.limited });
  }

  const gate = await requireAccount();
  if (gate.error) return gate.error;
  const account = gate.account;

  const actions = {
    checkin: () => recordCheckin(account, body),
    snooze: () => snoozeSchedule(account, body.scheduleId, body.minutes),
    schedule: () => saveSchedule(account, body),
    "schedule/pause": () => pauseSchedule(account, body.scheduleId, body.until),
    "schedule/cancel": () => cancelSchedule(account, body.scheduleId),
    contact: () => saveContact(account, body),
    "contact/delete": () => deleteContact(account, body.id),
    "contact/move": () => moveContact(account, body.id, body.direction),
    "contact/invite": () => inviteContact(account, body.id),
    profile: () => updateProfile(account, body),
    settings: () => updateSettings(account, body),
    password: () => changePassword(account, body),
    safety: () => saveSafetyPage(account, body),
    "safety/revoke": () => revokeSafetyPage(account),
    "plan/checkout": () => checkout(account, body),
    "plan/cancel": () => cancelPlan(account),
    "family/invite": () => inviteFamily(account, body.email),
    "account/delete": () => deleteAccount(account),
    "demo/advance": () => advanceClock(account, body.hours),
    "demo/miss": () => previewMiss(account),
    "demo/inbound": () => simulateInbound(account, body.phone || account.phone, body.body || ""),
  };

  const action = actions[route];
  if (!action) return fail(["Not found."], 404);
  const result = await action();
  if (route === "account/delete" && result.ok) {
    clearSessionToken();
    return ok(result);
  }
  if (result.ok === false) return fail(result.errors || ["Something went wrong."], 400, result);
  return ok(result);
}
