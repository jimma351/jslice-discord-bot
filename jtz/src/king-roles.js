import { ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits as P, StringSelectMenuBuilder } from 'discord.js';
import {isApproved,isOwner} from './config.js';
export const gameChoices=['COD','DayZ','UFC','FiveM','GZW','Battlefield'];
const labels={COD:'Call of Duty',DayZ:'DayZ',UFC:'UFC',FiveM:'FiveM',GZW:'Gray Zone Warfare',Battlefield:'Battlefield'};
const names=['Owner','Head Admin','Admin','Moderator','Staff','VIP','Bot','Server Booster',...gameChoices,'Verified'];
const norm=s=>s.normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu,'').toLowerCase();
const aliases={Admin:['Administrator'],VIP:['VIP'], 'Server Booster':['Server Booster']};
export const findRoleMatches=(guild,name)=>guild.roles.cache.filter(r=>r.id!==guild.id&&(name==='Server Booster'&&r.tags?.premiumSubscriberRole===true||[name,...(aliases[name]||[])].some(n=>norm(r.name)===norm(n))));
const elevated=['Administrator','ManageGuild','ManageRoles','ManageChannels','ManageWebhooks','BanMembers','KickMembers','ModerateMembers','ManageMessages','ManageThreads','MentionEveryone','ManageEvents'].reduce((bits,name)=>bits|(P[name]||0n),0n);
export const isSafeSelfRole=(role,guild)=>!!role&&!role.managed&&role.editable&&role.permissions.bitfield===0n&&!guild.channels.cache.some(c=>((c.permissionOverwrites?.cache.get(role.id)?.allow.bitfield||0n)&elevated)!==0n);
const inFlight=new Set(), adminInFlight=new Set();
export const roleMenu=(id,member)=>new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId(id).setPlaceholder('Select all games you play').setMinValues(0).setMaxValues(gameChoices.length).addOptions(gameChoices.map(g=>({label:labels[g],value:g,default:!!member?.roles.cache.some(r=>norm(r.name)===norm(g))}))));
export const roleCommand={name:'jtz-roles',description:'Manage Kings Gaming roles without changing channels',default_member_permissions:P.Administrator.toString(),options:[{type:1,name:'preview',description:'Show existing and missing roles without making changes'},{type:1,name:'apply',description:'Create missing roles with no additional permissions'},{type:1,name:'panel',description:'Post a verification and game role panel in this channel'}]};
export async function switchGameRoles(guild,userId,selection){
 if(!isApproved(guild.id))throw Error('Not the approved server.');
 if(!Array.isArray(selection)||new Set(selection).size!==selection.length||selection.some(g=>!gameChoices.includes(g)))throw Error('Open the new role menu and choose from the six games.');
 const key=guild.id+':'+userId;
 if(inFlight.has(key))throw Error('Roles are still updating. Please try again shortly.');
 inFlight.add(key);
 try {
  await guild.roles.fetch();
  await guild.channels.fetch();
  const member=await guild.members.fetch({user:userId,force:true});
  if(!(findRoleMatches(guild,'Verified').size===1&&member.roles.cache.has(findRoleMatches(guild,'Verified').first().id))&&!member.permissions.has(P.Administrator))throw Error('Verify first using the Kings Gaming role panel.');
  const me=await guild.members.fetchMe();
  if(!me.permissions.has(P.ManageRoles)||!member.manageable)throw Error('Bot needs Manage Roles and a role above your game roles.');
  const add=[],remove=[];
  for(const name of gameChoices){
   const matches=findRoleMatches(guild,name);
   if(matches.size!==1)throw Error('Staff must configure exactly one '+name+' role.');
   const r=matches.first(),has=member.roles.cache.has(r.id),want=selection.includes(name);
   if(has===want)continue;
   if(!isSafeSelfRole(r,guild))throw Error(name+' has permissions, is managed, or is above the bot. Staff must review it.');
   (want?add:remove).push(r.id);
  }
  // Only change the selected game roles; do not replace or revoke other role memberships.
  for(const id of add)await member.roles.add(id,'Kings Gaming self-selected game role');
  for(const id of remove)await member.roles.remove(id,'Kings Gaming self-selected game role');
  return await guild.members.fetch({user:userId,force:true});
 } finally {inFlight.delete(key);}
}
export function attachRoles(client){client.on('interactionCreate',i=>handleRoles(client,i));}
export async function handleRoles(client,i){
  if(!i.inGuild()||!isApproved(i.guildId))return;
  const cmd=i.isChatInputCommand()&&i.commandName==='jtz-roles';
  const menu=i.isStringSelectMenu()&&i.customId==='kings_games';
  if(!cmd&&!menu)return;
  if(cmd&&(!isOwner(i.user.id)||!i.memberPermissions?.has(P.Administrator)))return i.reply({content:'Owner only.',flags:64});
  if(cmd&&adminInFlight.has(i.guildId))return i.reply({content:'Role management is already running. Try again shortly.',flags:64});
  if(cmd)adminInFlight.add(i.guildId);
  try{
   await i.deferReply({flags:64});
   const guild=i.guild;
   if(menu){const member=await switchGameRoles(guild,i.user.id,i.values);return i.editReply('Game roles saved: '+(i.values.join(', ')||'none')+'. Other roles unchanged.');}
   await guild.roles.fetch();
   const action=i.options.getSubcommand();
   const me=await guild.members.fetchMe();
   if(action==='panel'){
    if(gameChoices.some(n=>findRoleMatches(guild,n).size!==1))throw Error('Run /jtz-roles preview and resolve missing or duplicate game roles first.');
    if(findRoleMatches(guild,'Verified').size!==1)throw Error('Verified role missing or duplicated.');
    await i.channel.send({content:'**Forgotten Kings Gaming | Choose Your Games**\nRead the rules, complete the verification challenge, and choose every game you play. Only the six game roles are self-assignable. Your staff, VIP, booster and other roles stay unchanged.',components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('jtz_verify').setLabel('Start verification').setStyle(ButtonStyle.Success)),roleMenu('kings_games')]});
    return i.editReply('Role panel posted in this channel.');
   }
   if(action==='apply'&&!me.permissions.has(P.ManageRoles))throw Error('Bot needs Manage Roles.');
   const lines=[];
   for(const n of names){
    const matches=findRoleMatches(guild,n);
    if(matches.size>1){lines.push('⚠ '+n+': duplicate matches, untouched');continue;}
    if(matches.size===1){lines.push('✓ '+n+': reuse '+matches.first().name);continue;}
    if(n==='Server Booster'){lines.push('ℹ Server Booster: Discord creates its managed booster role automatically.');continue;}
    if(action==='apply'){await guild.roles.create({name:n,permissions:[],reason:'Kings Gaming role-only setup'});lines.push('Created '+n+' (no extra permissions)');}
    else lines.push('Missing: '+n);
   }
   return i.editReply('**Kings Gaming role '+(action==='preview'?'preview':'setup')+'**\n'+lines.join('\n')+'\nExisting roles, members, hierarchy, and channels are preserved. Verified is a bot helper. No staff permissions are granted. Legacy role cleanup requires separate review.');
  }catch(e){console.error('Kings Gaming role update:',e.message);await i.editReply('Role action stopped: '+e.message).catch(()=>{});}
  finally{if(cmd)adminInFlight.delete(i.guildId);}
}
