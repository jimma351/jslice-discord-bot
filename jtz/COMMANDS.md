# Slash commands (prefix-free)

These are the 14 currently registered commands. All existing options, authorization checks and server restrictions are preserved. Deployment to a new guild requires separate target configuration.

| Previous | New | Purpose |
|---|---|---|
| `/jtz-hub` | `/hub` | Player hub |
| `/kings-dashboard` | `/dashboard` | Private dashboard login |
| `/kings-invites` | `/invites` | Personal referral count |
| `/jtz-invites` | `/invite-tracker` | Manage referral tracking |
| `/kings-dashboard-access` | `/dashboard-access` | Manage delegated dashboard access |
| `/jtz-roles` | `/roles` | Game roles and verification panel |
| `/jtz-verify` | `/verify` | Verification |
| `/jtz-logs` | `/logs` | Private activity logs |
| `/jtz-tickets` | `/tickets` | Support tickets |
| `/jtz-welcome` | `/welcome` | Welcome setup |
| `/jtz-customs` | `/customs` | Jimbo Customs catalog |
| `/jtzv2-panel` | `/hub-panel` | Post player hub launch panel |
| `/jtz-security` | `/security` | Security status |
| `/jtz-honeypot` | `/honeypot` | Honeypot testing and configuration |

The retired whole-server setup/rebuild/restyle/lockdown commands remain retired. Existing role IDs, component IDs, state-file names and environment keys are not renamed during this migration step. Command registration replaces only the approved guild's commands on the next successful deployment.
