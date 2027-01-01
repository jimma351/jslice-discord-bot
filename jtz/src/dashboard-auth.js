import {PermissionFlagsBits as P} from 'discord.js';
import {isApproved,isOwner} from './config.js';
// Only the authenticated server-side dashboard bridge can mark an interaction.
// Direct Discord commands retain their existing owner and permission checks.
const active=new WeakSet();
export const delegateActions=new Set([
 'roles:preview','roles:apply','verify:setup','verify:panel',
 'logs:status','logs:setup','tickets:status','tickets:panel',
 'customs:preview','customs:apply','customs:archive-legacy',
 'welcome:setup','honeypot:preview','honeypot:setup','honeypot:disarm','hub-panel:panel','invite-tracker:status','invite-tracker:leaderboard'
]);
export const isDelegatedDashboardAction=i=>active.has(i);
export const canManage=i=>isDelegatedDashboardAction(i)||(isOwner(i.user?.id)&&i.memberPermissions?.has(P.Administrator));
export async function invokeDashboardAction(i,fn){
 if(!i.inGuild()||!isApproved(i.guildId)||!delegateActions.has(i.commandName+':'+i.options.getSubcommand()))throw Error('Dashboard action not authorized.');
 active.add(i);
 try{return await fn();}
 finally{active.delete(i);}
}
