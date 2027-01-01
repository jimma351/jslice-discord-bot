import {canManage} from './dashboard-auth.js';
import {isOwner} from './config.js';
import {ChannelType,PermissionFlagsBits} from 'discord.js';
import {isApproved} from './config.js';
import {postPrivateLog,findPrivateLog} from './logs.js';
const P=PermissionFlagsBits;
const NAME='do-not-type-ban',MARK='VPZ_HONEYPOT_MODE=';
const find=g=>g.channels.cache.find(c=>c.type===ChannelType.GuildText&&c.topic?.startsWith(MARK));
const mode=c=>c?.topic?.match(/VPZ_HONEYPOT_MODE=(test|armed)/)?.[1]||'off';
const log=async(g,text)=>{if(!await postPrivateLog(g,'activity',text))console.warn('Viperz Gaming private activity log missing',g.id);};
export const honeypotCommand={name:'honeypot',description:'Set up and safely test the Viperz Gaming honeypot',default_member_permissions:P.Administrator.toString(),options:[
 {type:1,name:'preview',description:'Inspect honeypot setup and current mode'},
 {type:1,name:'setup',description:'Create honeypot in test mode (no bans)'},
 {type:1,name:'disarm',description:'Return honeypot to test mode (no bans)'}]};
export function attachHoneypot(client){
 client.on('messageCreate',async m=>{
  if(!m.guild||!isApproved(m.guild.id)||m.author.bot||m.webhookId)return;
  const trap=find(m.guild);
  if(!trap||m.channelId!==trap.id||mode(trap)==='off')return;
  const member=await m.guild.members.fetch(m.author.id).catch(()=>null);
  if(!member)return;
  if(isOwner(member.id)||member.permissions.has(P.Administrator))return;
  const detail='User: '+m.author.tag+' ('+m.author.id+') | Channel: <#'+trap.id+'> | Message ID: '+m.id+' | Time: <t:'+Math.floor(Date.now()/1000)+':F>';
  return log(m.guild,'**HONEYPOT TEST — no ban**\n'+detail);
 });
 client.on('interactionCreate',i=>handleHoneypot(client,i));
}
export async function handleHoneypot(client,i){
  if(!i.isChatInputCommand()||i.commandName!=='honeypot')return;
  if(!canManage(i))return i.reply({content:'Bot management is owner-only.',flags:64});
  if(!i.inGuild()||!isApproved(i.guildId))return i.reply({content:'Not an approved server.',ephemeral:true});
  if(!canManage(i))return i.reply({content:'Administrator required.',ephemeral:true});
  await i.deferReply({ephemeral:true});
  try{
   const g=i.guild,action=i.options.getSubcommand();
   await g.channels.fetch();await g.roles.fetch();
   let trap=find(g);
   if(action==='preview')return i.editReply('**JTZ Honeypot**\nChannel: '+(trap?'<#'+trap.id+'>':'missing')+'\nMode: **'+mode(trap)+'**\nConfigured owners and Discord administrators exempt. Test mode only. Automatic bans disabled.\nRequires Manage Channels for setup.');
   const me=await g.members.fetchMe();
   if(!me.permissions.has(P.ManageChannels))throw Error('JTZ needs Manage Channels.');
   if(action==='setup'){
    if(!trap){
     if(g.channels.cache.some(c=>c.name===NAME))throw Error('An existing unmarked honeypot channel has that name. Review it manually; no existing channel will be modified.');
     const category=g.channels.cache.find(c=>c.type===ChannelType.GuildCategory&&c.name.toLowerCase().includes('welcome'));
     const overwrites=[{id:g.id,allow:[P.ViewChannel,P.SendMessages,P.ReadMessageHistory]}];
     trap=await g.channels.create({name:NAME,type:ChannelType.GuildText,parent:category?.id,topic:MARK+'test | JTZ trap: posting is prohibited',permissionOverwrites:overwrites,reason:'JTZ honeypot test setup'});
    }else{
     await trap.setTopic(MARK+'test | JTZ trap: posting is prohibited');
    }
    return i.editReply('Honeypot ready in **TEST MODE**: <#'+trap.id+'>. Non-owner messages are logged, NOT banned.');
   }
   if(!trap)throw Error('Run /honeypot setup first.');
   if(action==='arm')throw Error('Automatic bans are disabled in Viperz.');
   await trap.setTopic(MARK+'test | JTZ trap: posting is prohibited');
   return i.editReply('Honeypot disarmed: **TEST MODE**, no automatic bans.');
  }catch(e){await i.editReply('Honeypot error: '+e.message);}
}
