# Innovative AI · Commercial pilot
26 December 2026

## What a client can try

1. Open [Client portal](https://innovative-ai-converse.pages.dev/portal). The status panel shows the channel, recent submissions and delivery issues. It refreshes every minute while visible. A submitted reply has not necessarily been read or delivered.
2. Under Login security, enter the current password, add the setup key to an authenticator app, save the single-use recovery code separately and verify a fresh code. Enabling this signs out other owner browsers. The recovery code replaces the authenticator code once and still requires the password. Sign in again with a new code after the current 30-second period.
3. Open Plan details to review browsers. If you see an unknown login, revoke its session, ask the admin to change the password and review the recent security events.
4. Import approved business information from TXT, Markdown, text PDF or a saved HTML file. Review extracted text before saving. Remove private information and outdated pricing. Pick a guide in the prompt builder, supply your actual services and hours and test it.
5. Open [Sales Desk](https://innovative-ai-converse.pages.dev/sales). Follow-ups includes possible complaints, price objections and quiet proposals. A flag is a suggestion for review. It sends no messages.
6. Book a slot. Add to Google Calendar opens a draft. Save the event there and update changes separately. Use the owner report for recent activity, lead labels, stage and CSV export. Collections are sandbox figures.

## Team access

[Team management](https://innovative-ai-converse.pages.dev/sales#team) is for the workspace owner. The pilot uses zero additional seats on Starter, one on Growth and two on Business. Seats have one concurrent session each and are separate from owner browser limits. No automatic charges are made. Review this packaging before publishing prices.

Create a named invitation and send the private link directly to the intended recipient. Anyone with the unused link can claim it for 24 hours. Remove an expired or misdirected invite. The member must save the member ID and set a password. Returning members use [Team inbox](https://innovative-ai-converse.pages.dev/team).

Agents can see the latest message for up to 100 assigned buyers. Managers have the same controls across the latest 100 buyers. Both can pause or resume AI for eligible chats. They cannot access billing, owner settings or quotes with a member session. Reply manually from WhatsApp after taking over. Removing a seat revokes access on the next API request. If a plan downgrade leaves too many seats, remove excess seats to restore staff access.

## Admin launch gates

- Review [Clients](https://innovative-ai-converse.pages.dev/admin#clients) and refresh connection alerts. Check recent incoming and submitted timestamps separately. Notices are in the dashboard. There is no background email or SMS alert.
- For the existing paired number, use the portal to reconnect the same phone if the session expires. Turn replies on after pairing. Verify a real incoming text from a second number. AWS runs the connector, but WhatsApp may revoke a session.
- For official onboarding, configure the Meta app and signup configuration IDs, app secret, verify token, thread key, supported graph version and token encryption key in the hosting provider secret settings. Check the webhook callback displayed in Admin. Verify inbound, outbound and delivery receipts on a test number before onboarding paid customers.
- Keep Razorpay in test mode until merchant credentials, webhook reconciliation, plan mapping, renewals, cancellation and refund flows have passed a payment test. No production collections are enabled by this release.
- Review customer consent, opt-out handling, human escalation, privacy notice, terms, deletion procedures, incident response and a tested backup restoration before the paid launch. Never promise zero account restrictions.
- Review the AI call budget before selling multiple plans. The current shared cap is 120 model calls per day, including retries. Reply quotas do not guarantee that each reply uses AI.

## Remaining integrations and product work

Official provider activation, real invoices and payments, approved outbound reminders, live Google Sheets and Calendar synchronization, URL ingestion, a verified WhatsApp owner command channel, voice-to-reply, automatic negotiation, additional phone numbers, reseller billing, full white label and external notifications are outside this release. Owner OTP is optional. Staff OTP and self-service forgotten-password recovery remain open.
## Quotation and invoice register

In Sales Desk → Quotes & payments, approve the draft and open Pro forma / PDF. The register keeps the original seller, amount, scope and reference. Older eligible approved quotes can generate a pro forma on demand. Expired, declined and void proposals cannot be printed from the register. Sales Desk → Invoices shows up to 300 recent documents and supports buyer, item and reference search.

A full verified Razorpay sandbox collection creates one test invoice and replaces the printable pro forma. Partial collections keep the proposal open. These documents do not issue tax invoices, charge customers or send messages.
