import {PermissionFlagsBits as P} from 'discord.js';
import {isApproved,isOwner} from './config.js';
// Only the authenticated server-side dashboard bridge can mark an interaction.
// Direct Discord commands retain their existing owner and permission checks.
const active=new WeakSet();
export const delegateActions=new Set([
 'jtz-roles:preview','jtz-roles:apply','jtz-verify:setup','jtz-verify:panel',
 'jtz-logs:status','jtz-logs:setup','jtz-tickets:status','jtz-tickets:panel',
 'jtz-customs:preview','jtz-customs:apply','jtz-customs:archive-legacy',
 'jtz-welcome:setup','jtz-honeypot:preview','jtz-honeypot:setup','jtz-honeypot:disarm','jtzv2-panel:panel','jtz-invites:status','jtz-invites:leaderboard'
]);
export const isDelegatedDashboardAction=i=>active.has(i);
export const canManage=i=>isDelegatedDashboardAction(i)||(isOwner(i.user?.id)&&i.memberPermissions?.has(P.Administrator));
export async function invokeDashboardAction(i,fn){
 if(!i.inGuild()||!isApproved(i.guildId)||!delegateActions.has(i.commandName+':'+i.options.getSubcommand()))throw Error('Dashboard action not authorized.');
 active.add(i);
 try{return await fn();}
 finally{active.delete(i);}
}
