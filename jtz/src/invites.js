import {readFileSync} from 'node:fs';
import {writeFile,rename,unlink} from 'node:fs/promises';
import {resolve} from 'node:path';
import {randomBytes} from 'node:crypto';
import {PermissionFlagsBits as P} from 'discord.js';
import {isApproved,isOwner,personalGuildId} from './config.js';
import {canManage} from './dashboard-auth.js';
import {postPrivateLog} from './logs.js';

const path=resolve(process.cwd(),'.kings-invites.json'),MAX_RECORDS=5000;
const idOk=id=>typeof id==='string'&&/^\d{17,20}$/.test(id);
const countOk=n=>Number.isSafeInteger(n)&&n>=0;
const memberEvents=()=>process.env.JTZ_MEMBER_EVENTS==='true';
let state={guildId:personalGuildId,enabled:false,since:null,records:new Map()},storeError=null;
try{
 const raw=JSON.parse(readFileSync(path,'utf8'));
 if(raw.guildId!==personalGuildId||typeof raw.enabled!=='boolean'||!Array.isArray(raw.records)||raw.records.length>MAX_RECORDS)throw Error('Invalid invite tracking state');
 const records=new Map();
 for(const row of raw.records){
  if(!Array.isArray(row)||row.length!==2||!idOk(row[0])||records.has(row[0])||!row[1]||!(row[1].inviter===null||idOk(row[1].inviter))||typeof row[1].active!=='boolean')throw Error('Invalid invite record');
  records.set(row[0],{inviter:row[1].inviter,active:row[1].active});
 }
 state={guildId:raw.guildId,enabled:raw.enabled,since:countOk(raw.since)?raw.since:null,records};
}catch(e){if(e.code!=='ENOENT'){storeError='Saved invite tracker file could not be read; no data was overwritten.';console.error('Kings invites: '+storeError);}}
async function save(next){
 if(storeError)throw Error(storeError);
 const tmp=path+'.'+randomBytes(8).toString('hex')+'.tmp';
 try{await writeFile(tmp,JSON.stringify({...next,records:[...next.records]})+'\n',{mode:0o600,flag:'wx'});await rename(tmp,path);state=next;}
 finally{await unlink(tmp).catch(()=>{});}
}
let baseline=null,trusted=false,lastIssue=null,serial=Promise.resolve(),pending=new Map(),processing=new Set(),departed=new Set(),timer=null;
const inScope=g=>g&&isApproved(g.id);
const run=fn=>{const work=serial.then(fn);serial=work.catch(e=>{lastIssue='Invite tracker operation failed. Check console and permissions.';console.error('Kings invite tracker:',e.message);});return work;};
async function capture(g){
 const me=await g.members.fetchMe();
 if(!me.permissions.has(P.ManageGuild))throw Error('Bot needs Manage Server (Manage Guild) to fetch invites.');
 const at=Date.now(),invites=await g.invites.fetch({cache:false}),map=new Map();
 for(const inv of invites.values()){
  if(typeof inv.code!=='string'||!countOk(inv.uses))throw Error('Discord did not return invite usage counts.');
  map.set(inv.code,{uses:inv.uses,inviter:idOk(inv.inviter?.id)?inv.inviter.id:null,created:inv.createdTimestamp??null});
 }
 let vanity=null;
 if(g.features?.includes('VANITY_URL')){
  const data=await g.fetchVanityData();
  if(data.code){if(!countOk(data.uses))throw Error('Vanity invite use count is unavailable.');vanity={code:data.code,uses:data.uses};}
 }
 return {at,map,vanity};
}
// Return an inviter only for an unambiguous usage delta matching the entire observed join batch.
// Discord does not send an invite code with a member-join event; missing or ambiguous evidence is not credited.
export function inferReferral(prev,next,joinCount){
 if(!prev||!next||!joinCount)return {inviter:null,matched:false};
 const missing=[...prev.map.keys()].some(code=>!next.map.has(code));
 if(missing)return {inviter:null,matched:false};
 if((prev.vanity?.code??null)!==(next.vanity?.code??null)||(prev.vanity?.uses??0)!==(next.vanity?.uses??0))return {inviter:null,matched:false};
 let total=0,inviter=null,ambiguous=false;
 for(const [code,entry] of next.map){
  const old=prev.map.get(code);
  if(old&&(entry.uses<old.uses||entry.inviter!==old.inviter))return {inviter:null,matched:false};
  const delta=entry.uses-(old?.uses??0);
  if(delta===0)continue;
  if(!old&&(!countOk(entry.created)||entry.created<prev.at))return {inviter:null,matched:false};
  total+=delta;
  if(!idOk(entry.inviter)||inviter&&inviter!==entry.inviter)ambiguous=true;
  if(!inviter)inviter=entry.inviter;
 }
 return {inviter:!ambiguous&&total===joinCount?inviter:null,matched:total===joinCount};
}
function leaderboard(){
 const totals=new Map();
 for(const row of state.records.values()){
  if(!row.inviter)continue;
  const n=totals.get(row.inviter)||{id:row.inviter,total:0,active:0};
  n.total++;if(row.active)n.active++;totals.set(row.inviter,n);
 }
 return [...totals.values()].sort((a,b)=>b.total-a.total||b.active-a.active||a.id.localeCompare(b.id));
}
export function inviteTrackerSummary(){
 const rows=leaderboard(),credited=rows.reduce((sum,r)=>sum+r.total,0);
 return {enabled:state.enabled,ready:!!baseline&&memberEvents()&&!storeError,credited,unknown:state.records.size-credited,observed:state.records.size,active:rows.reduce((sum,r)=>sum+r.active,0),error:storeError||lastIssue};
}
const label=(g,id)=>String(g.members.cache.get(id)?.displayName??g.members.cache.get(id)?.user?.username??id).replace(/[\r\n@<>*_`~|\[\]]/g,'').slice(0,28);
const help='Attribution starts after enabling. Ambiguous/vanity/expired invites and offline joins cannot be recovered. Unique members count once; active counts use observed joins/leaves.';
const status=()=>{
 const s=inviteTrackerSummary();
 return '**Invite Tracker**\nTracking: '+(s.enabled?(s.ready?'enabled':'enabled but waiting for invite baseline'):'disabled')+'\nServer Members Intent: '+(memberEvents()?'requested by bot':'OFF; enable in Discord Developer Portal and set JTZ_MEMBER_EVENTS=true on host')+'\nDistinct joins observed: '+s.observed+'\nAssigned referrals: '+s.credited+'\nUnattributed joins: '+s.unknown+'\nActive attributed referrals (last observed): '+s.active+(s.error?'\nIssue: '+s.error:'')+'\n'+help;
};
function board(g){
 const rows=leaderboard().slice(0,20);
 return '**Invite leaderboard — unique referrals**\n'+(rows.length?rows.map((r,i)=>(i+1)+'. '+label(g,r.id)+' ('+r.id+'): '+r.total+' total / '+r.active+' active').join('\n'):'No attributed invites yet.')+'\n'+help;
}
async function start(g){
 if(!inScope(g)||!state.enabled||storeError)return;
 if(!memberEvents()){baseline=null;trusted=false;lastIssue='Enable Server Members Intent and JTZ_MEMBER_EVENTS=true, then restart.';return;}
 try{baseline=await capture(g);trusted=true;lastIssue=null;}catch(e){baseline=null;trusted=false;lastIssue=e.message;console.warn('Kings invite baseline:',e.message);}
}
const schedule=()=>{
 if(timer||!pending.size)return;
 timer=setTimeout(()=>{timer=null;void run(flush).catch(()=>{});},900);timer.unref?.();
};
async function flush(){
 if(!pending.size)return;
 const batch=[...pending.values()];pending.clear();processing=new Set(batch.map(x=>x.id));
 try{
  if(!state.enabled||!memberEvents()||storeError)return;
  const g=batch[0].guild;
  if(!inScope(g))return;
  let result={inviter:null,matched:false};
  try{
   const next=await capture(g);
   const overlap=pending.size>0;
   result=inferReferral(baseline,next,batch.length);
   if(!trusted||overlap)result.inviter=null;
   trusted=!overlap&&(!baseline||result.matched);
   baseline=next;lastIssue=null;
  }catch(e){baseline=null;trusted=false;lastIssue=e.message;}
  const records=new Map(state.records),credited=[];
  for(const m of batch){
   const known=records.get(m.id),active=!departed.has(m.id);
   if(known){records.set(m.id,{...known,active});continue;}
   if(records.size>=MAX_RECORDS){lastIssue='Tracking record limit reached; new joins are not credited.';continue;}
   const inviter=result.inviter&&result.inviter!==m.id?result.inviter:null;
   records.set(m.id,{inviter,active});
   if(inviter)credited.push({id:m.id,inviter});
  }
  await save({...state,records});
  if(credited.length)await postPrivateLog(g,'activity','**↗ Invite referrals attributed**\n'+credited.slice(0,15).map(x=>'<@'+x.id+'> joined via invite from <@'+x.inviter+'>').join('\n')+(credited.length>15?'\n'+(credited.length-15)+' additional referrals.':'')+'\nAttribution inferred from matching Discord invite use counts.');
 }finally{
  for(const m of batch)if(!pending.has(m.id))departed.delete(m.id);
  processing.clear();schedule();
 }
}
export const inviteCommand={name:'jtz-invites',description:'Manage Kings Gaming invite and referral tracking',default_member_permissions:P.Administrator.toString(),options:[
 {type:1,name:'status',description:'Check invite tracker and prerequisites'},
 {type:1,name:'enable',description:'Begin tracking future joins without changing roles or channels'},
 {type:1,name:'disable',description:'Pause tracking; keep saved referral counts'},
 {type:1,name:'leaderboard',description:'Show private invite leaderboard'}
]};
export const memberInviteCommand={name:'kings-invites',description:'View your own Kings Gaming invite referral count privately'};
export async function handleInvites(client,i){
 if(!i.isChatInputCommand()||!['jtz-invites','kings-invites'].includes(i.commandName)||!i.inGuild()||!isApproved(i.guildId))return;
 const own=i.commandName==='kings-invites';
 if(!own&&!canManage(i))return i.reply({content:'Owner only.',flags:64});
 await i.deferReply({flags:64});
 if(own){
  const r=leaderboard().find(x=>x.id===i.user.id)||{total:0,active:0};
  return i.editReply('**Your Kings Gaming invites**\nTotal attributed members: '+r.total+'\nActive referrals (last observed): '+r.active+'\n'+help);
 }
 const action=i.options.getSubcommand();
 if(action==='status')return i.editReply(status());
 if(action==='leaderboard')return i.editReply(board(i.guild));
 if(!isOwner(i.user.id)||!i.memberPermissions?.has(P.Administrator))return i.editReply('Only the original owner may enable or disable tracking.');
 try{
  await run(async()=>{
   if(action==='enable'){
    if(storeError)throw Error(storeError);
    if(!memberEvents())throw Error('Enable Server Members Intent and set JTZ_MEMBER_EVENTS=true in Bot-Hosting, then restart.');
    if(state.enabled&&baseline)return;
    const next=await capture(i.guild);
    await save({...state,enabled:true,since:state.since??Date.now()});
    baseline=next;trusted=true;lastIssue=null;
   }else if(action==='disable'){
    await save({...state,enabled:false});
    baseline=null;trusted=false;lastIssue=null;pending.clear();departed.clear();if(timer){clearTimeout(timer);timer=null;}
   }else throw Error('Unknown invite tracker action.');
  });
  return i.editReply(status());
 }catch(e){return i.editReply('Invite Tracker: '+e.message);}
}
export function attachInvites(client){
 client.once('clientReady',()=>{const g=client.guilds.cache.find(inScope);if(g)void run(()=>start(g)).catch(()=>{});});
 client.on('guildCreate',g=>{if(inScope(g))void run(()=>start(g)).catch(()=>{});});
 client.on('guildMemberAdd',m=>{
  if(!inScope(m.guild)||!state.enabled||!memberEvents()||m.user?.bot||!idOk(m.id))return;
  departed.delete(m.id);pending.set(m.id,{id:m.id,guild:m.guild});schedule();
 });
 client.on('guildMemberRemove',m=>{
  if(!inScope(m.guild)||!state.enabled||!memberEvents()||!idOk(m.id))return;
  if(pending.has(m.id)||processing.has(m.id))departed.add(m.id);
  void run(async()=>{const row=state.records.get(m.id);if(!state.enabled||!row?.active)return;const records=new Map(state.records);records.set(m.id,{...row,active:false});await save({...state,records});}).catch(()=>{});
 });
 client.on('interactionCreate',i=>handleInvites(client,i));
}
