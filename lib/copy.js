export const QUOTES = [
  "A short check-in can spare someone a long worry.",
  "Tell the people who care that you got home.",
  "Independence is easier when someone knows you are OK.",
  "One tap is enough for an ordinary evening.",
  "Peace of mind is a message, not a map.",
];

export const IM_OK_TEMPLATES = [
  "I'm okay",
  "I made it home safely.",
  "My flight landed safely.",
  "I arrived at my destination.",
  "Everything is good.",
  "I'm heading home.",
  "I checked in successfully.",
];

export const NOTICE_TEXT_MAX = 80;

export function noticePhrase(kind, template) {
  if (kind === "help" || kind === "check_on_me") return "Please check on me.";
  const value = String(template || "").trim().slice(0, NOTICE_TEXT_MAX);
  return IM_OK_TEMPLATES.includes(value) ? value : "I'm okay";
}

export const EMERGENCY_DISCLAIMER =
  "SafeCircl does not replace 911 or emergency services. In an emergency, call your local emergency number. SafeCircl is not a monitoring center.";

export const DEFAULT_MISSED_SMS =
  "SafeCircl: I missed a check-in. Please contact me directly. Reply STOP to opt out.";

export function quoteFor(date) {
  const day = Math.floor(date.getTime() / 86400000);
  return QUOTES[day % QUOTES.length];
}
