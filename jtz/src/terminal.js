import {isDelegatedDashboardAction} from './dashboard-auth.js';
import {ActionRowBuilder,ButtonBuilder,ButtonStyle,EmbedBuilder,StringSelectMenuBuilder,PermissionFlagsBits as P,MessageFlags} from 'discord.js';
import {isApproved,isOwner,bioUrl} from './config.js';
const nav=()=>new ActionRowBuilder().addComponents(
 new ButtonBuilder().setCustomId('jtzv2_dashboard').setLabel('Home').setStyle(ButtonStyle.Primary),
 new ButtonBuilder().setCustomId('jtzv2_bio').setLabel('Player Bio').setStyle(ButtonStyle.Secondary),
 new ButtonBuilder().setCustomId('jtzv2_support').setLabel('Support').setStyle(ButtonStyle.Secondary),
 new ButtonBuilder().setCustomId('jtzv2_events').setLabel('Events').setStyle(ButtonStyle.Secondary));
const devNav=()=>new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('jtzv2_dev').setLabel('Dev Center').setStyle(ButtonStyle.Secondary));
const supportMenu=()=>new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('jtz_ticket_department').setPlaceholder('Choose a support department').addOptions([{label:'General Support',value:'general'},{label:'Report a Player',value:'report'},{label:'Development Support',value:'dev'},{label:'Jimbo Customs Support',value:'customs'}]));
const bioLink=()=>new ActionRowBuilder().addComponents(new ButtonBuilder().setLabel('Open Player Bio Editor').setStyle(ButtonStyle.Link).setURL(bioUrl));
export const terminalCommand={name:'hub',description:'Open your private Viperz Gaming member hub'};
export const terminalAdminCommand={name:'hub-panel',description:'Post the Viperz Gaming member hub launch button',default_member_permissions:P.Administrator.toString()};
export function attachTerminal(client){client.on('interactionCreate',i=>handleTerminal(client,i));}
export async function handleTerminal(client,i){
 if(!i.inGuild()||!isApproved(i.guildId))return;
 const open=i.isChatInputCommand()&&i.commandName==='hub';
 const panel=i.isChatInputCommand()&&i.commandName==='hub-panel';
 const btn=i.isButton()&&['open','dashboard','bio','support','events','dev'].some(tab=>i.customId==='jtzv2_'+tab);
 if(!open&&!panel&&!btn)return;
 try{
  if(panel){
   if(!(isOwner(i.user.id)&&i.memberPermissions?.has(P.Administrator))&&!isDelegatedDashboardAction(i))return i.reply({content:'Owner only.',flags:64});
   await i.deferReply({flags:64});
   await i.channel.send({embeds:[new EmbedBuilder().setTitle('VIPERZ GAMING HUB').setColor(0x22d3ee).setDescription('Open your private community hub for support, events and profiles.')],components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('jtzv2_open').setLabel('Open My Hub').setStyle(ButtonStyle.Primary))]});
   return i.editReply({content:'Viperz Gaming Hub launch panel posted.'});
  }
  if(btn&&i.customId!=='jtzv2_open'&&i.message?.flags.has(MessageFlags.Ephemeral))await i.deferUpdate();else await i.deferReply({flags:64});
  const member=await i.guild.members.fetch(i.user.id);
  const tab=btn&&i.customId!=='jtzv2_open'?i.customId.slice('jtzv2_'.length):'dashboard';
  if(tab==='dev'&&!isOwner(i.user.id))return i.editReply({content:'Owner-only area.',embeds:[],components:[]});
  const title={dashboard:'Community Hub',bio:'Player Bio',support:'Support Center',events:'Community Events',dev:'Development Center'}[tab];
  const description={dashboard:'Welcome to Viperz Gaming! Use the buttons below for community features. Existing server access is controlled by Discord.',bio:bioUrl?'Open your Player Bio Editor below.':'Player Bio is not connected.',support:'Choose a department below to contact the owners privately.',events:'Watch your community announcement channels for events.',dev:'Owner development area. Project tools are planned.'}[tab];
  const embed=new EmbedBuilder().setTitle('VIPERZ GAMING • '+title).setDescription(description).setColor(0x22d3ee).setAuthor({name:member.displayName||member.user?.username||'Viperz Gaming Member'});
  const artwork=i.guild.iconURL?.({size:512});if(artwork)embed.setImage(artwork);
  if(tab==='dashboard')embed.addFields({name:'Joined server',value:member.joinedAt?'<t:'+Math.floor(member.joinedAt.getTime()/1000)+':D>':'Unknown',inline:true},{name:'Community',value:i.guild.name,inline:true});
  return i.editReply({content:null,embeds:[embed],components:[nav(),...(isOwner(i.user.id)?[devNav()]:[]),...(tab==='bio'&&bioUrl?[bioLink()]:[]),...(tab==='support'?[supportMenu()]:[])]});
 }catch(e){console.error('Viperz hub:',e.message);const content='Hub unavailable. Try /hub again.';if(i.deferred||i.replied)return i.editReply({content,embeds:[],components:[]}).catch(()=>{});return i.reply({content,flags:64}).catch(()=>{});}
}
