import {ChannelType,PermissionFlagsBits as P} from 'discord.js';
import {clientId,isApproved,isOwner} from './config.js';

// Patchy owns news/deal delivery. This module only creates missing text channels.
export const updateChannelNames=Object.freeze([
 'phasmophobia','dayz','gray-zone-warfare','icarus','aion-2','bodycam',
 'steam','gog','epic-games','xbox-pc-game-pass','rocket-league'
]);
const categoryName='GAME & STORE UPDATES';
const categoryOption={type:7,name:'category',description:'Optional existing category; defaults to GAME & STORE UPDATES',channel_types:[ChannelType.GuildCategory],required:false};
export const channelsCommand={name:'channels',description:'Owner: add missing game and store update channels',default_member_permissions:P.Administrator.toString(),options:[
 {type:1,name:'preview',description:'Preview missing channels; no changes',options:[categoryOption]},
 {type:1,name:'setup',description:'Create only missing game and store update channels',options:[categoryOption]}
]};
const running=new Set();
const normalize=s=>String(s??'').trim().toLowerCase();
const existing=(channels,name)=>[...channels.values()].find(c=>c&&normalize(c.name)===name);
function chooseCategory(g,channels,selected){
 if(selected){
  const fresh=channels.get(selected.id);
  if(!fresh||fresh.guildId!==g.id||fresh.type!==ChannelType.GuildCategory)throw Error('Select an existing category in this server.');
  return fresh;
 }
 const matches=[...channels.values()].filter(c=>c?.type===ChannelType.GuildCategory&&normalize(c.name)===normalize(categoryName));
 if(matches.length>1)throw Error('Multiple update categories exist. Select the exact category option.');
 return matches[0]??null;
}
const safeMessage=content=>({content,allowedMentions:{parse:[]}});
export async function handleChannels(client,i){
 if(!i.isChatInputCommand()||i.commandName!==channelsCommand.name)return;
 if(!i.inGuild()||!isApproved(i.guildId)||i.guild?.id!==i.guildId||client.user?.id!==clientId)return;
 if(!isOwner(i.user?.id)||!i.memberPermissions?.has(P.Administrator))return i.reply({...safeMessage('Only a designated Viperz owner with Administrator permission can use this command.'),flags:64});
 const action=i.options.getSubcommand();
 if(!['preview','setup'].includes(action))return i.reply({...safeMessage('Unknown channel setup action.'),flags:64});
 await i.deferReply({flags:64});
 const g=i.guild,created=[];
 let createdCategory=false,ownsLock=false;
 try{
  if(action==='setup'){
   if(running.has(g.id))return i.editReply(safeMessage('Channel setup is already running.'));
   running.add(g.id);ownsLock=true;
  }
  let channels=await g.channels.fetch();
  let target=chooseCategory(g,channels,i.options.getChannel('category'));
  const missing=updateChannelNames.filter(n=>!existing(channels,n));
  const present=updateChannelNames.filter(n=>existing(channels,n));
  if(action==='preview')return i.editReply(safeMessage('**Game/store update channels**\nCategory: '+(target?'<#'+target.id+'>':categoryName+' (create if needed)')+'\nMissing ('+missing.length+'): '+(missing.map(n=>'#'+n).join(', ')||'none')+'\nAlready present ('+present.length+'): '+(present.map(n=>'#'+n).join(', ')||'none')+'\nNo channels changed. Run /channels setup to create only missing names.'));
  if(!missing.length)return i.editReply(safeMessage('All 11 channel names already exist. Nothing changed.'));
  const me=await g.members.fetchMe();
  if(!me.permissions.has(P.ManageChannels))throw Error('The bot needs Manage Channels.');
  if(!target){
   target=await g.channels.create({name:categoryName,type:ChannelType.GuildCategory,reason:'Viperz owner requested game and store update channels'});
   createdCategory=true;
  }
  if(!target.permissionsFor(me)?.has(P.ManageChannels))throw Error('The bot needs Manage Channels in the selected category.');
  for(const name of missing){
   // Refresh to avoid duplicating a channel manually created since preview.
   channels=await g.channels.fetch();
   if(existing(channels,name))continue;
   if(!channels.has(target.id))throw Error('The selected category no longer exists.');
   const ch=await g.channels.create({name,type:ChannelType.GuildText,parent:target.id,reason:'Viperz owner requested Patchy update channels'});
   created.push(ch);
  }
  return i.editReply(safeMessage('Created '+created.length+' missing channel(s)'+(createdCategory?' in a new GAME & STORE UPDATES category':'')+': '+(created.map(c=>'<#'+c.id+'>').join(', ')||'none')+'. Existing channels and roles were not changed. Configure Patchy separately.'));
 }catch(e){
  console.error('Viperz channel setup:',e.message);
  return i.editReply(safeMessage('Channel setup stopped: '+String(e.message).slice(0,400)+'. Created '+created.length+' channel(s) so far'+(createdCategory?' and the update category':'')+'. Existing channels were not changed. You can rerun /channels preview and /channels setup.'));
 }finally{if(ownsLock)running.delete(g.id);}
}
export function attachChannels(client){client.on('interactionCreate',i=>handleChannels(client,i));}
