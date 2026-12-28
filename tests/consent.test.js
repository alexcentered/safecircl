import test from "node:test";
import assert from "node:assert/strict";
import {
  canEmailContact,
  canTextContact,
  canTextMember,
  contactAgreed,
  inboundKind,
  reachableContacts,
} from "../lib/consent.js";

test("member texts require a separate opt-in", () => {
  assert.equal(canTextMember({ sms_opt_in: false, phone: "+12025550142" }), false);
  assert.equal(canTextMember({ sms_opt_in: true, phone: "+12025550142" }), true);
  assert.equal(canTextMember({ sms_opt_in: true, phone: "+12025550142" }, [{ phone: "+12025550142" }]), false);
});

test("a trusted contact is not texted until they opt in", () => {
  const pending = { phone: "+12025550148", consent_status: "pending" };
  const opted = { phone: "+12025550148", consent_status: "opted_in" };
  assert.equal(canTextContact(pending), false);
  assert.equal(canTextContact(opted), true);
  assert.equal(canTextContact({ ...opted, stopped_at: "2026-12-28" }), false);
});

test("STOP and HELP are recognized", () => {
  assert.equal(inboundKind("stop"), "stop");
  assert.equal(inboundKind("UNSUBSCRIBE"), "stop");
  assert.equal(inboundKind("help"), "help");
  assert.equal(inboundKind("I'm OK"), "other");
});

test("pending contacts are not emailed or shown a status page", () => {
  const pending = { first_name: "Priya", last_name: "Shah", phone: "+12025550174", email: "priya.shah.demo@example.com", consent_status: "pending", email_consent: false, notify_missed: true, sort_order: 1 };
  const jordan = { first_name: "Jordan", last_name: "Ellis", phone: "+12025550148", email: "jordan.ellis.demo@example.com", consent_status: "opted_in", email_consent: true, notify_missed: true, sort_order: 2 };
  assert.equal(canEmailContact(pending), false);
  assert.equal(contactAgreed(pending), false);
  assert.equal(canEmailContact(jordan), true);
  assert.equal(contactAgreed(jordan), true);
  const reached = reachableContacts([pending, jordan], "missed");
  assert.deepEqual(reached.map((c) => c.first_name), ["Jordan"]);
});
