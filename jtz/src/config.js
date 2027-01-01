import 'dotenv/config';
// Only the selected Viperz guild is enabled. Previous guilds remain outside scope.
export const personalGuildId = '379108176944955392';
export const guildIds = Object.freeze([personalGuildId]);
export const ownerIds = Object.freeze(['184870635854364672','323106013081501700']);
export const isOwner = id => ownerIds.includes(id);
export const isApproved = id => id === personalGuildId;
export const token = process.env.DISCORD_TOKEN;
export const clientId = '1483131810044182659';
export const botName = 'Viperz Gaming';
// New guild opts in explicitly; never inherit prior guild's sensitive switches.
export const autoBan = false;
export const bioUrl = process.env.VPZ_PLAYER_BIO_URL?.startsWith('https://') ? process.env.VPZ_PLAYER_BIO_URL : null;
