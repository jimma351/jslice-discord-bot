# Slash commands (prefix-free)

These are the 14 currently registered commands. Existing authorization checks and server restrictions are preserved; preset role creation and verification are retired. Deployment to a new guild requires separate target configuration.

| Previous | New | Purpose |
|---|---|---|
| `/jtz-hub` | `/hub` | Player hub |
| `/kings-dashboard` | `/dashboard` | Private dashboard login |
| `/kings-invites` | `/invites` | Personal referral count |
| `/jtz-invites` | `/invite-tracker` | Manage referral tracking |
| `/kings-dashboard-access` | `/dashboard-access` | Manage delegated dashboard access |
| `/jtz-roles` | `/roles` | Read-only inventory of existing roles |
| `/jtz-logs` | `/logs` | Private activity logs |
| `/jtz-tickets` | `/tickets` | Support tickets |
| `/jtz-welcome` | `/welcome` | Welcome setup |
| `/jtz-customs` | `/customs` | Jimbo Customs catalog |
| `/jtzv2-panel` | `/hub-panel` | Post player hub launch panel |
| `/jtz-security` | `/security` | Security status |
| `/jtz-honeypot` | `/honeypot` | Honeypot testing and configuration |
| New | `/channels preview` and `/channels setup` | Preview/create only missing Patchy game/store text channels |

The retired whole-server setup/rebuild/restyle/lockdown commands remain retired. Existing role IDs, component IDs, state-file names and environment keys are not renamed during this migration step. Command registration replaces only the approved guild's commands on the next successful deployment.

## Patchy update channels
Both designated owners can run `/channels preview` or `/channels setup`, optionally choosing an existing category. With no category selected, setup creates `GAME & STORE UPDATES` only if needed. The 11 names are phasmophobia, dayz, gray-zone-warfare, icarus, aion-2, bodycam, steam, gog, epic-games, xbox-pc-game-pass and rocket-league. Existing same-name channels anywhere in the guild are skipped; no existing channels, roles, or permissions are edited. No feeds are configured or posted. Private security/log channels stay separate (`/logs setup`, `/honeypot setup`). The bot needs Manage Channels.
