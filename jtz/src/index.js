import { Client, GatewayIntentBits, PermissionFlagsBits, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder } from 'discord.js';
import { token, clientId, botName, isApproved, isOwner } from './config.js';
import { attachRoles, roleCommand, switchGameRoles, findRoleMatches, isSafeSelfRole } from './king-roles.js';
import { styledCategory } from './restyle.js';
import { attachSecurity, securityCommand } from './security.js';
import { attachWelcome, welcomeCommand } from './welcome.js';
import { attachHoneypot, honeypotCommand } from './honeypot.js';
import { attachTickets, ticketCommand } from './tickets.js';
import { attachTerminal, terminalCommand, terminalAdminCommand } from './terminal.js';
import { attachCustoms, customsCommand } from './customs.js';
if (!token) throw new Error('DISCORD_TOKEN is required');
const client = new Client({intents:[GatewayIntentBits.Guilds,GatewayIntentBits.GuildMessages,GatewayIntentBits.GuildModeration,...(process.env.JTZ_MEMBER_EVENTS==='true'?[GatewayIntentBits.GuildMembers]:[])]});
attachSecurity(client);
attachWelcome(client);
attachHoneypot(client);
attachTickets(client);
attachTerminal(client);
attachCustoms(client);
attachRoles(client);
const commands=[securityCommand,welcomeCommand,honeypotCommand,ticketCommand,terminalCommand,terminalAdminCommand,customsCommand,roleCommand];
const retiredLayoutCommands=new Set(['jtz-setup','jtz-rebuild','jtz-restyle','jtz-lockdown']);
async function registerGuild(guild) {
 if (!isApproved(guild.id) || client.user?.id !== clientId) return;
 const registered=await guild.commands.set(commands);
 const verified=await guild.commands.fetch();
 for(const command of registered.values()) if(!verified.some(c=>c.name===command.name)) throw new Error('Missing registered command: '+command.name);
 if(verified.some(c=>retiredLayoutCommands.has(c.name))) throw new Error('A retired layout command is still registered.');
 console.log('Verified Kings Gaming commands in',guild.name,guild.id,':',verified.map(c=>'/'+c.name).join(', '));
}
client.once('clientReady', async () => {
 if(client.user.id!==clientId){console.error('Unexpected authenticated bot; refusing to handle interactions.');client.destroy();process.exitCode=1;return;}
 const target=client.guilds.cache.find(g=>isApproved(g.id));
 if(!target){console.warn('Kings Gaming awaiting invitation to the target server.');return;}
 console.log('Kings Gaming ready in',target.name,target.id);
 try{if(client.user.username!==botName)await client.user.setUsername(botName);}catch(error){console.warn('Bot account rename needs Developer Portal:',error.message);}
 try{await registerGuild(target);}catch(error){console.error('Command registration failed:',error.code,error.message);}
});
client.on('guildCreate', async guild => {
 // Never leave or alter other guilds. Only register commands in the confirmed target.
 if (isApproved(guild.id)) try {await registerGuild(guild);} catch(error){console.error('Command registration failed:',error.code,error.message);}
});
client.on('interactionCreate', async interaction => {
 if (interaction.isButton() || interaction.isStringSelectMenu()) {
  if (!interaction.inGuild() || !isApproved(interaction.guildId)) return;
  const guild=interaction.guild;
  try {
   if (interaction.customId==='jtz_games') {
    await interaction.deferReply({flags:64});
    await switchGameRoles(guild,interaction.user.id,interaction.values);
    return interaction.editReply('Game roles updated: '+(interaction.values.join(', ')||'none'));
   }
   if (interaction.customId==='jtz_verify') {
    await interaction.deferReply({flags:64});
    const member=await guild.members.fetch(interaction.user.id);
    await guild.roles.fetch();
    await guild.channels.fetch();
    const matches=findRoleMatches(guild,'Verified');
    const verified=matches.size===1?matches.first():null;
    const unverified=guild.roles.cache.find(r=>r.name==='Unverified');
    if(!verified||!isSafeSelfRole(verified,guild))return interaction.editReply('Staff must configure a safe Verified role before you can verify.');
    await member.roles.add(verified);
    if (unverified) await member.roles.remove(unverified);
    return interaction.editReply({content:'Verified! Welcome to Forgotten Kings Gaming.'});
   }
   if (interaction.customId==='jtz_announcements') {
    const member=await guild.members.fetch(interaction.user.id);
    const role=guild.roles.cache.find(r=>r.name==='Announcements');
    if (!role) return interaction.reply({content:'Announcements role not found.',ephemeral:true});
    const had=member.roles.cache.has(role.id);
    if(had) await member.roles.remove(role); else await member.roles.add(role);
    return interaction.reply({content:'Announcement pings '+(had?'disabled':'enabled'),ephemeral:true});
   }
   if (interaction.customId==='jtz_ticket') {
    await interaction.deferReply({ephemeral:true});
    const existing=guild.channels.cache.find(ch=>ch.topic==='JTZ ticket owner: '+interaction.user.id);
    if(existing) return interaction.editReply('Your ticket is already open: '+existing.toString());
    const parent=guild.channels.cache.find(ch=>(ch.name==='🛡️ STAFF & SECURITY'||ch.name===styledCategory('🛡️ STAFF & SECURITY')) && ch.type===ChannelType.GuildCategory);
    const ticketAccess=['Staff','Discord Staff','Lead Dev','Executive'].map(name=>guild.roles.cache.find(r=>r.name===name)).filter(Boolean);
    const overwrites=[{id:guild.roles.everyone.id,deny:[PermissionFlagsBits.ViewChannel]},{id:interaction.user.id,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory]}];
    for(const role of ticketAccess) overwrites.push({id:role.id,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory]});
    const ch=await guild.channels.create({name:'ticket-'+interaction.user.id,type:ChannelType.GuildText,parent:parent?.id,topic:'JTZ ticket owner: '+interaction.user.id,permissionOverwrites:overwrites});
    await ch.send({content:'Support ticket for <@'+interaction.user.id+'>. Staff will assist you here.',components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('jtz_close_ticket').setLabel('Close ticket').setStyle(ButtonStyle.Danger))]});
    return interaction.editReply('Ticket opened: '+ch.toString());
   }
   if (interaction.customId==='jtz_close_ticket') {
    const topic=interaction.channel?.topic||'';
    const owner=topic.startsWith('JTZ ticket owner: ')?topic.slice('JTZ ticket owner: '.length):null;
    if(!owner || (interaction.user.id!==owner && !interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels))) return interaction.reply({content:'Only the ticket owner or staff with Manage Channels can close this.',ephemeral:true});
    await interaction.reply({content:'Closing ticket.',ephemeral:true});
    return interaction.channel.delete('JTZ ticket closed');
   }
  } catch(e) {console.error('JTZ interaction error',e);if(interaction.deferred) return interaction.editReply('Action failed: '+e.message);return interaction.reply({content:'Action failed: '+e.message,ephemeral:true}).catch(()=>{});}
 }

 if (!interaction.isChatInputCommand() || !retiredLayoutCommands.has(interaction.commandName)) return;
 if (!interaction.inGuild() || !isApproved(interaction.guildId)) return;
 return interaction.reply({content:'Server template and bulk channel changes have been removed. Your existing channel layout is managed manually.',flags:64});
});
client.on('error',error=>console.error('JTZ Discord client error:',error));
client.login(token);
