export function formatPhone(phone, country = "+1") {
  const raw = String(phone || "").trim();
  if (!raw) return "";
  const digits = raw.replace(/\D/g, "");
  const calling = String(country || "+1");
  if ((calling === "+1" || raw.startsWith("+1")) && digits.length === 11 && digits.startsWith("1")) {
    return `(${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
  }
  if (calling === "+1" && digits.length === 10) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  if (raw.startsWith("+") && digits.length > 4) {
    return `+${digits}`;
  }
  return raw;
}

export function hoursLabel(value) {
  const count = Number(value);
  if (!Number.isFinite(count)) return "";
  const amount = Number.isInteger(count) ? String(count) : String(count);
  return `${amount} ${count === 1 ? "hour" : "hours"}`;
}

export function hoursLater(value, suffix = "later") {
  const label = hoursLabel(value);
  return label ? `${label} ${suffix}` : "";
}

export function titleCase(value) {
  const text = String(value || "").replaceAll("_", " ").trim();
  if (!text) return "";
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const PHASE_LABEL = {
  upcoming: "Upcoming",
  grace: "Due now",
  missed: "Missed",
  paused: "Paused",
  unset: "No check-in set",
  inactive: "Inactive",
};

export const CHANNEL_LABEL = {
  sms: "SMS",
  voice: "Call",
  email: "Email",
  payment: "Payment",
};

export function channelLabel(value) {
  return CHANNEL_LABEL[value] || titleCase(value);
}
