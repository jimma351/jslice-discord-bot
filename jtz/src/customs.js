import {isOwner,isApproved} from './config.js';
import {ChannelType,PermissionFlagsBits as P} from 'discord.js';
const catalog={
 "mlos-mech-shops": [
  "farm-shop",
  "big-paleto-mechanic",
  "medium-paleto-mechanic",
  "small-paleto-mech-shop",
  "big-grape-seed-mechanic",
  "small-grape-seed-mechanic",
  "medium-grape-seed-mechanic",
  "big-sandy-mechanic-shop",
  "la-fuente-blanca-mech-shop",
  "napa-auto-parts",
  "sandy-barndaminium"
 ],
 "tos": [
  "2door-300-heliphant",
  "demonram-4door",
  "demonram-2-door"
 ],
 "bikes": [
  "gcsofttail",
  "gcbagger"
 ],
 "6x6-10x10": [
  "trx",
  "gladiator",
  "3500-dually"
 ],
 "audi": [
  "audi-rst"
 ],
 "atv-golfcart": [
  "golfcart-lifted"
 ],
 "bmw": [
  "m4gts",
  "1995-bmw-m5"
 ],
 "cadi": [
  "ct5",
  "ats"
 ],
 "chevy-cars": [
  "80-elco",
  "21-ss-camaro",
  "monte-carlo",
  "ss-intimidator",
  "1990-irocz",
  "64-impala",
  "ss-monte-carlo-intimidator",
  "18-impala-ss",
  "55-belair",
  "55-nomad"
 ],
 "chevy-trucks": [
  "lifted-78",
  "2011-duramax-2500",
  "trail-blazer",
  "widebody-gucci-tahoe",
  "98-454",
  "78c10-step",
  "78c10-tonka-edition",
  "chevy-widebody",
  "98-obs-silv",
  "gmc-jimmy",
  "obs-stepside-lifted",
  "78-k30-4door",
  "slammed-98-s10",
  "14silv-slammed",
  "g78slamd",
  "65-c10",
  "21-4door"
 ],
 "dodge-cars": [
  "punisher-challanger",
  "70-cuda-retromod",
  "20-daytona",
  "08-magnum",
  "68-dart",
  "catkiller"
 ],
 "dodge-truck": [
  "99-dually",
  "24k-gold",
  "66w200-hunters-special",
  "426-ghoul-ram",
  "trx-muddtruck",
  "megacab-monster-dually",
  "goldschool",
  "gators-66",
  "gramflat",
  "17-powerwagon",
  "g99cum",
  "single-cab-trx",
  "gc24k4d",
  "79-ram-charger",
  "2nd-gen-4door"
 ],
 "donk": [
  "hummer-ev-donk",
  "75-cadi",
  "72impala",
  "72-fleetwood"
 ],
 "ferrari": [
  "g288"
 ],
 "ford-cars": [
  "91-cobra",
  "2000-cobra-r",
  "67-gt500-wide",
  "drift-stang",
  "94-cobra"
 ],
 "ford-trucks": [
  "22bronco",
  "f150-4x4-henessey",
  "ford-f350",
  "71-f100-sema-build",
  "bronco-raptor-lifted",
  "f650",
  "ford-f-800s",
  "lightning",
  "king-ranch",
  "23-raptor"
 ],
 "jeep": [
  "18-wrangler",
  "monster-glad",
  "trackhawk-wb"
 ],
 "lambo": [
  "miura"
 ],
 "mercedes": [
  "mercedes-yachting",
  "amg-hammer"
 ],
 "mercury": [
  "cyclone"
 ],
 "nissan": [
  "r35",
  "slammed-frontier"
 ],
 "oldsmobile": [
  "442"
 ],
 "pontiac": [
  "68-firebird-revamp",
  "79-transam"
 ],
 "semi": [
  "blue-lagoon"
 ],
 "studabaker": [
  "64-champ-flatbed"
 ],
 "toyota": [
  "r35-tacoma",
  "lifted-trd"
 ],
 "utility-trucks": [
  "78k30-towtruck-slammed",
  "c50-service-truck",
  "78c10-off-road-tow-truck",
  "monstertow"
 ]
};

