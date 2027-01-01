import { Client, GatewayIntentBits, Partials } from 'discord.js';
import { token, clientId, botName, isApproved, isOwner } from './config.js';
import { attachRoles, roleCommand } from './king-roles.js';
import {attachLogs, logsCommand, contentLoggingEnabled} from './logs.js';
import {attachDashboard, dashboardCommand} from './dashboard.js';
import {attachDashboardAccess,accessCommand} from './dashboard-access.js';
import {attachInvites,inviteCommand,memberInviteCommand} from './invites.js';
import { attachSecurity, securityCommand } from './security.js';
import { attachWelcome, welcomeCommand } from './welcome.js';
import { attachHoneypot, honeypotCommand } from './honeypot.js';
import { attachTickets, ticketCommand } from './tickets.js';
import { attachTerminal, terminalCommand, terminalAdminCommand } from './terminal.js';
import { attachCustoms, customsCommand } from './customs.js';
import { attachChannels, channelsCommand } from './channels.js';
if (!token) throw new Error('DISCORD_TOKEN is required');
const client = new Client({intents:[GatewayIntentBits.Guilds,GatewayIntentBits.GuildMessages,GatewayIntentBits.GuildModeration,GatewayIntentBits.GuildVoiceStates,...(contentLoggingEnabled?[GatewayIntentBits.MessageContent]:[]),...(process.env.JTZ_MEMBER_EVENTS==='true'?[GatewayIntentBits.GuildMembers]:[])],partials:[Partials.Message]});
attachSecurity(client);
attachWelcome(client);
attachHoneypot(client);
attachTickets(client);
attachTerminal(client);
attachCustoms(client);
attachRoles(client);
attachLogs(client);
attachDashboardAccess(client);
attachInvites(client);
attachDashboard(client);
attachChannels(client);
const commands=[securityCommand,welcomeCommand,honeypotCommand,ticketCommand,terminalCommand,terminalAdminCommand,customsCommand,roleCommand,logsCommand,dashboardCommand,accessCommand,inviteCommand,memberInviteCommand,channelsCommand];
const retiredLayoutCommands=new Set(['jtz-setup','jtz-rebuild','jtz-restyle','jtz-lockdown','jtz-roles','jtz-verify','verify']);
async function registerGuild(guild) {
 if (!isApproved(guild.id) || client.user?.id !== clientId) return;
 const registered=await guild.commands.set(commands);
 const verified=await guild.commands.fetch();
 for(const command of registered.values()) if(!verified.some(c=>c.name===command.name)) throw new Error('Missing registered command: '+command.name);
 if(verified.some(c=>retiredLayoutCommands.has(c.name))) throw new Error('A retired layout command is still registered.');
 console.log('Verified Viperz Gaming commands in',guild.name,guild.id,':',verified.map(c=>'/'+c.name).join(', '));
}
client.once('clientReady', async () => {
 if(client.user.id!==clientId){console.error('Unexpected authenticated bot; refusing to handle interactions.');client.destroy();process.exitCode=1;return;}
 const target=client.guilds.cache.find(g=>isApproved(g.id));
 if(!target){console.warn('Viperz Gaming awaiting invitation to the target server.');return;}
 console.log('Viperz Gaming ready in',target.name,target.id);
 try{if(client.user.username!==botName)await client.user.setUsername(botName);}catch(error){console.warn('Bot account rename needs Developer Portal:',error.message);}
 try{await registerGuild(target);}catch(error){console.error('Command registration failed:',error.code,error.message);}
});
client.on('guildCreate', async guild => {
 // Never leave or alter other guilds. Only register commands in the confirmed target.
 if (isApproved(guild.id)) try {await registerGuild(guild);} catch(error){console.error('Command registration failed:',error.code,error.message);}
});
client.on('interactionCreate', async interaction => {
 if (!interaction.isChatInputCommand() || !retiredLayoutCommands.has(interaction.commandName)) return;
 if (!interaction.inGuild() || !isApproved(interaction.guildId)) return;
 return interaction.reply({content:'This old command has been retired. Viperz channels and roles are managed manually.',flags:64});
});
client.on('error',error=>console.error('JTZ Discord client error:',error));
client.login(token);
