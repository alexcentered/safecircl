# SafeCircl compliance checklist

This is a product checklist for the preview in this repository. It is not legal advice, not a certification, and not approval to launch. Counsel should review the policy pages and the live message program before any real text, call, or charge.

Legal entity, where a legal name is required: KeysToMyWishes.com LLC. Consumer brand: SafeCircl.

## GitHub Pages browser preview

The static site at `https://alexcentered.github.io/safecircl/` is a browser-only preview of the same product surface.

| Preview limit | What that means for compliance |
| --- | --- |
| Data stays in the visitor’s browser storage | Nothing is sent to SafeCircl servers, a carrier, or another outside service from the Pages build |
| Passwords are hashed in the browser | Sign-up and log-in screens warn visitors not to use a real password or real personal details; plain-text passwords are not stored |
| Check-ins and escalation only while the page is open | Missed-check-in timers, grace reminders, and contact notices do not run in the background after the tab closes |
| SMS, voice, email, and payments stay simulated | Demo inbox labeling still applies; no live message program runs from Pages |
| Separate unchecked SMS opt-in and contact self-consent | Same forms and disclosures as the server preview, including Privacy, Terms, SMS Terms, and the emergency disclaimer |

The local server app (`npm run dev` / `npm start`) remains available for development and a future real launch. Do not treat the Pages preview as a hosted backend or as certified emergency monitoring.

## Pricing choice

Founding-member prices are Free $0, Plus $5.99/month or $59.99/year, and Family $12.99/month or $129.99/year. Free includes 1 trusted contact. Plus and Family include up to 6 trusted contacts.

## Implemented in the product

| Requirement | Where it is implemented |
| --- | --- |
| Separate, unchecked member SMS consent, not required to sign up or buy a plan | Sign-up form; Plan checkout checkbox; Settings text-reminder panel |
| Member disclosure: brand, operator, message types, frequency, rates, HELP/STOP, policy links | Sign-up consent text; Settings and Plan disclosures; `/sms-terms`; `/privacy`; `/terms` |
| Trusted-contact consent is personal and starts pending | Adding a contact does not opt them in. `/consent/[token]` is their own form, and Agree stays disabled until the box is checked |
| Invitations are email or a shared link, not an unsolicited text | My Circle → Send invitation writes a demo email only |
| Consent records with time, method, and disclosure version | `consent_records` table, written on opt-in, decline, and STOP |
| Confirmation message after opt-in | Demo inbox, labeled simulated |
| HELP and STOP, including STOP synonyms | Demo inbox inbound simulator, limited to numbers on the signed-in account; `/support`; SMS Terms |
| Recurring demo texts identify SafeCircl and include STOP wording | Message templates in `lib/service.js` and `lib/consent.js` |
| Purchase and app use work with SMS off | Signup and checkout tests; Plan screen |
| Password-reset codes stay on email, not SMS | Forgot-password flow never returns or displays a reset code. This preview cannot send real email, and the form says so |
| Public Privacy Policy, Terms, and SMS Terms | `/privacy`, `/terms`, `/sms-terms`, linked from sign-up, consent, settings, and the footer |
| Notice that numbers and consent are not sold or shared for marketing | Privacy Policy and SMS Terms |
| No sale of personal data; no ad trackers | No third-party analytics scripts |
| CCPA-style choices: know, correct, delete, no sale | Privacy Policy; Settings export, profile edit, and deletion |
| Location off by default, attached only to one action | Settings and check-in checkbox; stored only when shared |
| Quiet hours pause the routine reminder; I’m OK, Help, and missed check-ins still go through | Settings reminders; `lib/time.js` |
| Per-contact notice choices | My Circle edit form; `notify_*` columns |
| Data export | Settings → Download my data, `/api/export` |
| Account deletion stops schedules | Settings → Delete account |
| Contacts can decline texts | Consent form Decline, and STOP |
| Emergency disclaimer | Home, Help confirmation, onboarding, footer, Terms, FAQ, safety pages |
| Help does not claim dispatch, and an empty circle cannot send Help | Help confirmation lists reachable contacts, offers Call 911, and disables notify when nobody can be reached |
| Do not claim contacts were notified unless recorded | Check-in and Help results say the notice was recorded in the demo outbox |
| Subscription price, period, renewal, and cancellation | Pricing page and Plan screen, including cancel |
| Account isolation | Every query is scoped to the signed-in account; covered by tests |
| Session expiry asks the person to log in again | API returns a sign-in message instead of an empty account |
| Safety-page links are unguessable, closed until release, and revocable | `/safety/[token]`; Safety page screen |
| Accessibility: contrast, labels, focus, 24px targets, reduced motion | Theme tokens and app CSS; `--dim` is lightened to pass AA |
| Demo labeling | Banner on the app; provider results say simulated |
| No claim of end-to-end encryption or continuous tracking | Marketing copy and Privacy Policy |

## Still needs a person or a lawyer before launch

- Counsel review of Privacy Policy, Terms, and SMS Terms.
- Password reset in this preview cannot deliver a code, because email is simulated and the code is never shown. A live service must send that code only to the account email and must not reveal whether an email is registered.
- A monitored support mailbox and phone for HELP. The preview lists the public support contacts and does not prove they are staffed.
- Real SMS, voice, email, and payment providers. This repository must not be pointed at a live carrier or processor without a separate review.
- Message-campaign registration under the legal entity, sample screenshots of both consent forms, and confirmation that production texts match the approved flow.
- Confirmation that password-reset codes stay on email, not SMS, unless a separate campaign is approved.
- Whether production texts include links or phone numbers.
- Apple or store billing rules if a native app is submitted later, including in-app purchase, restore purchases, and a store privacy label. This preview is a web app with simulated checkout.
- A staffed process for privacy requests and deletion requests from contacts.
- Whether the service will be offered outside the United States. The draft policy says U.S.-only until that review happens. GDPR work is deferred until that decision.
- Security review of hosting, encryption at rest, backups, and incident response. The preview does not claim end-to-end encryption.
- Manual accessibility testing with VoiceOver, TalkBack, and 200% text on real phones.
- Confirmation that the support phone and email on the public pages are the ones the business wants to publish.
- California automatic-renewal notices, if a live paid plan is offered on the web.

Do not describe this preview as certified, approved, or ready for live emergency use.
