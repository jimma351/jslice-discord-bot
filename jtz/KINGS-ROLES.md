# Kings Gaming role update
The owner requested COD, DayZ, UFC, FiveM, GZW, Battlefield, VIP, Bot, Staff, Owner, Admin, Head Admin, Moderator and Server Booster. Verified remains a low-permission helper; existing Member/legacy roles are unchanged.

- /jtz-roles preview: owner-only, read-only list of existing/missing roles.
- /jtz-roles apply: create missing roles without permissions; reuse an existing Administrator or emoji VIP; don't fabricate the managed booster role. No member assignments, deletions, renames, hierarchy or channel changes.
- /jtz-roles panel: post a challenge/game selection panel in the current channel. Requires the six roles and Verified. Players can select multiple games. Existing unrelated roles are preserved. Existing game roles with guild-wide permissions cannot be self-assigned.
- /jtz-hub: updated six-game menu. The old global layout setup commands were removed. Ticket department permissions and legacy channels are not migrated yet.
- Restart Bot-Hosting with its existing startup command. Preview first, review roles and permissions before apply, then test on a normal member account. Do not delete or rename any role with assigned members without reviewing the impact.

- /jtz-verify setup creates only #verify-here (read-only public channel) and posts the challenge. If the channel already exists, use /jtz-verify panel in it; that does not change existing permissions. Verification requires a randomized private answer within 60 seconds, then opens the game role selector. This is a lightweight interactive check, not a guaranteed anti-bot CAPTCHA. Existing Unverified/Member roles and all general channel permissions are untouched; owners can manually configure access using Verified.
