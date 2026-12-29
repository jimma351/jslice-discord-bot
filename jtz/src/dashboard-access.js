import {readFileSync} from 'node:fs';
import {writeFile,rename,unlink} from 'node:fs/promises';
import {resolve} from 'node:path';
import {randomBytes} from 'node:crypto';
import {PermissionFlagsBits as P} from 'discord.js';
import {isApproved,isOwner} from './config.js';
const ROLE='Dashboard Access';
const statePath=resolve(process.cwd(),'.kings-dashboard-access.json');
const validId=id=>typeof id==='string'&&/^\d{17,20}$/.test(id);
let boundRole=null,revision=0;
export const accessRevision=()=>revision;
try{const saved=JSON.parse(readFileSync(statePath,'utf8'));if(isApproved(saved.guildId)&&validId(saved.roleId))boundRole=saved.roleId;}
catch(e){if(e.code!=='ENOENT')console.warn('Kings dashboard role binding unavailable; delegated access disabled.');}
const validRole=(g,r)=>!!r&&r.guild.id===g.id&&r.id!==g.id&&r.name===ROLE&&!r.managed&&r.permissions.bitfield===0n;
async function bind(g,id){
 const tmp=statePath+'.'+randomBytes(8).toString('hex')+'.tmp';
 try{await writeFile(tmp,JSON.stringify({guildId:g.id,roleId:id})+'\n',{mode:0o600,flag:'wx'});await rename(tmp,statePath);boundRole=id;revision++;}
 finally{await unlink(tmp).catch(()=>{});}
}
export async function dashboardMember(g,id){
 if(!g||!isApproved(g.id)||!validId(id))return null;
 try{
  const m=await g.members.fetch({user:id,force:true});
  if(!m||m.user?.bot)return null;
  if(isOwner(id))return m.permissions.has(P.Administrator)?m:null;
  const roleId=boundRole;
  if(!roleId)return null;
  const r=await g.roles.fetch(roleId,{force:true});
  // Recheck binding after async fetch. No name-based role matching; fail closed.
  return roleId===boundRole&&validRole(g,r)&&m.roles.cache.has(roleId)?m:null;
 }catch{return null;}
}
export const accessCommand={name:'kings-dashboard-access',description:'Owner: create or manage the Dashboard Access role',default_member_permissions:P.Administrator.toString(),options:[
 {type:1,name:'setup',description:'Create and authorize the dedicated Dashboard Access role'},
 {type:1,name:'bind',description:'Authorize an existing dedicated role by exact ID',options:[{type:8,name:'role',description:'Dashboard Access role (zero guild permissions)',required:true}]},
 {type:1,name:'status',description:'Check the currently bound role'},
 {type:1,name:'disable',description:'Revoke all delegated dashboard access; keep the Discord role'}
]};
let changing=false;
export function attachDashboardAccess(client){
 client.on('interactionCreate',async i=>{
  if(!i.isChatInputCommand()||i.commandName!==accessCommand.name)return;
  if(!i.inGuild()||!isApproved(i.guildId)||!isOwner(i.user.id)||!i.memberPermissions?.has(P.Administrator))return i.reply({content:'Only the original owner may manage dashboard access.',flags:64});
  await i.deferReply({flags:64});
  if(changing)return i.editReply('Access setup is already running.');
  changing=true;
  try{
   const g=i.guild,action=i.options.getSubcommand();
   if(!await dashboardMember(g,i.user.id))return i.editReply('Owner authorization could not be verified.');
   if(action==='disable'){await bind(g,null);return i.editReply('Delegated dashboard access disabled. The Discord role and its members are unchanged.');}
   await g.roles.fetch();
   const current=boundRole?g.roles.cache.get(boundRole):null;
   if(action==='status')return i.editReply(validRole(g,current)?'Dashboard Access role is bound: <@&'+current.id+'>. Removing the role revokes dashboard access.':'No valid delegated role is bound. Run /kings-dashboard-access setup or bind.');
   let r;
   if(action==='bind'){
    const selected=i.options.getRole('role',true);
    r=await g.roles.fetch(selected.id,{force:true});
    if(!validRole(g,r))throw Error('Choose the exact Dashboard Access role with zero guild permissions (not a managed role).');
    // An explicitly selected role may already have members; owner chooses the exact role.
   }else if(action==='setup'){
    if(validRole(g,current))return i.editReply('Dashboard Access is already set up: <@&'+current.id+'>. Assign it to trusted people in Discord.');
    if(g.roles.cache.some(x=>x.name.toLowerCase()===ROLE.toLowerCase()))throw Error('A matching role already exists. Review its members then use /kings-dashboard-access bind with the exact role.');
    const me=await g.members.fetchMe();
    if(!me.permissions.has(P.ManageRoles))throw Error('Bot needs Manage Roles to create the role.');
    r=await g.roles.create({name:ROLE,permissions:[],mentionable:false,reason:'Owner requested dedicated dashboard access'});
    if(!validRole(g,r))throw Error('Created role could not be validated; no access was granted.');
   }else throw Error('Unknown access command.');
   await bind(g,r.id);
   return i.editReply('Dashboard Access role authorized: <@&'+r.id+'>. Assign only to trusted people. Move it above staff who must not be able to grant it, below the bot role. Members run /kings-dashboard for their own private code. No Administrator permission or private log access was granted.');
  }catch(e){console.error('Kings dashboard access:',e.message);return i.editReply('Access setup stopped: '+e.message+' If a role was created but not bound, use bind after reviewing it.');}
  finally{changing=false;}
 });
}
