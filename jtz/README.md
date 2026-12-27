# Kings Gaming — Forgotten Kings Gaming Discord bot
Based on the existing JTZ bot. This branch targets only the confirmed Forgotten Kings Gaming guild (1584986500641202310). Old guilds and the original jtz-rebuild branch are untouched.
- Railway root directory: /jtz, pre-deploy: npm run deploy (read-only authentication and invite check); start: npm start.
- Set a fresh DISCORD_TOKEN for the existing Discord application. Do not commit it, share it in chat, or reuse unrotated Railway secrets.
- Invite the application to the target guild before deploying. Start and verify /jtz-hub, then /jtz-setup preview. Existing category permissions remain untouched by setup; use explicit owner commands to create missing channels, roles, or post panels.
- Existing /jtz commands retained except destructive rebuild, intentionally disabled for the new server. Automatic role synchronization and honeypot bans default off; manual setup/lockdown commands remain owner-only.
- Old expired hub artwork replaced with target guild icon. Player Bio link hidden until a valid JTZ_PLAYER_BIO_URL is configured.
- On startup, after confirming the expected Discord account and guild, bot username is updated to Kings Gaming. Discord application display name can also be updated in the Developer Portal.