const excluded=new Set(['mlos-mech-shops','bikes','atv-golfcart']);
const groups=Object.keys(catalog).filter(n=>!excluded.has(n));
const tagFor={
 tos:'TOS', '6x6-10x10':'6x6 / 10x10', audi:'Audi',bmw:'BMW',cadi:'Cadillac',
 'chevy-cars':'Chevrolet','chevy-trucks':'Chevrolet','dodge-cars':'Dodge / Ram','dodge-truck':'Dodge / Ram',
 donk:'Donk',ferrari:'Ferrari / Lambo',lambo:'Ferrari / Lambo','ford-cars':'Ford','ford-trucks':'Ford',
 jeep:'Jeep',mercedes:'Mercedes',mercury:'Classic American',oldsmobile:'Classic American',pontiac:'Pontiac',
 studabaker:'Classic American',nissan:'Nissan',toyota:'Toyota',semi:'Semi / Utility','utility-trucks':'Semi / Utility'
};
const entries=groups.flatMap(group=>catalog[group].map(name=>({group,name,tag:tagFor[group]})));
const tags=[...new Set(entries.map(e=>e.tag))];
if(tags.length>20||tags.some(t=>!t||t.length>20)||new Set(entries.map(e=>e.name)).size!==entries.length)throw Error('Invalid consolidated catalog tags or duplicate listing names.');
const CATEGORY='🔧 JIMBO CUSTOMS',FORUM='jimbo-custom-cars-trucks',ARCHIVE='📦 JIMBO CARS & TRUCKS ARCHIVE';
const BATCH=24,running=new Set();
const find=(g,name,type,parentId)=>g.channels.cache.find(c=>c.type===type&&c.name===name&&(parentId===undefined||c.parentId===parentId));
const overwrites=c=>[...c.permissionOverwrites.cache.values()].map(o=>({id:o.id,type:o.type,allow:o.allow.bitfield.toString(),deny:o.deny.bitfield.toString()})).sort((a,b)=>a.id.localeCompare(b.id));
const samePerms=(a,b)=>JSON.stringify(overwrites(a))===JSON.stringify(overwrites(b));
async function postsOf(forum){
 const byName=new Map();
 const active=await forum.threads.fetchActive();
 for(const t of active.threads.values())if(t.parentId===forum.id)byName.set(t.name,t);
 let before;
 for(let page=0;page<20;page++){
  const result=await forum.threads.fetchArchived({limit:100,...(before?{before}:{})});
  for(const t of result.threads.values())if(t.parentId===forum.id)byName.set(t.name,t);
  if(!result.hasMore)return byName;
  const times=[...result.threads.values()].map(t=>t.archiveTimestamp).filter(t=>Number.isFinite(t));
  if(!times.length)throw Error('Could not paginate archived listings.');
  const next=Math.min(...times);if(before&&next>=before.getTime())throw Error('Archived lookup did not advance.');
  before=new Date(next);
 }
 throw Error('Archived lookup exceeded safe page limit; no duplicates will be created.');
}
export const customsCommand={name:'jtz-customs',description:'Manage the Jimbo Customs cars and trucks catalog',default_member_permissions:P.Administrator.toString(),options:[
 {type:1,name:'preview',description:'Preview the single tagged cars and trucks forum'},
 {type:1,name:'apply',description:'Create or continue the combined cars and trucks catalog'},
 {type:1,name:'archive-legacy',description:'Move old car and truck forums into an archive after import'}
]};
export function attachCustoms(client){client.on('interactionCreate',i=>handleCustoms(client,i));}
export async function handleCustoms(client,i){
 if(!i.isChatInputCommand()||i.commandName!=='jtz-customs')return;
 if(!i.inGuild()||!isApproved(i.guildId)||!isOwner(i.user.id)||!i.memberPermissions?.has(P.Administrator))return i.reply({content:'Kings Gaming owner only, on the approved server.',flags:64});
 if(running.has(i.guildId))return i.reply({content:'A Jimbo Customs action is running. Wait for the batch to finish.',flags:64});
 running.add(i.guildId);await i.deferReply({flags:64});
 try{
  const g=i.guild,action=i.options.getSubcommand();
  await g.channels.fetch();
  const category=find(g,CATEGORY,ChannelType.GuildCategory);
  if(!category)throw Error('Jimbo Customs category missing. No other category will be modified.');
  let forum=find(g,FORUM,ChannelType.GuildForum,category.id);
  const legacy=groups.map(n=>find(g,n,ChannelType.GuildForum,category.id)).filter(Boolean);
  let existing=forum?await postsOf(forum):new Map();
  const missing=entries.filter(e=>!existing.has(e.name));
  if(action==='preview')return i.editReply('**Jimbo Customs — cars and trucks**\nOne forum: #'+FORUM+'\n'+entries.length+' car/truck listings, '+tags.length+' tags, '+missing.length+' missing.\n'+legacy.length+' old car/truck forums remain in the original category.\nTags: '+tags.join(', ')+'\nMLOs, bikes, ATVs, support and voice channels stay separate. No changes made.');
  const me=await g.members.fetchMe();
  if(!me.permissions.has(P.ManageChannels))throw Error('Bot needs Manage Channels.');
  if(action==='archive-legacy'){
   if(!forum||missing.length)throw Error('Finish the combined catalog first; '+missing.length+' listings are still missing.');
   if(!legacy.length)return i.editReply('No old car/truck forums remain in the original category.');
   let archive=find(g,ARCHIVE,ChannelType.GuildCategory);
   if(!archive)archive=await g.channels.create({name:ARCHIVE,type:ChannelType.GuildCategory,permissionOverwrites:overwrites(category).map(o=>({...o,allow:BigInt(o.allow),deny:BigInt(o.deny)})),reason:'Jimbo Customs legacy car/truck forum archive'});
   if(!samePerms(category,archive))throw Error('Archive permissions differ from original category; review them before moving forums.');
   let moved=0;
   for(const ch of legacy){
    const original=JSON.stringify(overwrites(ch));
    const result=await ch.setParent(archive.id,{lockPermissions:false,reason:'Archive legacy car/truck forums without deleting posts'});
    if(JSON.stringify(overwrites(result))!==original)throw Error('Permissions differed after moving '+ch.name+'; stop and review.');
    moved++;
   }
   return i.editReply('Moved '+moved+' old car/truck forums to **'+ARCHIVE+'**. Their messages and posts remain intact. Collapse the category to keep the sidebar clean.');
  }
  if(!forum){
   if(g.channels.cache.some(c=>c.parentId===category.id&&c.name===FORUM))throw Error('A channel with the catalog name exists but is not a forum.');
   forum=await g.channels.create({name:FORUM,type:ChannelType.GuildForum,parent:category.id,topic:'Jimbo Customs cars and trucks. Filter by manufacturer or vehicle type.',availableTags:tags.map(name=>({name,moderated:false})),defaultForumLayout:2,reason:'Create the combined Jimbo Customs cars and trucks catalog'});
  }
  if(!samePerms(category,forum))throw Error('Combined forum permissions differ from its category. Review them before importing.');
  const permissions=forum.permissionsFor(me);
  if(!permissions?.has([P.ViewChannel,P.SendMessages,P.ReadMessageHistory]))throw Error('Bot needs View Channel, Send Messages and Read Message History in the forum.');
  const tagIds=new Map(forum.availableTags.map(t=>[t.name,t.id]));
  if(tags.some(t=>!tagIds.has(t)))throw Error('Combined forum is missing one or more catalog tags. No posts created.');
  let created=0;const errors=[],oldCache=new Map();
  for(const e of missing.slice(0,BATCH)){
   // Recreate the known catalog listing; never copy users' private messages or attachments.
   // Link to the original discussion only when forum permission overwrites match.
   let original;
   const source=legacy.find(ch=>ch.name===e.group);
   if(source&&samePerms(source,forum)){
    if(!oldCache.has(source.id)){try{oldCache.set(source.id,await postsOf(source));}catch{oldCache.set(source.id,new Map());}}
    original=oldCache.get(source.id).get(e.name);
   }
   try{
    const content='**'+e.name+'**\nCategory: '+e.group+'\nJimbo Customs vehicle listing. Add vehicle photos, details and discussion here.'+(original?'\nOriginal listing / discussion: https://discord.com/channels/'+g.id+'/'+original.id:'');
    await forum.threads.create({name:e.name,appliedTags:[tagIds.get(e.tag)],message:{content,allowedMentions:{parse:[]}},reason:'Combined Jimbo Customs car and truck catalog'});
    created++;
   }catch(err){errors.push(e.name+': '+err.message);}
  }
  const verified=await postsOf(forum),remaining=entries.filter(e=>!verified.has(e.name)).length;
  return i.editReply('**Jimbo Customs — '+forum.toString()+'**\n'+created+' new listings, '+(entries.length-remaining)+' / '+entries.length+' verified.'+(errors.length?'\nErrors: '+errors.slice(0,3).join(' | '):'')+(remaining?'\nRun /jtz-customs apply again to continue.':'\nCatalog complete. Review it, then run /jtz-customs archive-legacy to move the old car/truck forums without deleting posts.')+'\nBikes, ATVs, MLOs and other channels unchanged.');
 }catch(e){console.error('Kings Gaming Customs:',e.message);await i.editReply('Jimbo Customs stopped: '+e.message+'. Existing posts are preserved.').catch(()=>{});}
 finally{running.delete(i.guildId);}
}
