# Innovative AI Converse

Cloudflare Pages serves the web app and API. D1 stores workspace data. Workers AI powers reply generation. Pushing to `main` triggers the production Pages build.

## Start here

Use Node 22.21.0 from the repository root. Run these commands in order.

```sh
npm ci
npm test
npm run build
node preview-sales.mjs
```

Open [Sales Desk preview](http://127.0.0.1:3077/sales). The preview uses sample buyers, a temporary SQLite database and a limited set of API routes. Restart it to reset the samples. Stop it with Ctrl+C. No production login or WhatsApp pairing is needed.

## Developer workflow

1. Create a feature branch from the latest `main`. Run the tests and build before opening a pull request. Include any database changes and test instructions.
2. Review [the pilot guide](COMMERCIAL-PILOT.md) for client onboarding, support, sales and billing. The frontend lives in `site/`, the Pages API in `functions/api/` and business logic in `cloud/`.
3. Check any migrations separately before release. The Pages build publishes `dist/`. It does not migrate D1 or restart the WhatsApp connector.
4. The persistent WhatsApp connector runs separately on AWS. Its source and systemd unit are in `runner/`, with a separate npm lockfile. Do not start a second connector with production credentials.

Keep credentials, session files, logs, customer exports and database backups out of commits. Use individual GitHub accounts for collaboration. Production access is independent of repository access.

## Application routes

- / serves the public assistant. Source search runs in the browser. A matching question is masked and sent to the AI endpoint with a page URL and passage index. The server retrieves an allowlisted snapshot, never an arbitrary URL. It limits generations to 12 per IP per minute and 120 per project per UTC day. If AI is unavailable the website excerpt is still displayed. Free allowances are account-wide.
- /dashboard contains fictional examples only. Changes reset on reload.
- /admin requires the pre-provisioned cloud administrator password. Change it in Settings after first login. This signs out other admin sessions. D1 stores CRM records and account logins. Cookies expire in eight hours. The inbox is separate from any personal phone or local installation.
- /portal is a client login. Provision an account from Clients & billing to preview approved FAQ replies. No live payment or WhatsApp delivery credentials are embedded in this project.
- /api/health reports binding presence only.

Production bindings are DB (ias-converse-prod) and AI. Schema in cloud/schema.sql. This repo contains no admin setup endpoint or seed credentials. Do not upload local .env, .wa-private, phone sessions, customer histories or generated credentials. Back up D1 before schema changes.

Use node refresh-library.js after replacing site/knowledge.json with reviewed public site content. Only commit public snapshots. Keep previews off for production data. Roll back by reverting a commit and pushing main. Run migrations separately.

WhatsApp Web and optional n8n workflows run outside Pages. Browser preview and cloud portal are separate from the local CRM. Configure official business messaging and payment webhooks only with authorized provider access and acceptance testing.

## Optional provider integration

Set secrets on the production Pages project only, then redeploy. No provider credentials ship with this repository.

- /api/hooks/meta verifies the challenge and signed Meta messages. Configure META_APP_SECRET, META_VERIFY_TOKEN, META_ACCESS_TOKEN, META_GRAPH_VERSION and a random stable META_THREAD_KEY. Map each authorized official phone number ID in Clients & billing. The handler processes new direct text using approved client FAQs, separate from the public website AI. Provide a staffed escalation route, opt-in handling, privacy notice and provider acceptance testing before enabling. No proactive campaigns.
- /api/hooks/razorpay handles signed subscription events. Set RZ_KEY_ID, RZ_KEY_SECRET, RZ_WEBHOOK_SECRET and RZ_PLAN_STARTER, RZ_PLAN_GROWTH, RZ_PLAN_BUSINESS for the appropriate monthly INR plan IDs. Start with test mode. The monthly amounts are 2999, 5999 and 11999 INR, for 12 cycles. Live checkout requires an explicit ALLOW_LIVE_BILLING=yes. Manual setup fees are separate. Verify billing in the provider dashboard before relying on access changes.
- Cloud endpoints are disabled without secrets. No real sends or billing transactions were executed at deployment. The implementation is a pilot, not a durable queue. Inspect failed, pending or unknown events before any manual retry. Reconcile incomplete subscription creation with the provider before retrying. Monitor usage and retention. Deploy customer-facing services only after a privacy, permissions, recovery and live-delivery review.

## Client assistant setup

Apply cloud/schema.sql to D1 and bind DB and AI. Configure Meta Embedded Signup for WhatsApp Business app coexistence with the production domain and subscribe the messages webhook at /api/hooks/meta. Set META_APP_ID, META_CONFIG_ID and META_GRAPH_VERSION (supported vNN.0). Store META_APP_SECRET, META_VERIFY_TOKEN, META_THREAD_KEY and META_TOKEN_KEY as Pages secrets. Use separate random 32-byte keys for thread hashing and token encryption. Keep the encryption key stable or relink accounts. Redeploy after changes. META_ACCESS_TOKEN is only for admin-assigned numbers.

Create a client with approved FAQ facts, enable their plan and sign into /portal. Link an eligible business number, write a shareable style prompt, test and switch on. Existing accounts also need to opt in. Only new incoming direct text messages receive replies. The shared AI budget is 120 generations per day, with FAQ fallback. Disconnect removes the local grant and stops replies. Revoke permissions in Meta separately.

## QR client workspaces

Use /admin#clients to create an enabled client with an access end date and a blank Meta ID. Share /portal and the client's credentials privately. Each client requests a private QR in their own browser, scans with Linked devices, tests their style and opts in. Only new direct texts are processed. This unofficial connection can result in restrictions. Obtain informed permission to host each linked session. The host can access messages. Disconnect from the phone to revoke the device, especially if the host is offline. Disabling access or plan expiry removes QR sessions on the next host poll. Use Pause to keep the device linked.

The separate Node 22 host requires a persistent private directory outside the repo and one instance only. In runner run npm ci, set QR_HOME to that directory and npm start. Provision a random 32-byte hex host.key there and store only the SHA256 of its hex text in qr_host row 1 as digest. Protect all device files like passwords. The host uses outbound HTTPS to production only. Port 13013 is a loopback singleton lock. Cloudflare deploys the portal and API. The Node process must be restarted separately after runner updates. No host means no linking or sending. Check the admin host status before demos. No automated failover.
