import {AuditLogEvent,ChannelType,PermissionFlagsBits as P} from 'discord.js';
import {isApproved,isOwner,ownerId,clientId} from './config.js';

const names={activity:'kings-activity-log',leave:'kings-member-leaves'};
const marker=kind=>'Kings Gaming private '+kind+' log | managed by Kings Gaming';
const setupRunning=new Set(), mentionWindows=new Map();
const guard=g=>g&&isApproved(g.id);
const clean=s=>String(s??'Unknown').replace(/[\r\n]/g,' ').replace(/[@`*_~|<>]/g,'').slice(0,100);
const user=id=>id?' <@'+id+'> ('+id+')':' Unknown';
const time=()=>'<t:'+Math.floor(Date.now()/1000)+':F>';
// Only use explicitly marked channels with private overwrites. Never repurpose a public channel.
export const findPrivateLog=(guild,kind='activity')=>{
 if(!guard(guild))return null;
 const matches=guild.channels.cache.filter(c=>c.type===ChannelType.GuildText&&c.topic===marker(kind));
 if(matches.size!==1)return null;
 const ch=matches.first(),overwrites=ch.permissionOverwrites.cache;
 if(!overwrites.get(guild.id)?.deny.has(P.ViewChannel))return null;
 if(overwrites.some(o=>o.id!==guild.id&&o.id!==ownerId&&o.id!==clientId&&o.allow.has(P.ViewChannel)))return null;
 if(overwrites.get(guild.id)?.allow.has(P.ViewChannel))return null;
 const me=guild.members.me;
 if(!me||!ch.permissionsFor(me)?.has([P.ViewChannel,P.SendMessages,P.ReadMessageHistory]))return null;
 return ch;
};
export async function postPrivateLog(guild,kind,content){
 if(!guard(guild))return false;
 if(!guild.members.me)await guild.members.fetchMe().catch(()=>null);
 const channel=findPrivateLog(guild,kind);
 if(!channel)return false;
 try{await channel.send({content:String(content).slice(0,1900),allowedMentions:{parse:[]},flags:4});return true;}
 catch(e){console.error('Kings Gaming log:',e.message);return false;}
}
export const logsCommand={name:'jtz-logs',description:'Set up private Discord activity and member departure logging',default_member_permissions:P.Administrator.toString(),options:[{type:1,name:'setup',description:'Create only the two private logging channels'},{type:1,name:'status',description:'Show logging destinations and permission requirements'}]};

const messageLogWindows=new Map();
// Content logging is optional and limited to explicitly selected community channels.
// Discord's Message Content Intent must be enabled in the Developer Portal first.
export const contentLogChannels=new Set((process.env.JTZ_LOG_MESSAGE_CONTENT_CHANNELS||'').split(',').map(s=>s.trim()).filter(s=>/^\d{17,20}$/.test(s)));
const messageSource=(g,ch)=>guard(g)&&ch?.guild?.id===g.id&&!Object.values(names).includes(ch.name)&&!Object.keys(names).some(k=>ch.topic===marker(k));
const contentAllowed=(g,ch)=>messageSource(g,ch)&&contentLogChannels.has(ch.id)&&[ChannelType.GuildText,ChannelType.GuildAnnouncement].includes(ch.type)&&!(/ticket|staff|admin|executive|private|log/i.test(ch.name||'')||/ticket owner|ticket id|staff only|private/i.test(ch.topic||''));
const excerpt=(s,max=650)=>String(s??'').replace(/[\u0000-\u001f\u007f-\u009f]/g,' ').slice(0,max).replace(/[<>&]/g,c=>({'<':'‹','>':'›','&':'＆'}[c])).replace(/[\\`*_~|\[\]#]/g,c=>'\\'+c).trim();
const channelLine=ch=>'Channel: <#'+ch.id+'>';
const textLine=(g,ch,msg,prefix='Text: ',max=650)=>contentAllowed(g,ch)?'\n'+prefix+(msg.partial?'Unavailable (not cached)':excerpt(msg.content,max)||'[No text available]')+(msg.attachments?.size?' | Attachments: '+msg.attachments.size+' (not copied)':''):'';
function logMessageEvent(g,content){
 const key=g.id;
 let w=messageLogWindows.get(key);
 if(!w){
  w={count:0,skipped:0};
  messageLogWindows.set(key,w);
  const timer=setTimeout(()=>{
   messageLogWindows.delete(key);
   if(w.skipped)void postPrivateLog(g,'activity','**Additional message edit/delete events:** '+w.skipped+' (burst rate limit) | '+time());
  },10000);
  timer.unref?.();
 }
 if(++w.count>25){w.skipped++;return;}
 return postPrivateLog(g,'activity',content);
}

const label=action=>AuditLogEvent[action]?.replace(/([a-z])([A-Z])/g,'$1 $2')||'Audit action '+action;
export function attachLogs(client){
 client.on('guildAuditLogEntryCreate',(entry,guild)=>{
  if(!guard(guild))return;
  const changes=(entry.changes||[]).filter(c=>['name','nick'].includes(c.key)).map(c=>'Name: '+clean(c.old??'unset')+' → '+clean(c.new??'unset')).join('\n');
  // Audit log provides actual actor. Never guess who kicked a departing member.
  return postPrivateLog(guild,'activity','**📋 '+label(entry.action)+'**\nActor:'+user(entry.executorId)+'\nTarget ID: '+(entry.targetId||'Unknown')+(changes?'\n'+changes:'')+'\nAudit entry: '+entry.id+' | '+time());
 });
 client.on('guildMemberUpdate',(before,after)=>{
  if(!guard(after.guild)||before.nickname===after.nickname||before.partial)return;
  return postPrivateLog(after.guild,'activity','**✏️ Server nickname changed**\nMember:'+user(after.id)+'\n'+clean(before.nickname??'No nickname')+' → '+clean(after.nickname??'No nickname')+'\nActor: see audit log if a moderator made the change. | '+time());
 });
 client.on('guildMemberRemove',member=>{
  if(!guard(member.guild))return;
  return postPrivateLog(member.guild,'leave','**📤 Member departed**\nUser:'+user(member.id)+' | '+clean(member.user?.tag)+'\nJoined: '+(member.joinedTimestamp?'<t:'+Math.floor(member.joinedTimestamp/1000)+':F>':'Unknown')+'\nDeparted: '+time()+'\nCheck activity log for any corresponding kick or ban; this event alone does not establish why they left.');
 });
 client.on('messageCreate',msg=>{
  if(!guard(msg.guild)||msg.author?.bot||msg.webhookId||!msg.mentions)return;
  const users=[...msg.mentions.users.keys()],roles=[...msg.mentions.roles.keys()],everyone=msg.mentions.everyone;
  if(!users.length&&!roles.length&&!everyone)return;
  // Limit bursts without reading or storing message text, attachments or DMs.
  const now=Date.now(),key=msg.guild.id;
  let w=mentionWindows.get(key);
  if(!w||now-w.start>=10000){if(w?.skipped)void postPrivateLog(msg.guild,'activity','**Additional mention events:** '+w.skipped+' during a burst (individual events rate-limited).');w={start:now,count:0,skipped:0};mentionWindows.set(key,w);}
  if(++w.count>25){w.skipped++;return;}
  const targets=[...users.slice(0,15).map(id=>'<@'+id+'>'),...roles.slice(0,15).map(id=>'<@&'+id+'>'),...(everyone?['everyone/here']:[])].join(', ');
  return postPrivateLog(msg.guild,'activity','**🔔 Mention detected**\nFrom:'+user(msg.author.id)+'\nMentioned: '+targets+(users.length>15||roles.length>15?' (additional mentions omitted)':'')+'\nChannel: <#'+msg.channelId+'> | [Message](https://discord.com/channels/'+msg.guild.id+'/'+msg.channelId+'/'+msg.id+') | '+time());
 });

 client.on('messageDelete',msg=>{
  const g=msg.guild,ch=msg.channel;
  if(!messageSource(g,ch)||msg.author?.id===clientId)return;
  return logMessageEvent(g,'**🗑️ Message deleted**\nOriginal author:'+user(msg.author?.id)+'\n'+channelLine(ch)+'\nMessage ID: '+msg.id+textLine(g,ch,msg)+'\nDeleted: '+time()+'\nDeleter: not provided by this event; see matching moderator audit log if available.');
 });
 client.on('messageDeleteBulk',(messages,ch)=>{
  const g=ch?.guild;
  if(!messageSource(g,ch)||!messages.size)return;
  const list=[...messages.values()].filter(m=>m.author?.id!==clientId);
  if(!list.length)return;
  const sample=list.slice(0,12).map(m=>m.id+(m.author?.id?' (author '+m.author.id+')':'')).join(', ');
  const more=list.length>12?' (first 12 shown)':'';
  const previews=contentAllowed(g,ch)?list.slice(0,3).map(m=>textLine(g,ch,m,'Text '+m.id+': ',150)).join('')+(list.length>3?'\nAdditional text omitted.':''):'';
  return logMessageEvent(g,'**🗑️ Bulk message deletion**\n'+list.length+' message(s) deleted. '+channelLine(ch)+'\nMessage IDs: '+sample+more+previews+'\nDeleted: '+time()+'\nSee moderator audit log for actor if available.');
 });
 client.on('messageUpdate',(before,after)=>{
  const g=after.guild,ch=after.channel;
  // An embed refresh is not a message edit. Uncached previous edits cannot be reliably distinguished.
  if(!messageSource(g,ch)||after.author?.id===clientId||before.partial||!after.editedTimestamp||before.editedTimestamp===after.editedTimestamp)return;
  return logMessageEvent(g,'**✏️ Message edited**\nAuthor:'+user(after.author?.id||before.author?.id)+'\n'+channelLine(ch)+'\nMessage ID: '+after.id+textLine(g,ch,before,'Before: ',500)+textLine(g,ch,after,'After: ',500)+'\nEdited: <t:'+Math.floor(after.editedTimestamp/1000)+':F> | [Message](https://discord.com/channels/'+g.id+'/'+ch.id+'/'+after.id+')');
 });
 client.on('interactionCreate',i=>handleLogs(client,i));
}
export async function handleLogs(client,i){
  if(!i.isChatInputCommand()||i.commandName!=='jtz-logs'||!i.inGuild()||!guard(i.guild))return;
  if(!isOwner(i.user.id)||!i.memberPermissions?.has(P.Administrator))return i.reply({content:'Owner only.',flags:64});
  await i.deferReply({flags:64});
  const g=i.guild;
  if(setupRunning.has(g.id))return i.editReply('Logging setup is already running.');
  setupRunning.add(g.id);
  try{
   await g.channels.fetch();
   const me=await g.members.fetchMe();
   if(i.options.getSubcommand()==='setup'){
    if(!me.permissions.has(P.ManageChannels))throw Error('Bot needs Manage Channels.');
    for(const kind of Object.keys(names)){
     const marked=g.channels.cache.filter(c=>c.type===ChannelType.GuildText&&c.topic===marker(kind));
     if(marked.size){if(!findPrivateLog(g,kind))throw Error('Existing '+kind+' log is not uniquely private. Review its permissions manually.');continue;}
     if(g.channels.cache.some(c=>c.name===names[kind]))throw Error('An unmarked '+names[kind]+' channel exists. Rename it or choose a different name manually; no existing channels will be modified.');
     const allow=[P.ViewChannel,P.ReadMessageHistory];
     const created=await g.channels.create({name:names[kind],type:ChannelType.GuildText,topic:marker(kind),permissionOverwrites:[{id:g.id,deny:[P.ViewChannel]},{id:ownerId,allow},{id:clientId,allow:[...allow,P.SendMessages]}],reason:'Owner requested private activity and member departure logs'});
     if(!findPrivateLog(g,kind))throw Error('Created '+created.name+' but could not confirm private log permissions.');
     await postPrivateLog(g,kind,'✅ Kings Gaming '+kind+' logging is ready. Existing channels and permissions were not modified.');
    }
   }
   const a=findPrivateLog(g,'activity'),l=findPrivateLog(g,'leave');
   return i.editReply('**Kings Gaming log status**\nActivity: '+(a?a.toString():'missing or not private')+'\nMember departures: '+(l?l.toString():'missing or not private')+'\nView Audit Log: '+(me.permissions.has(P.ViewAuditLog)?'enabled':'missing; grant this permission for moderation actions')+'\nServer Members Intent: '+(process.env.JTZ_MEMBER_EVENTS==='true'?'requested by bot':'OFF; enable in Developer Portal and set JTZ_MEMBER_EVENTS=true in host variables, then restart')+'\nMessage deletions and bulk deletions: enabled (including uncached IDs). Edits: enabled for previously cached messages. Original text: '+(contentLogChannels.size?'requested in '+contentLogChannels.size+' selected community channel(s); requires Message Content Intent':'OFF; metadata only. Set JTZ_LOG_MESSAGE_CONTENT_CHANNELS to comma-separated community channel IDs and enable Message Content Intent to include available text')+'\nNo normal-message archive. Mention logging uses metadata only. No automatic punishment. Only owner/bot explicitly have access; Discord Administrator bypasses channel restrictions.');
  }catch(e){console.error('Kings Gaming logs:',e.message);return i.editReply('Log setup stopped: '+e.message);}
  finally{setupRunning.delete(g.id);}
}
