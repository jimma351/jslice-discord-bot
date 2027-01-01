import {canManage} from './dashboard-auth.js';
import {isOwner} from './config.js';
import { ChannelType, PermissionFlagsBits } from 'discord.js';
import { isApproved } from './config.js';
import { styledCategory, styledChannel } from './restyle.js';

const adminRoles=['Executive','Lead Dev','Discord Staff','Admin','FiveM Admin','DayZ Admin','Aion2 Admin'];
const locate=(guild,name)=>guild.channels.cache.find(c=>c.type===ChannelType.GuildText&&(c.name===name||c.name===styledChannel(name)));
const category=(guild,name)=>guild.channels.cache.find(c=>c.type===ChannelType.GuildCategory&&(c.name===name||c.name===styledCategory(name)));
const send=async(channel,content)=>{if(channel)await channel.send({content,allowedMentions:{parse:[]}}).catch(e=>console.error('JTZ welcome/leave message:',e.message));};

export const welcomeCommand={
 name:'welcome',description:'Configure Viperz Gaming welcome channel',
 default_member_permissions:PermissionFlagsBits.Administrator.toString(),
 options:[{type:1,name:'setup',description:'Create the welcome channel only'}]
};

export function attachWelcome(client){
 client.on('guildMemberAdd',async member=>{
  if(!isApproved(member.guild.id)||member.user.bot||process.env.VPZ_WELCOME_ENABLED!=='true')return;
  await send(locate(member.guild,'welcome'),'👋 **Welcome to Viperz Gaming, '+member.user.username.replaceAll('*','')+'!**\nGlad to have you here, <@'+member.id+'>. Please read the community rules and enjoy gaming with us.');
 });
 client.on('interactionCreate',i=>handleWelcome(client,i));
}
export async function handleWelcome(client,i){
  if(!i.isChatInputCommand()||i.commandName!=='welcome')return;
  if(!canManage(i))return i.reply({content:'Bot management is owner-only.',flags:64});
  if(!i.inGuild()||!isApproved(i.guildId))return i.reply({content:'Not an approved server.',ephemeral:true});
  if(!canManage(i))return i.reply({content:'Administrator required.',ephemeral:true});
  await i.deferReply({ephemeral:true});
  try{
   const guild=i.guild,me=await guild.members.fetchMe();
   if(!me.permissions.has(PermissionFlagsBits.ManageChannels))throw Error('JTZ requires Manage Channels.');
   await guild.channels.fetch();await guild.roles.fetch();
   const welcomeParent=category(guild,'📢 WELCOME & INFORMATION');
   let welcome=locate(guild,'welcome');
   if(!welcome)welcome=await guild.channels.create({name:styledChannel('welcome'),type:ChannelType.GuildText,parent:welcomeParent?.id,reason:'JTZ public welcome channel'});
   await i.editReply('Welcome channel: '+welcome.toString()+' (existing visibility preserved). Welcome posts are opt-in: set VPZ_WELCOME_ENABLED=true and restart after checking for another welcome bot. Use /logs setup for private member departure logs.');
  }catch(e){console.error('JTZ welcome setup',e);await i.editReply('Setup failed: '+e.message);}
}
