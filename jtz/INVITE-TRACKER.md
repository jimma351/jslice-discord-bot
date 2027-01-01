# Invite Tracker — Viperz Gaming

The Invite Tracker module is available in Server Management. It starts disabled so it does not record referrals without the owner's explicit enable action.

## Enable

1. After the target guild has been confirmed and configured, deploy the selected branch and restart.
2. Ensure Discord Developer Portal > Bot > Server Members Intent is enabled and the host variable JTZ_MEMBER_EVENTS=true is set. Restart after changing the variable.
3. Give the bot Manage Server (Manage Guild), required to fetch invite use counts. No additional Administrator permission is needed.
4. Sign into the dashboard as either authorized owner. Open Invite Tracker > Enable invite tracking and confirm. Alternatively run /invite-tracker enable in Viperz Gaming.
5. Make a regular invite and have a new member use it. Check the module status, leaderboard and private activity log. Members can run /invites to see their personal counts privately.

The authorized owners can pause/resume with the dashboard or /invite-tracker disable/enable. Delegated dashboard users can check status and view the referral leaderboard, but cannot enable/disable tracking. Direct management commands remain owner-only. No channels, roles, invites, or permissions are created or changed automatically.

## What is counted

Discord does not supply the invite code with a member join. The bot compares the latest invite usage counts against the previous snapshot. Joins are attributed only when evidence matches the observed join batch and one inviter. Ambiguous joins, changed or missing invites, vanity uses and unavailable data are recorded as unattributed, not guessed. Invite codes are held transiently in memory and never sent in logs or stored in the referral file. Existing invite history and joins while the bot is offline cannot be retroactively credited.

Each recorded member counts once; leaving and rejoining cannot farm extra referrals. Active counts reflect the latest locally observed join/leave events, not a verified live roster (offline or paused changes can be missed). No normal messages, attachments or private conversations are collected. Attributed joins are noted in the existing guarded private activity log. The leaderboard shows totals and active referrals.

## Storage

Counts and enable status are saved atomically in the host working directory's ignored .viperz-invites.json file, capped to 5,000 unique members to fit the free host. Preserve this file when moving hosts; routine restarts retain it if the host preserves deployment storage. If a provider wipes the local file, the tracker fails back to disabled with no historical recovery. A corrupted file is not overwritten. Declines or incomplete invite data do not grant false credits.
