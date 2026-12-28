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
} from "../../../lib/service.js";
import { clearCookie, currentAccount, json, readBody, sameOriginWrite, sessionCookie } from "../../../lib/http.js";
import { CONTACT_DISCLOSURE, MEMBER_DISCLOSURE } from "../../../lib/consent.js";
import { EMERGENCY_DISCLAIMER } from "../../../lib/copy.js";

export const dynamic = "force-dynamic";

function withSession(result) {
  if (!result.ok) return json(result, 400);
  return json(
    { ok: true, account: result.account },
    200,
    { "set-cookie": sessionCookie(result.session.token, result.session.expires, result.session.remember) },
  );
}

async function requireAccount() {
  const account = await currentAccount();
  if (!account) return { error: json({ ok: false, errors: ["Your session ended. Log in again to continue. Your data is still saved."] }, 401) };
  return { account };
}

export async function GET(request, { params }) {
  const slug = (await params).slug || [];
  const path = slug.join("/");

  if (path === "health") return json({ ok: true, demo: true });

  if (path === "me") {
    const gate = await requireAccount();
    if (gate.error) return gate.error;
    return json({ ok: true, ...(await bootstrap(gate.account)) });
  }

  if (path === "export") {
    const gate = await requireAccount();
    if (gate.error) return gate.error;
    const data = await exportAccount(gate.account);
    return new Response(JSON.stringify(data, null, 2), {
      headers: {
        "content-type": "application/json",
        "content-disposition": "attachment; filename=safecircl-export.json",
        "cache-control": "private, no-store",
      },
    });
  }

  if (slug[0] === "public" && slug[1] === "consent" && slug[2]) {
    const contact = await contactByConsentToken(slug[2]);
    if (!contact) return json({ ok: false, errors: ["This invitation link is not valid."] }, 404);
    const account = await getAccount(contact.account_id);
    return json({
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

  if (slug[0] === "public" && slug[1] === "status" && slug[2]) {
    const status = await publicStatus(slug[2]);
    if (!status.ok) return json(status, 404);
    return json({ ...status, disclaimer: EMERGENCY_DISCLAIMER });
  }

  if (slug[0] === "public" && slug[1] === "safety" && slug[2]) {
    const found = await safetyByToken(slug[2]);
    if (!found) return json({ ok: false, errors: ["This safety page is not available."] }, 404);
    return json({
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

  if (path === "disclosures") {
    return json({ ok: true, member: MEMBER_DISCLOSURE, contact: CONTACT_DISCLOSURE, disclaimer: EMERGENCY_DISCLAIMER });
  }

  return json({ ok: false, errors: ["Not found."] }, 404);
}

export async function POST(request, { params }) {
  const slug = (await params).slug || [];
  const path = slug.join("/");
  if (!sameOriginWrite(request)) return json({ ok: false, errors: ["This request was blocked."] }, 403);
  const body = await readBody(request);

  if (path === "auth/signup") {
    const result = await signup(body);
    if (!result.ok) return json(result, result.limited ? 429 : 400);
    return withSession(result);
  }
  if (path === "auth/login") {
    const result = await login(body);
    if (!result.ok) return json(result, result.limited ? 429 : 400);
    return withSession(result);
  }
  if (path === "auth/demo") {
    const result = await startDemo();
    if (!result.ok) return json(result, result.limited ? 429 : 400);
    return withSession(result);
  }
  if (path === "auth/forgot") {
    const reset = await requestPasswordReset(body.email);
    return json(reset, reset.ok ? 200 : 429);
  }
  if (path === "auth/reset") {
    const reset = await resetPassword(body);
    return json(reset, reset.ok ? 200 : reset.limited ? 429 : 400);
  }

  if (path === "auth/logout") {
    const jarToken = request.headers.get("cookie") || "";
    const match = jarToken.match(/safecircl_session=([^;]+)/);
    await destroySession(match?.[1] || "");
    return json({ ok: true }, 200, { "set-cookie": clearCookie() });
  }

  if (slug[0] === "public" && slug[1] === "consent" && slug[2]) {
    const result = await submitContactConsent(slug[2], body);
    return json(result, result.ok ? 200 : result.limited ? 429 : 400);
  }
  if (slug[0] === "public" && slug[1] === "status" && slug[2] && slug[3] === "ack") {
    const result = await acknowledge(slug[2]);
    return json(result, result.ok ? 200 : result.limited ? 429 : 400);
  }
  const gate = await requireAccount();
  if (gate.error) return gate.error;
  const account = gate.account;

  const actions = {
    "checkin": () => recordCheckin(account, body),
    "snooze": () => snoozeSchedule(account, body.scheduleId, body.minutes),
    "schedule": () => saveSchedule(account, body),
    "schedule/pause": () => pauseSchedule(account, body.scheduleId, body.until),
    "schedule/cancel": () => cancelSchedule(account, body.scheduleId),
    "contact": () => saveContact(account, body),
    "contact/delete": () => deleteContact(account, body.id),
    "contact/move": () => moveContact(account, body.id, body.direction),
    "contact/invite": () => inviteContact(account, body.id),
    "profile": () => updateProfile(account, body),
    "settings": () => updateSettings(account, body),
    "password": () => changePassword(account, body),
    "safety": () => saveSafetyPage(account, body),
    "safety/revoke": () => revokeSafetyPage(account),
    "plan/checkout": () => checkout(account, body),
    "plan/cancel": () => cancelPlan(account),
    "family/invite": () => inviteFamily(account, body.email),
    "account/delete": () => deleteAccount(account),
    "demo/advance": () => advanceClock(account, body.hours),
    "demo/miss": () => previewMiss(account),
    "demo/inbound": () => simulateInbound(account, body.phone || account.phone, body.body || ""),
  };

  const action = actions[path];
  if (!action) return json({ ok: false, errors: ["Not found."] }, 404);
  const result = await action();
  if (path === "account/delete" && result.ok) {
    return json(result, 200, { "set-cookie": clearCookie() });
  }
  return json(result, result.ok === false ? 400 : 200);
}
