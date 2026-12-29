# Kings Gaming dashboard delegation

The original owner retains dashboard and direct management-command access. Create a separate role for trusted dashboard operators:

1. Restart the bot after deploying this branch.
2. As the original owner, run `/kings-dashboard-access setup` in Forgotten Kings Gaming. This creates and binds exactly one `Dashboard Access` role without Discord guild permissions or automatically assigning anyone.
3. In Discord Server Settings > Roles, place it above staff who should not be able to assign it, while keeping it below the bot. Give it only to the trusted members you choose. Discord's own role hierarchy and Manage Roles permission govern who can assign it.
4. Each member runs `/kings-dashboard` and uses their own private one-time code at the existing HTTPS dashboard. Multiple members can have active sessions independently.
5. To revoke access, remove that member's role. The next authenticated request rechecks actual membership and the bound role ID. `/kings-dashboard-access disable` revokes all delegated access while preserving the Discord role and members. The original owner's account remains authorized.

`/kings-dashboard-access status` shows the binding. If hosting clears the local binding file, review the existing role and use `/kings-dashboard-access bind role:Dashboard Access` rather than creating another role. The binding is stored atomically in the deployment's ignored `.kings-dashboard-access.json` file and fails closed if missing, renamed, modified to grant guild permissions, or deleted. Only the original owner can bind or disable access. The role is not self-assignable. An Owner or Admin role by itself does not grant dashboard access.

Existing dashboard modules are delegated, including their explicit confirmation safeguards. Direct Discord management slash commands remain owner-only. Delegated dashboard actions use the actual signed-in user's identity, are explicitly allowed server-side, and write attempts are logged to the existing private activity log where available. This does not grant private log/ticket reading permissions, Discord Administrator, owner identity, or access to future unapproved management actions. The dashboard channel picker hides channels the delegate cannot view. One-time codes are identity-bound, expire in two minutes, and cannot be replayed. Sessions are private, short-lived, independently revoked, revalidated on every authenticated request, and retain existing CSRF/origin checks.
