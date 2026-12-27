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

Official provider activation, real invoices and payments, outbound payment reminders, Calendar sync, voice-to-reply, unattended negotiation, additional phone numbers, reseller billing, full white label and external notifications remain open. Google Sheets and private owner commands require setup and an end-to-end test. Owner OTP is optional. Staff OTP and self-service forgotten-password recovery remain open.
## Quotation and invoice register

In Sales Desk → Quotes & payments, approve the draft and open Pro forma / PDF. The register keeps the original seller, amount, scope and reference. Older eligible approved quotes can generate a pro forma on demand. Expired, declined and void proposals cannot be printed from the register. Sales Desk → Invoices shows up to 300 recent documents and supports buyer, item and reference search.

A full verified Razorpay sandbox collection creates one test invoice and replaces the printable pro forma. Partial collections keep the proposal open. These documents do not issue tax invoices, charge customers or send messages.

## Phase 8 • Sales Desk

Open /sales#growth with an active client plan. Each workspace has its own settings.

1. Set the maximum discount and save. Open Quotes, select a buyer and item, enter the discount and preview the suggested reply. Review the scope and amount before sharing. Drafting sends nothing.
2. Enable balance alerts for internal review. Check upcoming balances and snooze items when needed. Collections are sandbox data. No payment requests go to customers.
3. Compare 7, 30 or 90 days of activity. Collection totals count new amounts only. Do not use these figures as verified bank receipts.
4. In the portal knowledge editor, import a public HTTPS page you have permission to use. Enter the final page address without query parameters. Review the draft, remove instructions and outdated information, then save. Repeat when the site changes.
5. Generate an owner command and send it privately from your second trusted number to the linked business number within ten minutes. Keep it secret. Try /owner today, /owner week, /owner month or /owner due. Revoke access when that phone changes hands.
6. Use a new private Google Sheet. In Extensions → Apps Script paste the supplied /sheet-sync.txt script. Run connectSalesDesk, authorize it and enter the private key generated in Growth. The script replaces the Sales Desk leads tab every 15 minutes with up to 1,000 recent eligible leads. Keep the sheet and script private. Revoke the key in Growth and run disconnectSalesDesk to stop the trigger. Delete any retained copies separately.

Before onboarding a paying customer, verify pairing, inbound and outbound replies with a consenting test contact, owner access, revocation and the actual payment provider. A running web dashboard alone does not establish WhatsApp delivery.

## Phase 9 • Admin operations

Open Admin → Clients. Workspace alerts refresh every minute with the tab visible and dialogs closed. Review a notice to find the account. Use Billing review, Due in 7 days and Browser slots full to filter. Closing the dashboard stops monitoring in that browser.

Starter, Growth and Business allow 1, 2 and 3 simultaneous owner browser sessions respectively. These are browser sessions, not physical phones. Review Browsers before revoking a session. Staff seats have separate limits.

For an existing Razorpay subscription, signed webhook events trigger a provider status check. If an event is delayed, select Verify status to fetch the current subscription by ID. This can update access immediately. It does not create a new charge. A pending or unpaid period cannot extend access. Confirm individual payments, refunds and settlement in Razorpay separately. Run test-mode checks before enabling live billing.

## Phase 10 • Trial onboarding

1. Direct businesses to /start or the trial link on /plans. Requests require consent. Repeated requests for the same email do not replace an invitation.
2. In Admin → Clients → Trial requests, verify the business email independently. Select Create link and deliver it privately to that address. The service does not send email. Replacing or declining invalidates the previous invitation. Unclaimed requests older than 30 days are cleaned up on new requests after any invitation expires.
3. Within 24 hours the client opens the link, enters the invited email and sets a password. A successful claim starts seven days of Starter access with one browser session and the standard 500 monthly replies. There is no automatic charge. Trial accounts are excluded from monthly plan value.
4. Sign in at /portal, add knowledge, set a tone, preview a reply, connect an eligible number and enable replies. Test with a consenting contact. Trial expiry ends access to automation. To convert after confirming payment, select Manage, set the agreed plan and change the access date. Manual access does not collect money.
5. Clients can open Plan details → Get referral link. The link leads to /start and tracks activated trials only. Referrers see a count. No rewards or payouts are configured.

## Phase 11 • Operations and client support

Open /operations after admin sign-in. Clients use /support after signing in at /portal. Refresh to check responses. Each ticket has a client-only conversation with support. Resolve or reopen it as needed. Avoid passwords, QR codes, personal customer details and payment credentials. The latest 100 tickets and latest 100 posts per conversation are displayed.

**Client password recovery**

Use /recover with the registered email. If email is disabled, the administrator verifies the owner independently, opens Operations → Recovery requests, issues a link and shares it privately with the registered address. Requests appear for 24 hours. A replacement link invalidates its predecessor. A successful reset invalidates the link and previous browser sessions while preserving two-step login. Links expire after 15 minutes. Admin and team accounts use separate credentials.

**Payments and renewals**

Record only independently verified INR receipts with unique references. Totals use entry time and exclude voided records. Voiding an entry does not refund money. Monthly plan value excludes trials and is separate from receipts. The register does not import provider transactions. For manual plans confirm payment and update access in Clients. For configured Razorpay subscriptions, signed webhooks and periodic checks refresh access from the existing provider subscription. The checks do not create subscriptions or initiate charges.

**Service email and timing**

