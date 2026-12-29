import {createServer} from 'node:http';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {PermissionFlagsBits as P} from 'discord.js';
import {isApproved,isOwner,ownerId} from './config.js';
import {handleRoles,findRoleMatches,gameChoices} from './king-roles.js';
import {handleVerification} from './verification.js';
import {handleLogs,findPrivateLog} from './logs.js';
import {handleCustoms} from './customs.js';
import {handleTickets} from './tickets.js';

const COOKIE='__Host-kings_session', SESSION_MS=30*60_000, CODE_MS=2*60_000;
const random=()=>randomBytes(24).toString('hex');
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&/^[0-9a-f]{48}$/.test(a)&&/^[0-9a-f]{48}$/.test(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const config=()=>{
 try{const url=new URL(process.env.KINGS_DASHBOARD_URL||'');const port=Number(process.env.SERVER_PORT);
  if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash||!Number.isInteger(port)||port<1||port>65535)return null;
  return {origin:url.origin,host:url.host,port};
 }catch{return null;}
};
const actions={
 'roles-preview':{cmd:'jtz-roles',sub:'preview',fn:handleRoles,label:'Preview roles'},
 'roles-apply':{cmd:'jtz-roles',sub:'apply',fn:handleRoles,label:'Add missing roles',write:true},
 'verify-setup':{cmd:'jtz-verify',sub:'setup',fn:handleVerification,label:'Create verification channel',write:true},
 'verify-panel':{cmd:'jtz-verify',sub:'panel',fn:handleVerification,label:'Post in selected channel',write:true,channel:true},
 'logs-status':{cmd:'jtz-logs',sub:'status',fn:handleLogs,label:'Check logging status'},
 'logs-setup':{cmd:'jtz-logs',sub:'setup',fn:handleLogs,label:'Create private log channels',write:true},
 'tickets-status':{cmd:'jtz-tickets',sub:'status',fn:handleTickets,label:'Check ticket routing'},
 'tickets-panel':{cmd:'jtz-tickets',sub:'panel',fn:handleTickets,label:'Post support panel',write:true},
 'customs-preview':{cmd:'jtz-customs',sub:'preview',fn:handleCustoms,label:'Preview catalog'},
 'customs-apply':{cmd:'jtz-customs',sub:'apply',fn:handleCustoms,label:'Import next catalog batch',write:true},
 'customs-archive':{cmd:'jtz-customs',sub:'archive-legacy',fn:handleCustoms,label:'Archive old car & truck forums',write:true}
};
const css=':root{color-scheme:dark;--bg:#0c111b;--panel:#151c2b;--line:#293449;--muted:#a6b3ca;--gold:#e6b962;--cyan:#55d4dc}*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at top right,#233147 0,transparent 45%),var(--bg);color:#edf2fa;font:15px system-ui,sans-serif}main{max-width:1160px;margin:auto;padding:24px}header{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;border-bottom:1px solid var(--line);padding-bottom:18px}.brand{font-size:12px;letter-spacing:.16em;color:var(--gold);font-weight:750}h1{font-size:clamp(28px,5vw,42px);margin:8px 0}h2{font-size:20px;margin:0 0 10px}p{line-height:1.5;color:var(--muted)}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:16px;margin:18px 0}.card,.notice{border:1px solid var(--line);border-radius:16px;padding:20px;background:var(--panel);box-shadow:0 8px 20px #0002}.stats{display:flex;gap:12px;flex-wrap:wrap;margin:24px 0}.stat{flex:1;min-width:120px;background:#121a28;border:1px solid var(--line);border-radius:12px;padding:14px}.stat strong{display:block;font-size:22px;margin-top:6px;color:var(--cyan)}small,label{color:var(--muted)}button,input,select{font:inherit;border-radius:9px;border:1px solid var(--line);padding:11px 13px}button{cursor:pointer;background:#25334a;color:#edf2fa;font-weight:650}button:hover{background:#334764}button.primary{background:#e6b962;color:#171a23;border-color:#e6b962}form.action{display:grid;gap:8px;margin:12px 0}input[type=text],select{width:100%;background:#0b111b;color:inherit}input[type=checkbox]{accent-color:var(--gold)}.badge{color:var(--cyan);font-size:12px;letter-spacing:.08em;font-weight:bold}.notice{border-color:#5c5439;margin:16px 0;white-space:pre-wrap;overflow-wrap:anywhere;color:#f2dfae}.login{max-width:460px;margin:12vh auto}.login form{display:grid;gap:12px}.footer{color:var(--muted);font-size:12px;margin-top:30px}a{color:var(--cyan)}@media(max-width:480px){main{padding:16px}.card{padding:16px}}';
const layout=(title,body)=>'<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+esc(title)+' | Kings Gaming</title><style>'+css+'</style><body><main>'+body+'</main></body></html>';
const login=(error='')=>layout('Owner sign in','<section class="card login"><div class="brand">♛ FORGOTTEN KINGS GAMING</div><h1>Command Center</h1><p>Owner access only. Run <b>/kings-dashboard</b> in your Discord server to generate a private, one-time login code. It expires in two minutes.</p>'+(error?'<p class="notice">'+esc(error)+'</p>':'')+'<form method="post" action="/login"><label for="code">One-time code</label><input id="code" name="code" type="text" maxlength="48" autocomplete="off" autocapitalize="off" spellcheck="false" required><button class="primary">Sign in to Kings Gaming</button></form><p class="footer">Never enter your Discord password or bot token here.</p></section>');
const btn=(action,csrf,channels=[])=>{
 const a=actions[action];
 const select=a.channel?'<label>Choose existing text channel<select name="channel" required><option value="">Select channel</option>'+channels.map(c=>'<option value="'+esc(c.id)+'">#'+esc(c.name)+'</option>').join('')+'</select></label>':'';
 return '<form class="action" method="post" action="/action"><input type="hidden" name="csrf" value="'+esc(csrf)+'"><input type="hidden" name="action" value="'+esc(action)+'">'+select+(a.write?'<label><input type="checkbox" name="confirm" value="yes" required> Confirm this specific action</label>':'')+'<button class="'+(a.write?'primary':'')+'">'+esc(a.label)+'</button></form>';
};
const card=(title,info,controls)=>'<section class="card"><h2>'+esc(title)+'</h2><p>'+esc(info)+'</p>'+controls+'</section>';
const dashboard=(g,session,result='')=>{
 const csrf=session.csrf, channels=[...g.channels.cache.values()].filter(c=>c.type===0).sort((a,b)=>a.name.localeCompare(b.name));
 const n=gameChoices.filter(name=>findRoleMatches(g,name).size===1).length;
 const a=findPrivateLog(g,'activity'), l=findPrivateLog(g,'leave');
 return layout('Admin dashboard','<header><div><div class="brand">♛ FORGOTTEN KINGS GAMING</div><h1>Command Center</h1><div class="badge">● CONNECTED · OWNER</div></div><form method="post" action="/logout"><input type="hidden" name="csrf" value="'+esc(csrf)+'"><button>Sign out</button></form></header><div class="stats"><div class="stat"><small>Server</small><strong>'+esc(g.name)+'</strong></div><div class="stat"><small>Members</small><strong>'+esc(g.memberCount??'—')+'</strong></div><div class="stat"><small>Game roles</small><strong>'+n+'/6</strong></div><div class="stat"><small>Private logs</small><strong>'+(Number(!!a)+Number(!!l))+'/2</strong></div></div>'+(result?'<div class="notice" role="status">'+esc(result)+'</div>':'')+'<div class="grid">'+
 card('🎮 Roles & Games','Create missing roles from your approved list, without altering your channel permissions. Members choose games in the Player Hub.',btn('roles-preview',csrf)+btn('roles-apply',csrf))+
 card('🛡️ Verification','Create the number-challenge channel, or post the challenge in an existing channel.',btn('verify-setup',csrf)+btn('verify-panel',csrf,channels))+
 card('📋 Activity & Security','Private moderation, mention and member-departure logs. No automatic punishment.',btn('logs-status',csrf)+btn('logs-setup',csrf))+
 card('🎫 Tickets','Review department access and publish the private support ticket panel.',btn('tickets-status',csrf)+btn('tickets-panel',csrf))+
 card('🚘 Jimbo Customs','Manage the 99-listing combined car and truck forum. Archiving preserves old posts.',btn('customs-preview',csrf)+btn('customs-apply',csrf)+btn('customs-archive',csrf))+
 card('👑 Gaming Hub','Members use /jtz-hub inside Discord. Post a launch panel with /jtzv2-panel. Player Bio and live game stats require separate connections.','<p><b>Next modules:</b> levels, rank rewards, moderation tools, customizable commands, event and stream alerts. Not enabled yet.</p>')+
 '</div><p class="footer">Kings Gaming · Your existing Discord layout stays intact. This panel performs only the specific actions you confirm. No bot tokens or member messages are exposed.</p>');
};
const response=(res,status,body,headers={})=>{
 res.writeHead(status,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'same-origin','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none' ",...headers});res.end(body);
};
const sessionCookie=(id,age)=>COOKIE+'='+id+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+age;
const cookieOf=req=>(req.headers.cookie||'').split(';').map(v=>v.trim()).find(v=>v.startsWith(COOKIE+'='))?.slice(COOKIE.length+1)||'';
const readForm=async req=>{
 if(!String(req.headers['content-type']||'').startsWith('application/x-www-form-urlencoded'))throw Error('Unsupported form.');
 let size=0,parts=[];for await(const part of req){size+=part.length;if(size>4096)throw Error('Form too large.');parts.push(part);}
 return new URLSearchParams(Buffer.concat(parts).toString('utf8'));
};
export const dashboardCommand={name:'kings-dashboard',description:'Owner-only browser dashboard sign-in',default_member_permissions:P.Administrator.toString()};
export function attachDashboard(client){
 const env=config();let issued=null,session=null,serverReady=false,busy=false,attemptWindow=0,attempts=0;
 const guild=()=>client.guilds.cache.find(g=>isApproved(g.id));
 const owner=async g=>{const m=await g.members.fetch({user:ownerId,force:true});return m?.permissions.has(P.Administrator)?m:null;};
 client.on('interactionCreate',async i=>{
  if(!i.isChatInputCommand()||i.commandName!=='kings-dashboard')return;
  if(!i.inGuild()||!isApproved(i.guildId)||!isOwner(i.user.id)||!i.memberPermissions?.has(P.Administrator))return i.reply({content:'Owner only.',flags:64});
  if(!env||!serverReady)return i.reply({content:'Dashboard is not active. Activate Bot-Hosting Domains, set KINGS_DASHBOARD_URL to your HTTPS origin, and restart the bot.',flags:64});
  issued={code:random(),expires:Date.now()+CODE_MS};
  return i.reply({content:'**Kings Gaming dashboard**\nOpen '+env.origin+'\nPaste this one-time code on the sign-in page: `'+issued.code+'`\nExpires in 2 minutes. Keep it private; never share your bot token.',flags:64,allowedMentions:{parse:[]}});
 });
 if(!env)return;
 const server=createServer({maxHeaderSize:8192,requestTimeout:120000},async(req,res)=>{
  try{
   if(req.headers.host!==env.host)return response(res,421,'Invalid host.');
   const url=new URL(req.url,env.origin);if(url.origin!==env.origin||url.search)return response(res,400,'Invalid request.');
   const now=Date.now(),g=guild();
   if(req.method==='GET'&&url.pathname==='/'){
    if(!session||session.expires<=now||!same(cookieOf(req),session.id))return response(res,200,login());
    if(!g||!await owner(g))return response(res,503,login('Owner account or bot connection is unavailable.'));
    return response(res,200,dashboard(g,session));
   }
   if(req.method!=='POST'||!['/login','/logout','/action'].includes(url.pathname))return response(res,404,'Not found.');
   if(req.headers.origin!==env.origin)return response(res,403,layout('Sign-in request rejected','<section class="card login"><h1>Open a fresh page</h1><p>This form did not originate from the configured HTTPS dashboard. Open the dashboard again, then get a fresh one-time code from Discord.</p><p><a href="/">Return to dashboard</a></p></section>'));
   const form=await readForm(req);
   if(url.pathname==='/login'){
    if(now-attemptWindow>60000){attemptWindow=now;attempts=0;}
    if(++attempts>20)return response(res,429,login('Too many attempts. Try again in a minute.'));
    if(!issued||issued.expires<=now||!same(form.get('code')?.trim(),issued.code))return response(res,403,login('Invalid or expired code. Run /kings-dashboard for a fresh code.'));
    // Consume synchronously before awaiting Discord to prevent replay.
    issued=null;
    if(!g||!await owner(g))return response(res,503,login('Owner account or bot connection is unavailable.'));
    session={id:random(),csrf:random(),expires:Date.now()+SESSION_MS};
    return response(res,303,'Redirecting…',{'Set-Cookie':sessionCookie(session.id,SESSION_MS/1000),Location:'/'});
   }
   if(!session||session.expires<=now||!same(cookieOf(req),session.id)||!same(form.get('csrf'),session.csrf))return response(res,403,login('Session expired. Sign in again.'));
   if(url.pathname==='/logout'){session=null;return response(res,303,'Signed out.',{'Set-Cookie':sessionCookie('',0),Location:'/'});}
   const act=Object.hasOwn(actions,form.get('action'))?actions[form.get('action')]:null;
   if(!act||(act.write&&form.get('confirm')!=='yes'))return response(res,400,'Confirm an available action.');
   if(!g)return response(res,503,'Bot is disconnected.');
   const member=await owner(g);if(!member)return response(res,403,'Owner access required.');
   if(busy)return response(res,409,dashboard(g,session,'Another dashboard action is running. Try again shortly.'));
   busy=true;
   try{
    let channel=null;
    if(act.channel){await g.channels.fetch();channel=g.channels.cache.get(form.get('channel'));if(!channel||channel.type!==0)return response(res,400,'Select a valid text channel.');}
    let result='Action completed.';
    const reply=async v=>{result=typeof v==='string'?v:String(v?.content||'Action completed.');};
    // Use the same validated command handlers; never dispatch arbitrary commands or accept arbitrary guild IDs.
    const i={guild:g,guildId:g.id,user:{id:ownerId},memberPermissions:member.permissions,channel,commandName:act.cmd,options:{getSubcommand:()=>act.sub},inGuild:()=>true,isChatInputCommand:()=>true,isButton:()=>false,isStringSelectMenu:()=>false,isModalSubmit:()=>false,deferred:false,replied:false,deferReply:async()=>{i.deferred=true;},reply,editReply:reply};
    await act.fn(client,i);
    return response(res,200,dashboard(g,session,result));
   }finally{busy=false;}
  }catch(e){console.error('Kings dashboard request failed:',e.message);if(!res.headersSent)response(res,500,'Request failed. Check the bot console.');else res.end();}
 });
 server.on('error',e=>{serverReady=false;console.error('Kings dashboard unavailable:',e.message);});
 server.listen(env.port,'0.0.0.0',()=>{serverReady=true;console.log('Kings Gaming dashboard listening on configured primary port.');});
}
