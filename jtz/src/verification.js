import {randomInt,randomBytes} from 'node:crypto';
import {ActionRowBuilder,ButtonBuilder,ButtonStyle,ChannelType,PermissionFlagsBits as P} from 'discord.js';
import {isApproved,isOwner} from './config.js';
import {findRoleMatches,isSafeSelfRole,roleMenu,gameChoices} from './king-roles.js';

const NAME='verify-here', TTL=60_000, COOLDOWN=15_000, LIMIT=2000;
const pending=new Map(), blocked=new Map(), busy=new Set();
const keyOf=i=>i.guildId+':'+i.user.id;
const prune=(map,now)=>{for(const [key,value] of map)if((typeof value==='number'?value:value.expires)<=now)map.delete(key);};
const button=(id,label,style=ButtonStyle.Secondary)=>new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style);
const panel=()=>({content:'**👑 Forgotten Kings Gaming | Verification**\nComplete a quick number challenge to verify. After passing, choose every game you play. Read the server rules first. Staff and VIP roles are never self-assigned.',components:[new ActionRowBuilder().addComponents(button('jtz_verify','Start verification',ButtonStyle.Success))]});
const verifiedReply=member=>({content:'✅ Verified! Welcome to Forgotten Kings Gaming. Pick the games you play below.',components:[roleMenu('kings_games',member)]});
export const verifyCommand={name:'jtz-verify',description:'Add or post the interactive verification challenge',default_member_permissions:P.Administrator.toString(),options:[{type:1,name:'setup',description:'Create only #verify-here and post the verification challenge'},{type:1,name:'panel',description:'Post the challenge in the current channel without changing permissions'}]};
const checkedRole=async guild=>{
 await guild.roles.fetch();await guild.channels.fetch();
 const matches=findRoleMatches(guild,'Verified');
 const role=matches.size===1?matches.first():null;
 if(!isSafeSelfRole(role,guild))throw Error('Configure one safe, editable Verified role using /jtz-roles preview and apply.');
 const me=await guild.members.fetchMe();
 if(!me.permissions.has(P.ManageRoles))throw Error('Bot needs Manage Roles.');
 if(gameChoices.some(n=>findRoleMatches(guild,n).size!==1))throw Error('Run /jtz-roles preview and apply before setting up verification.');
 return role;
};
export function attachVerification(client){client.on('interactionCreate',i=>handleVerification(client,i));}
export async function handleVerification(client,i){
  if(!i.inGuild()||!isApproved(i.guildId))return;
  const cmd=i.isChatInputCommand()&&i.commandName==='jtz-verify';
  const start=i.isButton()&&i.customId==='jtz_verify';
  const answer=i.isButton()&&i.customId.startsWith('kings_verify:');
  if(!cmd&&!start&&!answer)return;
  if(cmd&&(!isOwner(i.user.id)||!i.memberPermissions?.has(P.Administrator)))return i.reply({content:'Owner only.',flags:64});
  await i.deferReply({flags:64});
  const key=keyOf(i),now=Date.now();
  try{
   if(cmd){
    await checkedRole(i.guild);
    let ch=i.channel;
    if(i.options.getSubcommand()==='setup'){
     const matches=i.guild.channels.cache.filter(c=>c.type===ChannelType.GuildText&&c.name===NAME);
     if(matches.size>1)throw Error('Multiple verify-here channels found. Use /jtz-verify panel in the intended one.');
     if(matches.size===1)return i.editReply({content:'Existing channel: '+matches.first()+'. Run /jtz-verify panel there. No existing permissions were changed.'});
     const me=await i.guild.members.fetchMe();
     if(!me.permissions.has(P.ManageChannels))throw Error('Bot needs Manage Channels to create #verify-here.');
     if(busy.has('setup:'+i.guildId))throw Error('Verification setup is already running.');
     busy.add('setup:'+i.guildId);
     try{
      await i.guild.channels.fetch();
      if(i.guild.channels.cache.some(c=>c.type===ChannelType.GuildText&&c.name===NAME))throw Error('A verification channel already exists. Use /jtz-verify panel there.');
      ch=await i.guild.channels.create({name:NAME,type:ChannelType.GuildText,topic:'Complete the Kings Gaming verification challenge and select your games.',permissionOverwrites:[{id:i.guild.id,allow:[P.ViewChannel,P.ReadMessageHistory],deny:[P.SendMessages,P.CreatePublicThreads,P.CreatePrivateThreads,P.SendMessagesInThreads]},{id:me.id,allow:[P.ViewChannel,P.SendMessages,P.ReadMessageHistory]}],reason:'Owner requested one verification channel'});
      await ch.send(panel());
     }finally{busy.delete('setup:'+i.guildId);}
     return i.editReply({content:'Verification channel created: '+ch+'. No other channels were changed.'});
    }
    if(!ch||ch.type!==ChannelType.GuildText)throw Error('Use a normal text channel.');
    const recent=await ch.messages.fetch({limit:50});
    if(recent.some(m=>m.author.id===client.user.id&&m.components.some(row=>row.components.some(c=>c.customId==='jtz_verify'))))return i.editReply({content:'This channel already has a verification button. It now opens the challenge.'});
    await ch.send(panel());
    return i.editReply({content:'Verification challenge posted. Existing permissions unchanged.'});
   }
   prune(pending,now);prune(blocked,now);
   if((blocked.get(key)||0)>now)return i.editReply({content:'Please wait a few seconds before trying again.'});
   if(busy.has(key))return i.editReply({content:'Verification is already processing.'});
   if(start){
    const role=await checkedRole(i.guild);
    const member=await i.guild.members.fetch({user:i.user.id,force:true});
    if(member.roles.cache.has(role.id))return i.editReply(verifiedReply(member));
    if(!member.manageable)throw Error('Bot role must be above the member’s roles. Ask staff for help.');
    if(pending.size>=LIMIT&&!pending.has(key))throw Error('Verification is busy. Try again shortly.');
    const a=randomInt(2,15),b=randomInt(2,15),correct=a+b,choices=[correct];
    while(choices.length<4){const n=correct+randomInt(-5,6);if(n>0&&!choices.includes(n))choices.push(n);}
    for(let n=choices.length-1;n>0;n--){const j=randomInt(n+1);[choices[n],choices[j]]=[choices[j],choices[n]];}
    const nonce=randomBytes(8).toString('hex');
    pending.set(key,{nonce,correct,choices,expires:Date.now()+TTL});
    return i.editReply({content:'🧩 **Quick challenge:** What is '+a+' + '+b+'?\nChoose the correct answer within 60 seconds.',components:[new ActionRowBuilder().addComponents(choices.map(n=>button('kings_verify:'+nonce+':'+n,String(n))))]});
   }
   const session=pending.get(key),[,nonce,value]=i.customId.split(':');
   if(!session||session.nonce!==nonce||!session.choices.includes(Number(value)))return i.editReply({content:'That challenge has expired. Click Start verification again.'});
   pending.delete(key);
   if(Number(value)!==session.correct){if(blocked.size<LIMIT)blocked.set(key,now+COOLDOWN);return i.editReply({content:'Not quite! Wait 15 seconds and start a new challenge.'});}
   busy.add(key);
   try{
    const role=await checkedRole(i.guild);
    const member=await i.guild.members.fetch({user:i.user.id,force:true});
    if(!member.manageable)throw Error('Bot role must be above the member’s roles.');
    if(!member.roles.cache.has(role.id))await member.roles.add(role,'Passed Kings Gaming verification challenge');
    return i.editReply(verifiedReply(await i.guild.members.fetch({user:i.user.id,force:true})));
   }finally{busy.delete(key);}
  }catch(e){console.error('Kings Gaming verification:',e.message);return i.editReply({content:'Verification stopped: '+e.message,components:[]}).catch(()=>{});}
}
