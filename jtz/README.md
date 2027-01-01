# Kings Gaming — Forgotten Kings Gaming Discord bot
Based on the existing JTZ bot. This branch targets only the confirmed Forgotten Kings Gaming guild (1584986500641202310). Old guilds and the original jtz-rebuild branch are untouched.
- Railway root directory: /jtz, pre-deploy: npm run deploy (read-only authentication and invite check); start: npm start.
- Set a fresh DISCORD_TOKEN for the existing Discord application. Do not commit it, share it in chat, or reuse unrotated Railway secrets.
- Invite the application to the confirmed target guild before deploying. Start and verify /hub, then use /roles preview and other explicit owner commands for individual modules. Whole-server setup and bulk layout changes remain retired.
- All active slash commands now use descriptive names without branding prefixes. Automatic layout changes and destructive rebuild remain disabled; individual management commands retain their existing authorization checks.
- Old expired hub artwork replaced with target guild icon. Player Bio link hidden until a valid JTZ_PLAYER_BIO_URL is configured.
- On startup, after confirming the expected Discord account and guild, bot username is updated to Kings Gaming. Discord application display name can also be updated in the Developer Portal.

## Prepare Viperz migration
This branch changes command names only. It is not ready for Viperz deployment until its correct guild ID, bot branding and state isolation have been confirmed. Do not deploy this branch to the old server by mistake. Existing component IDs, configuration keys, stored filenames, permission checks, and subcommands are preserved.