Email is off by default. Configure a verified Resend sender in SERVICE_FROM, the API key in RESEND_API_KEY and the exact production HTTPS origin in SERVICE_ORIGIN without a trailing slash. Set SERVICE_MAIL to on only after testing a separate environment and reviewing recipients. Welcome messages apply to the first day of a Starter trial. Reminders run within the last three days and final day. Recovery emails contain private links. Accepted means provider acceptance only. Check recent email states in Operations. Failed sends require manual follow-up.

Background checks depend on successful authenticated WhatsApp runner polls. At most once per minute, process up to four new emails and check one stale subscription. A stopped runner delays these tasks even when the web dashboard is available. Webhooks still run independently.

**Branding**

Operations → Portal branding changes the shared name, monogram and accent on the client portal, recovery, support and operations pages. Marketing, Sales Desk, admin login, provider screens and the domain retain their existing branding.

## Phase 12 • Priority desk

Open /sales#priority after client sign-in. Human requests appear before due reminders and scored chats. Scores use sales signals from the latest message, saved notes and recent history. The desk considers up to 300 open chats and the latest 1,500 workspace messages within 30 days, with up to 15 messages per buyer. Review suggested project and budget details before saving. A saved note can influence future replies. Edit or forget it in Inbox.

Use Take over to acknowledge a human request. Automation stays paused until resumed. The in-app banner checks for updates every 30 seconds while visible. Optional browser notifications work for the current open tab subject to browser permission and background throttling.

Follow-up suggestions are drafts. Check buyer consent and the latest context before copying. Meeting suggestions use available half-hour slots on the internal calendar Monday through Saturday in India time. Confirm with the buyer before reserving. External calendar availability is not checked. No invitation is sent.

For voice notes, open Catalogue & media and upload permitted audio up to 1 MB, or select Review voice reply on an eligible incoming transcript. Correct the transcript, then draft a reply and verify all facts before sharing. Incoming QR media requires media support and opt-in. There is no automatic voice response.

Conversion uses current buyer stages across the workspace. Closed win rate divides won deals by won plus lost deals. Buyer to win divides won deals by all buyers. These figures depend on keeping deal stages current.

## WhatsApp access for current and future clients

Every active Starter, Growth or Business workspace without an assigned Meta number or existing Meta connection can request QR or phone pairing from the client portal. This includes active trials. Pairing starts only after the client confirms. No manual per-client database grant is required. Previously blocked records must be cleared before a new pairing. One workspace has one WhatsApp number, independent of browser session limits. Review WhatsApp Web restrictions before connecting.

In Admin → Clients use Search all clients or Previous and Next. Each page shows up to 100 clients. Metrics and alerts on that screen cover the current page. The 10,000-account test verifies eligibility in a local database. It does not verify concurrent sockets, provider quotas, message throughput or server capacity. Load-test the connector and review capacity before onboarding large cohorts.

## Phase 13 • Agencies

1. Create a dedicated active client account for the agency operator in Admin → Clients. Open /agency?admin with the administrator session. Enter that login email, brand, initials, theme and agreed commission percentage. The operator signs in at /portal and opens Agency desk at /agency.
2. The operator submits a business, email, plan and agreed monthly INR price with permission. Verify the request independently. Create the business as a client first if needed. Approve the assignment in the agency dashboard. Admins can assign an existing client directly. One client belongs to one agency at a time.
3. The agreed rate applies to the matching manual plan. Trials stay free. Reconfirm pricing when changing plans. Assigned workspaces use the agency identity on the signed-in portal. Sales conversations, credentials and customer messages stay outside the reseller view.
4. Record verified payments under /operations. Only new receipts for assigned clients with an enabled agency earn commission. Rate changes apply prospectively. Payments after commission exclude other operating costs. Mark settlement after an external transfer. Voiding a settled receipt requires manual reconciliation. No automatic charge, refund or payout is made.
5. Pausing an agency blocks its desk and suspends its branding, pricing override and new commission accrual. Client access and WhatsApp pairing are independent. Unassigning removes the client from the portfolio and retains historical entries.

## Product catalogue and WhatsApp enquiries

1. Sign in at /portal and choose Manage listings, or open /shop. Add a design code, title, category and optional JPEG, PNG or WebP photo up to 10 MB. Select up to three photos per listing in one upload, up to 200 listings. New uploads replace the previous gallery. The first photo is the cover. The browser compresses the image. Enter the listed price in whole rupees or leave it blank. Include purity, weight, size, stones, taxes, making charges and price validity in the details when applicable.
2. Check Available for designs you can supply. Add common questions using a separate keywords | answer line per topic. Preview a conversation. Try “Gold ring 20k tak dikhao”, “isi ki aur photo”, “iska weight?” and “dusra design dikhao”. Reset the chat to start a new enquiry. The assistant uses recent turns to keep the category and budget for additional designs. Draft photos require the owner login.
3. Publish only with permission. Anyone with the link can view available designs. Changes to published listings take effect on save. Unpublishing disables the catalogue link. Copies already sent cannot be recalled.
4. Connect WhatsApp and enable replies. In a direct chat try “catalogue bhejo”, “ring ki photo bhejo”, “iska price?” and “aur dikhao”. A design code selects a specific listing. Matching uses catalogue text and recent conversation context. Only the merchant’s uploaded product photo is attached. A failed photo download on the Web connector falls back to the text and catalogue link.
5. Keep pricing current. These listings are independent of the internal Sales Desk quotation rate card. No live metal pricing, inventory deduction, customer photo recognition or automatic orders are included.
