import 'dotenv/config';
// This branch is intentionally scoped to the owner's newly confirmed guild.
// Old Railway ALLOWED_GUILD_IDS values cannot accidentally enable another server.
export const personalGuildId = '1584986500641202310';
export const guildIds = [personalGuildId];
export const ownerId = '184870635854364672';
export const isOwner = id => id === ownerId;
export const isApproved = id => id === personalGuildId;
export const token = process.env.DISCORD_TOKEN;
export const clientId = '1483131810044182659';
export const botName = 'Kings Gaming';
export const autoRoleSync = process.env.JTZ_AUTO_ROLE_SYNC === 'true';
export const autoBan = process.env.JTZ_HONEYPOT_AUTOBAN === 'true';
export const bioUrl = process.env.JTZ_PLAYER_BIO_URL?.startsWith('https://') ? process.env.JTZ_PLAYER_BIO_URL : null;
