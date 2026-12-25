# Sales Desk development preview

This is a development build for review. Production and the connected WhatsApp session are unchanged.

## Run on Windows

Use Node 22.21 or later in the extracted folder. Run node preview-sales.mjs and visit http://127.0.0.1:3077/sales on the same computer. Leave that terminal open. Ctrl+C stops the demo and clears the in-memory sample database. The preview opens only on loopback and uses fictional contacts. Do not put real customer information in it. If dist is missing, run npm ci and npm run build first.

The local server handles sales actions with the same application routes against SQLite. Real WhatsApp, media inference, payment credentials, billing and outbound jobs are disconnected. The sales portal is the intended demo entry point. The assistant settings page is read-only for linking and activation in this sandbox.

## Acceptance walkthrough

1. Open the Restaurant website enquiry. Use latest message, correct the budget to 40k, then save. Select a different buyer and come back to verify the correction. Delete notes clears only the memory field.
2. Click Take over chat. Verify the pause badge, then resume. Staff respond in WhatsApp. Opted-out contacts cannot be resumed through this control.
3. Review high-intent badges. Change the stage after reviewing an alert. New activity prompts a refresh instead of replacing unsaved edits.
4. Open FAQ review. Approve one example answer for EMI and undo it. Questions group by normalised text. Answers do not publish without approval.
5. Schedule a consented internal follow-up and check its due date. A new inbound text, takeover, opt-out or closed stage clears it. There are no automatic outbound messages.
6. Create a draft from the WEB rate, approve it and print to PDF. Void an unlinked quote before creating a revision. A quote is one SKU and quantity with a scope note. It does not reserve inventory or provide a public acceptance URL.
7. Reserve a half-hour slot, export an ICS file, reschedule and cancel. Test the same time with two buyers. This is a single internal calendar. No Google account is connected.
8. Review the test payment controls. Sandbox checkout needs separate test credentials for each merchant. Duplicate and partial payments are covered by mocked provider tests. Real charging and payment reminders are not enabled.
9. Try catalogue search for restaurant. Upload controls for voice and JPEG require a configured Workers AI environment. Incoming QR media is off by default and supports files up to 1 MiB. Enable only after obtaining permission. Transcripts and matches are for staff review. No automatic media replies. Photo matching uses descriptive keywords rather than image embeddings.
10. Review the owner report. Last-day message counts, current actions and all-time sandbox totals are labelled separately. Download a text report. No automated distribution or ad attribution.

## Before deployment

- Work on a staging copy of D1 first. Use cloud/schema.sql for an empty database or the additive cloud/sales.sql for an existing schema. Back up before migrations. The new routes depend on these tables.
- Test the updated Pages API and the matching runner together. The pre-send check needs the new runner. Do not point a test runner at production or duplicate a linked session.
- Verify each account can access only its own threads, documents and catalogue. Buyer IDs are pseudonymous and scoped to a link. Re-linking can generate new IDs. No automatic import of historical chats.
- Use a test tenant and two test devices. Test human takeover before sending. Already submitted provider messages cannot be recalled. Check pause, expiry, disconnection, usage caps and reconnection. Internal reminders need manual confirmation. Do not promise follow-ups if inbound listening is unavailable.
- Configure AI and validate speech transcription on consented audio. Before setting SALES_VISION_ENABLED to yes, review the selected model’s licence and verify the binding. Do not store provider keys in the client code.
- Optional SALES_TEST_MERCHANTS is a secret JSON object mapping account IDs to test key and secret fields. Only rzp_test_ keys are accepted. Sync fetches the merchant’s payment link and checks reference, amount and currency. Existing signed Razorpay hook uses RZ_WEBHOOK_SECRET. Keep separate merchant webhook routing out of production until verified. A Creating state requires provider reconciliation before any retry.
- Define retention, deletion, staff permissions, per-client cost budgets and monitored persistent hosting before real customer rollout. The pilot shares the existing AI cap. Buyer memory deletion leaves historical messages and transaction records in place.
- Roll back by disabling the pilot and reverting Pages and the runner together. Preserve D1 records for reconciliation. Confirm outstanding payment attempts manually.

## Test commands

Run npm test for the cloud and sales checks. Run npm run build after edits. The production build excludes preview-sales.mjs. Browser verification uses synthetic buyers only.

## WhatsApp safeguards for this build

Official WhatsApp Business setup is the default. Configure Meta in a staging environment with an eligible business number, enforce opt-in and staff the human handoff queue before rollout. Check https://business.whatsapp.com/policy for the current terms. No software can guarantee that WhatsApp will never restrict a number.

Keep QR_TEST_MODE unset for normal use. Unofficial QR pairing, phone code generation and runner processing are blocked by default. An existing device must be logged out from WhatsApp on the phone. Deploying a block is not a remote logout. Stop any existing unofficial runner before migrating. Do not disconnect customers without approval.

Incoming Meta requests such as STOP and HUMAN are processed before the reply quota check. Opt-outs block resume. Human requests pause the conversation until staff choose to resume. Reminder drafts never trigger outbound WhatsApp delivery. Outside the 24-hour service window, any future initiated messages require the appropriate approved template and permissions. Review consent, customer support coverage, message quality and account status before expanding.


## Account Safety Center

Open http://127.0.0.1:3077/sales#safety while the development preview runs. The demo shows sample data, one pending human request and one opted-out buyer. Use Paused chats and Opted out to inspect the inbox. Opted-out buyers cannot be resumed. The workspace pause control appears only when automatic replies have been requested. It does not unlink devices or recall messages already sent.

Connection labels reflect saved settings, not Meta account quality or a guaranteed delivery status. Counts cover the current workspace. The help queue shows up to 20 oldest requests. Inbox filters cover the latest 300 contacts. Refresh for current values.
