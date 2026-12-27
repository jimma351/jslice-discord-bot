import { REST, Routes } from 'discord.js';
import { token, clientId, personalGuildId } from './config.js';
// Railway's pre-deploy check is deliberately read-only. The running bot owns
// command registration, avoiding two inconsistent command lists.
if (!token) throw new Error('DISCORD_TOKEN is required. Enter a fresh token in Railway.');
const rest = new REST({version:'10'}).setToken(token);
const bot = await rest.get(Routes.user('@me'));
if (bot.id !== clientId) throw new Error('The Discord token does not belong to the configured Kings Gaming application.');
const accessible = await rest.get(Routes.userGuilds());
if (!accessible.some(g=>g.id===personalGuildId)) throw new Error('Invite Kings Gaming to Forgotten Kings Gaming before deploying.');
console.log('Kings Gaming authentication and target guild verified. No guild changes made.');
