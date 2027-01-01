import {PermissionFlagsBits as P} from 'discord.js';
import {isApproved} from './config.js';
import {canManage} from './dashboard-auth.js';
// Read-only inventory. No predefined roles, assignments, verification or role writes.
export const roleCommand={name:'roles',description:'View existing Discord roles without making changes',default_member_permissions:P.Administrator.toString(),options:[{type:1,name:'preview',description:'List the actual roles already present in Viperz Gaming'}]};
const clean=s=>String(s??'').replace(/[\r\n@<>`*_~|]/g,' ').slice(0,100);
export async function handleRoles(client,i){
 if(!i.isChatInputCommand()||i.commandName!==roleCommand.name||!i.inGuild()||!isApproved(i.guildId))return;
 if(!canManage(i))return i.reply({content:'Owner only.',flags:64});
 if(i.options.getSubcommand()!=='preview')return i.reply({content:'Only read-only preview is available. Manage roles directly in Discord.',flags:64});
 await i.deferReply({flags:64});
 try{
  const roles=[...(await i.guild.roles.fetch()).values()].filter(r=>r.id!==i.guild.id).sort((x,y)=>y.position-x.position);
  const lines=roles.map(r=>clean(r.name)+' | '+r.id+(r.managed?' | Discord-managed':'')+(r.permissions.has(P.Administrator)?' | Administrator':''));
  const title='**Existing Viperz roles ('+roles.length+')** — read-only\n';
  if(typeof i.followUp!=='function')return i.editReply(title+(lines.join('\n')||'No roles.'));
  const pages=[];let page=title;
  for(const line of lines){if(page.length+line.length+1>1850){pages.push(page);page='**Existing Viperz roles (continued)**\n';}page+=line+'\n';}
  pages.push(page);
  await i.editReply({content:pages[0],allowedMentions:{parse:[]}});
  for(const more of pages.slice(1))await i.followUp({content:more,flags:64,allowedMentions:{parse:[]}});
 }catch(e){return i.editReply('Could not read roles. No roles were modified.');}
}
export function attachRoles(client){client.on('interactionCreate',i=>handleRoles(client,i));}
