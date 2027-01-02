import {ChannelType,PermissionFlagsBits as P} from 'discord.js';
import {clientId,isApproved,isOwner,ownerIds} from './config.js';

// This is additive only. Patchy owns feed delivery; no messages or roles are configured.
export const updateChannelNames=Object.freeze([
 'phasmophobia','dayz','gray-zone-warfare','icarus','aion-2','bodycam',
 'steam','gog','epic-games','xbox-pc-game-pass','rocket-league'
]);
const text=name=>({name,type:ChannelType.GuildText});
const voice=name=>({name,type:ChannelType.GuildVoice});
const group=(key,name,aliases,channels)=>({key,name,aliases,channels});
const updates=group('updates','GAME & STORE UPDATES',['gameandstoreupdates','gamestoreupdates'],updateChannelNames.map(text));
export const gameGroups=[
 group('cod','COD',['cod','callofduty'],[...['news','chat','call-of-duty-bo7-warzone','media','looking-to-play'].map(text),voice('VC'),voice('dmz')]),
 group('bf','BF',['bf','battlefield'],[...['news','chat','battlefield-6','media','looking-to-play'].map(text),voice('Game 2')]),
 group('fivem','Fivem',['fivem'],[...['news','chat','media','looking-to-play'].map(text),voice('Game 3')]),
 group('ufc','UFC6',['ufc6','ufc'],[...['news','chat','media'].map(text),voice('Game 4')])
];
const staff=group('staff','🚧 Staff',['staff'],[...['mod-chat','head-mod-chat','admin-chat','reports','logs'].map(text),voice('Mod Chat'),voice('Admin Chat')]);
const allGroups=[updates,...gameGroups,staff];
const categoryOption={type:7,name:'category',description:'Optional existing Patchy updates category (not game or staff categories)',channel_types:[ChannelType.GuildCategory],required:false};
const scopeOption={type:3,name:'scope',description:'Choose which channel groups to add; default is all',required:false,choices:[
 {name:'All groups',value:'all'},{name:'Patchy game/store updates only',value:'updates'},{name:'Game categories only',value:'games'},{name:'Staff only',value:'staff'}
]};
export const channelsCommand={name:'channels',description:'Owner: add missing update, gaming, and staff channels',default_member_permissions:P.Administrator.toString(),options:[
 {type:1,name:'preview',description:'Preview missing categories and channels; no changes',options:[categoryOption,scopeOption]},
 {type:1,name:'setup',description:'Create only missing categories and text/voice channels',options:[categoryOption,scopeOption]}
]};
const running=new Set();
const normalize=s=>String(s??'').trim().toLowerCase();
const categoryKey=s=>normalize(s).replace(/[^a-z0-9]/g,'');
const safeMessage=content=>({content,allowedMentions:{parse:[]}});
function chooseCategory(g,channels,group,selected){
 if(group.key==='updates'&&selected){
  const fresh=channels.get(selected.id);
  if(!fresh||fresh.guildId!==g.id||fresh.type!==ChannelType.GuildCategory)throw Error('Select an existing category in this server.');
  return fresh;
 }
 const matches=[...channels.values()].filter(c=>c?.type===ChannelType.GuildCategory&&group.aliases.includes(categoryKey(c.name)));
 if(matches.length>1)throw Error('Multiple matching categories; skipped to avoid duplicates.');
 return matches[0]??null;
}
function namedMatches(channels,group,target,spec){
 return [...channels.values()].filter(c=>c&&normalize(c.name)===normalize(spec.name)&&
 (group.key==='updates'||(target&&c.parentId===target.id)));
}
const compatible=(channel,spec)=>channel.type===spec.type||(spec.type===ChannelType.GuildText&&channel.type===ChannelType.GuildAnnouncement);
function plan(g,channels,group,selected){
 const target=chooseCategory(g,channels,group,selected);
 const missing=[],present=[],conflicts=[];
 for(const spec of group.channels){
  const matches=namedMatches(channels,group,target,spec);
  if(!matches.length)missing.push(spec);
  else if(matches.some(ch=>compatible(ch,spec)))present.push(spec);
  else conflicts.push(spec);
 }
 return {group,target,missing,present,conflicts};
}
// No assumed staff/game role IDs. A newly created locked category is visible only to
// the two owners, the bot, and native Discord administrators. Existing permissions
// are never edited. New staff children explicitly use the same private defaults,
// even under an existing category, so moderator/admin visibility is not widened.
function privateOverwrites(g){
 return [{id:g.id,type:0,deny:[P.ViewChannel]},...ownerIds.map(id=>({id,type:1,allow:[P.ViewChannel]})),{id:clientId,type:1,allow:[P.ViewChannel]}];
}
const describe=spec=>(spec.type===ChannelType.GuildVoice?'🔊 ':'#')+spec.name;
const render=p=>p.group.name+' '+(p.target?'(existing category)':'(new category if needed)')+': '+p.missing.length+' missing'+(p.missing.length?' — '+p.missing.map(describe).join(', '):'')+'; '+p.present.length+' present'+(p.conflicts.length?'; name/type conflict, skipped: '+p.conflicts.map(describe).join(', '):'');
export async function handleChannels(client,i){
 if(!i.isChatInputCommand()||i.commandName!==channelsCommand.name)return;
 if(!i.inGuild()||!isApproved(i.guildId)||i.guild?.id!==i.guildId||client.user?.id!==clientId)return;
 if(!isOwner(i.user?.id)||!i.memberPermissions?.has(P.Administrator))return i.reply({...safeMessage('Only a designated Viperz owner with Administrator permission can use this command.'),flags:64});
 const action=i.options.getSubcommand();
 if(!['preview','setup'].includes(action))return i.reply({...safeMessage('Unknown channel setup action.'),flags:64});
 await i.deferReply({flags:64});
 const g=i.guild,created=[],createdCategories=[],errors=[];
 let ownsLock=false;
 try{
  if(action==='setup'){
   if(running.has(g.id))return i.editReply(safeMessage('Channel setup is already running.'));
   running.add(g.id);ownsLock=true;
  }
  const scope=i.options.getString('scope')??'all';
  const selected=i.options.getChannel('category');
  const groups=scope==='all'?allGroups:scope==='updates'?[updates]:scope==='games'?gameGroups:scope==='staff'?[staff]:null;
  if(!groups)throw Error('Unknown channel group.');
  if(selected&&!groups.includes(updates))throw Error('The category option only selects the Patchy updates category.');
  let channels=await g.channels.fetch();
  const plans=[];
  for(const group of groups){
   try{plans.push(plan(g,channels,group,selected));}
   catch(e){errors.push(group.name+': '+e.message);}
  }
  if(action==='preview'){
   return i.editReply(safeMessage('**Additive channel setup preview**\n'+[...plans.map(render),...errors].join('\n')+
    '\nNew game/staff categories and new staff channels start private (owners/bot/native admins); existing game categories retain their permissions. No existing channels or roles changed.'));
  }
  if(!plans.some(p=>p.missing.length))return i.editReply(safeMessage('No missing channels to create.'+(errors.length?' '+errors.join('; '):'')+' Existing channels were not changed.'));
  const me=await g.members.fetchMe();
  if(!me.permissions.has(P.ManageChannels))throw Error('The bot needs Manage Channels.');
  for(const initial of plans){
   const group=initial.group;
   try{
    channels=await g.channels.fetch();
    const current=plan(g,channels,group,selected);
    let target=current.target;
    if(current.conflicts.length)errors.push(group.name+': skipped name/type conflicts '+current.conflicts.map(describe).join(', '));
    if(!current.missing.length)continue;
    if(!target){
     target=await g.channels.create({name:group.name,type:ChannelType.GuildCategory,
      ...(group.key==='updates'?{}:{permissionOverwrites:privateOverwrites(g)}),
      reason:'Viperz owner requested additive category setup'});
     createdCategories.push(target);
    }
    if(!target.permissionsFor(me)?.has(P.ManageChannels))throw Error('Bot needs Manage Channels in this category.');
    for(const spec of current.missing){
     channels=await g.channels.fetch();
     if(!channels.has(target.id))throw Error('The selected category no longer exists.');
     if(namedMatches(channels,group,target,spec).length)continue;
     const ch=await g.channels.create({name:spec.name,type:spec.type,parent:target.id,
      ...(group.key==='staff'?{permissionOverwrites:privateOverwrites(g)}:{}),
      reason:'Viperz owner requested additive channel setup'});
     created.push({group:group.name,channel:ch});
    }
   }catch(e){console.error('Viperz channel group setup:',e.message);errors.push(group.name+': '+String(e.message).slice(0,180));}
  }
  const counts=groups.map(gr=>gr.name+': '+created.filter(x=>x.group===gr.name).length).join(' | ');
  return i.editReply(safeMessage('Created '+created.length+' channel(s) and '+createdCategories.length+' category/categories.\n'+counts+
    (errors.length?'\nSkipped/stopped: '+errors.join('; ').slice(0,900):'')+
    '\nExisting channels, roles, and permissions were untouched. New private areas need owner-approved role access; configure Patchy separately.'));
 }catch(e){
  console.error('Viperz channel setup:',e.message);
  return i.editReply(safeMessage('Channel setup stopped: '+String(e.message).slice(0,400)+'. Created '+created.length+' channel(s) so far. Existing channels were not changed. Rerun /channels preview and /channels setup.'));
 }finally{if(ownsLock)running.delete(g.id);}
}
export function attachChannels(client){client.on('interactionCreate',i=>handleChannels(client,i));}
