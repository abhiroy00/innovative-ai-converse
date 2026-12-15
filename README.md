# Innovative AI Converse

Public Cloudflare Pages app at https://innovative-ai-converse.pages.dev with a sample workspace at /dashboard. The chat searches a snapshot of public website text in a browser worker. It presents matching excerpts and curated answers. It does not call an external model or store customer messages. Dashboard sample edits reset on reload.

## Deployment

The private GitHub main branch is connected directly to Cloudflare Pages. Each production push runs npm test and then npm run build. The build copies an explicit list into dist. Failed builds do not replace the last successful release. To roll back code, revert the relevant commit on main and push. Cloudflare also supports rollback from Pages deployments.

Use Node 22 or newer. Run npm ci, npm test and npm run build in this directory. Review changes and git status before committing. Do not add credentials, phone sessions, customer records, test screenshots or admin files. The private service project remains separate. Never publish the parent folder.

To update the public site index, re-run the approved crawler in the local application, review its public-only content, copy the new snapshot to site/knowledge.json and regenerate site/library.json using node refresh-library.js. Run tests and push. No client data belongs in the index.
