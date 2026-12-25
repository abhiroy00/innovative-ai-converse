# Sales Desk rollout and Phase 4

## Complete the sales pilot first

1. Client opens Sales Desk → Lead sources. Download the sample CSV, map IndiaMART enquiry IDs and products, then import up to 50 rows. Review the enquiry in IndiaMART and mark it reviewed. Reopen mistakes. Duplicate IDs are skipped per workspace. No imported lead is subscribed to WhatsApp.
2. For eligible incoming Meta text chats the first recorded ad ID groups buyers and their lifetime quotes. Collections are sandbox figures. Older quotes can be included. This view cannot establish return on ad spend.
3. Owner report shows payment balances expiring in 24 hours or already expired. Paused, opted-out and closed contacts are excluded. Review internally and check payment status before any action.
4. Admin applies cloud/sales.sql to the pilot D1 database with the existing base schema. Configure cloud/daily.js as a separate scheduled Worker with the same DB binding and cron 40 18 * * * (00:10 IST). It refreshes seven completed days, retains 31 days and shows seven recent active days. Verify two consecutive runs on staging. No emails or WhatsApp messages are sent.
5. Before rollout verify Meta referrals, provider payment events, media models and scheduled history on staging. Customer quote acceptance, calendar sync and live payment collection remain open. Keep QR automation disabled in production.

## Phase 4 · Account sharing and team access

Current development limits are 1 Starter, 2 Growth and 3 Business concurrent portal sessions. Sessions expire after eight hours. One workspace links one WhatsApp number. A browser session does not uniquely identify a physical phone. Sharing access sequentially remains possible.

| Order | Client experience | Admin control and release check |
| --- | --- | --- |
| 4.1 | See active sessions and last activity. Sign out a lost device. | Revoke one session or all. Test that revoked access fails immediately and parallel logins respect the limit. |
| 4.2 | Verify a new login by OTP sent to the verified owner channel. | Configure provider and recovery. Test expiry, attempt limits, resend delay and single use. |
| 4.3 | Receive an unfamiliar login alert with a link to review sessions. | Record events without tokens. Deduplicate alerts and test recovery. |
| 4.4 | Invite teammates with individual logins. | Allocate seats separately from sessions. Reject reused invitations and revoke access on removal. |
| 4.5 | Owner manages billing, manager reviews quotes, agent handles assigned chats. | Check every API permission and test access across workspaces. |
| 4.6 | Buy a second number and choose its inbox. | Verify payment and number ownership before activation. Isolate histories, consent, quotas and credentials. Test cancellation. |

## When a customer tries 15 phones

At the concurrent limit, block the new sign-in and keep existing sessions intact. The client signs out other sessions or asks the admin to reset access. For a real team, offer named seats after Phase 4. A second business number requires a separate entitlement. Do not charge for a replacement handset. Pricing and included seats remain undecided.

