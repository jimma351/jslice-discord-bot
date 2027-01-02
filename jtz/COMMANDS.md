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
| New | `/channels preview` and `/channels setup` | Preview/create only missing Patchy, game and staff categories/channels |

The retired whole-server setup/rebuild/restyle/lockdown commands remain retired. Existing role IDs, component IDs, state-file names and environment keys are not renamed during this migration step. Command registration replaces only the approved guild's commands on the next successful deployment.

## Additive channel setup
Only the two designated owners with Discord Administrator can use `/channels preview` or `/channels setup`. Optional `scope` selects all groups (default), updates, games, or staff. Optional `category` chooses the existing Patchy updates category only.

| Category | Text channels | Voice channels |
|---|---|---|
| GAME & STORE UPDATES | phasmophobia, dayz, gray-zone-warfare, icarus, aion-2, bodycam, steam, gog, epic-games, xbox-pc-game-pass, rocket-league | — |
| COD | news, chat, call-of-duty-bo7-warzone, media, looking-to-play | VC, dmz |
| BF | news, chat, battlefield-6, media, looking-to-play | Game 2 |
| Fivem | news, chat, media, looking-to-play | Game 3 |
| UFC6 | news, chat, media | Game 4 |
| 🚧 Staff | mod-chat, head-mod-chat, admin-chat, reports, logs | Mod Chat, Admin Chat |

Setup creates only missing categories and channels (40 channels in total if none exist). Update names are checked guild-wide; game/staff names are checked within each matched category. Exact same-name channels are left untouched; incompatible types and duplicate category matches are skipped and reported. Existing channels are never deleted, renamed, moved, or re-permissioned. New game/staff categories and new staff children start private to owners, the bot, and native Discord administrators; owners can manually grant the intended roles after reviewing access. New game channels under an existing category inherit its current permissions. No roles are created or assigned. No feeds or log routing are configured: Patchy handles news, and bot-managed security/log channels stay separate (`/logs setup`, `/honeypot setup`). Bot needs Manage Channels and permission to create private overrides.
