export const DISCLOSURE_VERSION = "sms-disclosure-2026-12-28";

export const MEMBER_DISCLOSURE =
  "SafeCircl, operated by KeysToMyWishes.com LLC, will text this number with check-in reminders and account notices. Message frequency varies. Msg & data rates may apply. Reply HELP for help or STOP to opt out. Consent is optional and is not required to use SafeCircl or to buy a plan.";

export const CONTACT_DISCLOSURE =
  "SafeCircl, operated by KeysToMyWishes.com LLC, will text this number with status updates, missed-check-in alerts, and check-on-me requests from the person who invited you. Message frequency varies. Msg & data rates may apply. Reply HELP for help or STOP to opt out. Email notices are a separate choice. SafeCircl does not send check-in notices until you agree.";

export const MEMBER_CONFIRMATION =
  "SafeCircl: You're signed up for check-in reminders. Message frequency varies. Msg & data rates may apply. Reply HELP for help or STOP to opt out.";

export const HELP_REPLY =
  "SafeCircl: Help is at information@safecircl.com. Msg & data rates may apply. Reply STOP to opt out.";

export const STOP_WORDS = new Set(["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT"]);
export const HELP_WORDS = new Set(["HELP", "INFO"]);

export function inboundKind(body) {
  const word = String(body || "").trim().split(/\s+/)[0]?.toUpperCase() || "";
  if (STOP_WORDS.has(word)) return "stop";
  if (HELP_WORDS.has(word)) return "help";
  return "other";
}

export function phoneSuppressed(phone, suppressions) {
  return suppressions.some((row) => row.phone === phone);
}

export function canTextMember(account, suppressions = []) {
  if (!account?.sms_opt_in) return false;
  const phone = account.sms_phone || account.phone;
  if (!phone) return false;
  return !phoneSuppressed(phone, suppressions);
}

export function canTextContact(contact, suppressions = []) {
  if (!contact?.phone) return false;
  if (contact.consent_status !== "opted_in") return false;
  if (contact.stopped_at) return false;
  return !phoneSuppressed(contact.phone, suppressions);
}

export function canEmailContact(contact) {
  return Boolean(contact?.email) && Boolean(contact.email_consent) && contact.consent_status !== "opted_out";
}

export function contactAgreed(contact) {
  if (!contact || contact.consent_status === "opted_out") return false;
  return contact.consent_status === "opted_in" || Boolean(contact.email_consent);
}

export function reachableContacts(contacts, purpose, suppressions = []) {
  return contacts
    .filter((contact) => {
      if (purpose === "im_ok" && !contact.notify_im_ok) return false;
      if (purpose === "checkin" && !contact.notify_checkin) return false;
      if (purpose === "missed" && !contact.notify_missed) return false;
      if (purpose === "help" && !contact.notify_help) return false;
      return canTextContact(contact, suppressions) || canEmailContact(contact);
    })
    .sort((a, b) => a.sort_order - b.sort_order);
}
