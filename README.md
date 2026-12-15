# Innovative AI Converse

Cloudflare Pages, D1 and Workers AI. The private GitHub main branch runs npm test and npm run build before publishing. Use Node 22.21.0 with npm ci. The site uses no paid API keys.

- / serves the public assistant. Source search runs in the browser. A matching question is masked and sent to the AI endpoint with a page URL and passage index. The server retrieves an allowlisted snapshot, never an arbitrary URL. It limits generations to 12 per IP per minute and 120 per project per UTC day. If AI is unavailable the website excerpt is still displayed. Free allowances are account-wide.
- /dashboard contains fictional examples only. Changes reset on reload.
- /admin requires the pre-provisioned cloud administrator password. Change it in Settings after first login. This signs out other admin sessions. D1 stores CRM records and account logins. Cookies expire in eight hours. The inbox is separate from any personal phone or local installation.
- /portal is a client login. Provision an account from Clients & billing to preview approved FAQ replies. No live payment or WhatsApp delivery credentials are embedded in this project.
- /api/health reports binding presence only.

Production bindings are DB (ias-converse-prod) and AI. Schema in cloud/schema.sql. This repo contains no admin setup endpoint or seed credentials. Do not upload local .env, .wa-private, phone sessions, customer histories or generated credentials. Back up D1 before schema changes.

Use node refresh-library.js after replacing site/knowledge.json with reviewed public site content. Only commit public snapshots. Keep previews off for production data. Roll back by reverting a commit and pushing main. Run migrations separately.

WhatsApp Web and n8n are local services. They do not run on Pages. Browser preview and cloud portal are separate from the local CRM. Configure official business messaging and payment webhooks only with authorized provider access and acceptance testing.
