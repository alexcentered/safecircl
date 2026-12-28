/**
 * Demo providers. These never call a network, never send a real message,
 * and never charge a card. Swap the exported objects for real adapters later.
 */

function stamp(kind, payload) {
  return {
    ok: true,
    simulated: true,
    provider: "demo",
    channel: kind,
    status: "simulated",
    ...payload,
  };
}

export const smsProvider = {
  name: "demo-sms",
  async send({ to, body }) {
    return stamp("sms", { to, body, label: "Demo SMS. Nothing was sent." });
  },
};

export const voiceProvider = {
  name: "demo-voice",
  async call({ to, script }) {
    return stamp("voice", { to, body: script, label: "Demo call. No phone rang." });
  },
};

export const emailProvider = {
  name: "demo-email",
  async send({ to, subject, body }) {
    return stamp("email", { to, subject, body, label: "Demo email. Nothing was sent." });
  },
};

export const paymentProvider = {
  name: "demo-payments",
  async charge({ plan, period, amount }) {
    return stamp("payment", {
      plan,
      period,
      amount,
      label: "Demo checkout. No card was charged.",
    });
  },
};
