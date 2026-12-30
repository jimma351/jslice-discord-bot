import {createServer} from 'node:http';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {PermissionFlagsBits as P} from 'discord.js';
import {isApproved,isOwner,ownerId} from './config.js';
import {handleRoles,findRoleMatches,gameChoices} from './king-roles.js';
import {handleVerification} from './verification.js';
import {handleLogs,findPrivateLog,postPrivateLog} from './logs.js';
import {handleInvites,inviteTrackerSummary} from './invites.js';
import {dashboardMember,accessRevision} from './dashboard-access.js';
import {delegateActions,invokeDashboardAction} from './dashboard-auth.js';
import {handleCustoms} from './customs.js';
import {handleTickets} from './tickets.js';
import {handleWelcome} from './welcome.js';
import {handleHoneypot} from './honeypot.js';
import {handleTerminal} from './terminal.js';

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
 'invites-status':{cmd:'jtz-invites',sub:'status',fn:handleInvites,label:'Check invite tracker status'},
 'invites-enable':{cmd:'jtz-invites',sub:'enable',fn:handleInvites,label:'Enable invite tracking',write:true},
 'invites-disable':{cmd:'jtz-invites',sub:'disable',fn:handleInvites,label:'Pause invite tracking',write:true},
 'invites-leaderboard':{cmd:'jtz-invites',sub:'leaderboard',fn:handleInvites,label:'View referral leaderboard'},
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
 'customs-archive':{cmd:'jtz-customs',sub:'archive-legacy',fn:handleCustoms,label:'Archive old car & truck forums',write:true},
 'welcome-setup':{cmd:'jtz-welcome',sub:'setup',fn:handleWelcome,label:'Create welcome channel',write:true},
 'honeypot-preview':{cmd:'jtz-honeypot',sub:'preview',fn:handleHoneypot,label:'Check honeypot status'},
 'honeypot-setup':{cmd:'jtz-honeypot',sub:'setup',fn:handleHoneypot,label:'Set up in test mode',write:true},
 'honeypot-disarm':{cmd:'jtz-honeypot',sub:'disarm',fn:handleHoneypot,label:'Disarm honeypot',write:true},
 'hub-panel':{cmd:'jtzv2-panel',sub:'panel',fn:handleTerminal,label:'Post gaming hub launch panel',write:true,channel:true}
};

const groups=[
 {id:'essentials',label:'Essentials',modules:[
  ['welcome','👋','Welcome & Goodbye','Welcome new members and track departures.','ready',['welcome-setup','logs-status','logs-setup']],
  ['verify','🛡','Verification','Offer a private challenge before members access the gaming hub.','ready',['verify-setup','verify-panel']],
  ['roles','🎭','Game Roles','Add approved roles and let verified players choose their games.','ready',['roles-preview','roles-apply']],
  ['logs','📋','Activity & Security','Audit changes, member joins, voice-channel activity, message history and moderation events.','ready',['logs-status','logs-setup']],
  ['moderation','⚖','Moderator','Manual moderation commands and configurable automatic filters.','planned'],
  ['levels','🏆','Levels & Ranks','Earn XP, unlock ranks, and display a leaderboard.','planned'],
  ['achievements','🏅','Achievements','Celebrate community milestones.','planned'],
  ['starboard','★','Starboards','Highlight messages that community members love.','planned'],
  ['honeypot','🔒','Honeypot Moderator','Check your honeypot or configure it in safe test mode.','ready',['honeypot-preview','honeypot-setup','honeypot-disarm']],
  ['memberweek','👑','Member of the Week','Recognize the community’s most active contributors.','planned']
 ]},
 {id:'management',label:'Server Management',modules:[
  ['tickets','🎫','Ticketing','Set up private department support and review routing.','ready',['tickets-status','tickets-panel']],
  ['automations','⚙','Automations','Configure workflows that respond to Discord events.','planned'],
  ['commands','⌘','Custom Commands','Create your own slash-command responses.','planned'],
  ['invites','↗','Invite Tracker','Track attributed member referrals, departures and invite rankings.','ready',['invites-status','invites-enable','invites-disable','invites-leaderboard']],
  ['warnings','⚠','Warning System','Record moderation warnings and review history.','planned'],
  ['suggestions','💡','Suggestion Box','Collect and vote on community suggestions.','planned'],
  ['departures','↪','Member Leave Tracker','Review and create the private departure log.','ready',['logs-status','logs-setup']]
 ]},
 {id:'utilities',label:'Utilities',modules:[
  ['polls','▤','Polls','Create votes and collect member opinions.','planned'],
  ['embeds','✉','Embed Messages','Design rich announcements and rules messages.','planned'],
  ['reminders','⏰','Reminders','Schedule announcements and event reminders.','planned'],
  ['statistics','▥','Server Statistics','Show community activity and membership counts.','planned'],
  ['tempvoice','🎧','Temporary Voice Channels','Create voice rooms on demand.','planned'],
  ['afk','☾','AFK Status','Allow members to set an away status.','planned'],
  ['counting','🔢','Counting Game','A community counting challenge.','planned'],
  ['help','?','Help & Settings','Commands, required permissions and dashboard access.','ready',[]]
 ]},
 {id:'social',label:'Social Alerts',modules:[
  ['twitch','◉','Twitch Alerts','Send alerts when a stream goes live.','planned'],
  ['youtube','▶','YouTube Alerts','Notify members about new videos.','planned'],
  ['tiktok','♪','TikTok Alerts','Notify about new public posts.','planned'],
  ['kick','K','Kick Alerts','Notify when creators go live.','planned'],
  ['rss','◔','RSS Feeds','Post updates from subscribed feeds.','planned'],
  ['updates','🎮','Game Updates','Publish patch notes and official game news.','planned'],
  ['reddit','◎','Reddit Alerts','Follow selected public communities.','planned'],
  ['xalerts','X','X Alerts','Follow selected public accounts.','planned'],
  ['bluesky','🦋','Bluesky Alerts','Follow selected public accounts.','planned'],
  ['instagram','◈','Instagram Alerts','Follow selected public creator posts.','planned'],
  ['podcasts','🎙','Podcast Alerts','Notify when new episodes are available.','planned']
 ]},
 {id:'fun',label:'Games & Fun',modules:[
  ['giveaways','🎁','Giveaways','Run free-entry community prize drawings.','planned'],
  ['birthdays','🎂','Birthdays','Opt-in birthday messages.','planned'],
  ['economy','🪙','Community Points','Earn virtual points and spend them on community perks.','planned'],
  ['connect4','▦','Connect Four','Play a friendly game with other members.','planned'],
  ['profiles','👤','Profile Cards','Show player bio and activity profiles.','planned'],
  ['minesweeper','▧','Minesweeper','Play a button-based puzzle.','planned']
 ]},
 {id:'kings',label:'Kings Gaming',modules:[
  ['hub','♛','Player Gaming Hub','Member dashboard for COD, DayZ, UFC, FiveM, GZW and Battlefield.','ready',['hub-panel']],
  ['customs','🚘','Jimbo Customs','Manage the custom 99-listing car and truck catalog.','ready',['customs-preview','customs-apply','customs-archive']],
  ['profiles-live','🎮','Game Profile Connections','Link supported player profiles and server information.','planned']
 ]}
];
const groupModules=groups.flatMap(group=>group.modules.map(m=>({id:m[0],icon:m[1],title:m[2],desc:m[3],state:m[4],actions:m[5]||[],group:group.id})));
const moduleById=id=>groupModules.find(m=>m.id===id);
const moduleForAction=(action,requested)=>{const specific=moduleById(requested);return specific?.actions.includes(action)?specific.id:groupModules.find(m=>m.actions.includes(action))?.id||'all';};
const css=`
:root{color-scheme:dark;--bg:#20242e;--nav:#171b24;--panel:#171b24;--line:#343c4b;--muted:#a5afc2;--gold:#e8ba63;--cyan:#63c9e8;--white:#eef2f8}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--white);font:14px system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}main{min-height:100vh}h1,h2,h3{margin:0}h1{font-size:clamp(27px,3vw,42px);letter-spacing:-.035em}h2{font-size:21px}h3{font-size:16px}p{line-height:1.55;color:var(--muted);margin:10px 0}a{color:var(--cyan);text-decoration:none}a:hover{text-decoration:underline}button,input,select{font:inherit}button,.button{display:inline-flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;background:#293645;border:1px solid #38485b;border-radius:8px;color:var(--cyan);padding:10px 13px;font-weight:650;min-height:38px;text-decoration:none}button:hover,.button:hover{background:#344961;text-decoration:none}button.primary{background:var(--gold);color:#161b22;border-color:var(--gold)}button.primary:hover{background:#f4cd83}.brand{color:var(--gold);font-weight:800;letter-spacing:.09em;font-size:12px}.brandmark{display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;border-radius:11px;background:#312a21;color:var(--gold);font-size:25px}.shell{display:grid;grid-template-columns:264px minmax(0,1fr);min-height:100vh}.sidebar{background:var(--nav);border-right:1px solid var(--line);padding:22px 14px;position:sticky;top:0;height:100vh;overflow:auto;scrollbar-width:thin}.logo{display:flex;align-items:center;gap:10px;padding:0 5px 21px;color:var(--white);font-weight:800;font-size:17px;letter-spacing:.03em}.serverbox{background:#10151e;border:1px solid var(--line);border-radius:8px;padding:12px;margin-bottom:16px;display:flex;align-items:center;gap:10px;font-size:13px;font-weight:700}.server-avatar{width:32px;height:32px;background:#342d22;color:var(--gold);border-radius:8px;display:grid;place-items:center;font-size:20px}.navlink{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:7px;color:var(--muted);font-size:13px;min-height:36px}.navlink:hover,.navlink.active{background:#292f3a;color:var(--white);text-decoration:none}.navlink.active{border-left:3px solid var(--gold);padding-left:7px}.navtitle{font-size:10px;letter-spacing:.13em;color:var(--gold);font-weight:750;margin:18px 9px 7px}.navicon{width:23px;color:var(--cyan);text-align:center;flex:none}.dot{width:7px;height:7px;border-radius:50%;background:#828c9f;flex:none}.dot.ready{background:#56c9be}.navlink .dot{margin-left:auto}.navgroup summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between}.navgroup summary::-webkit-details-marker{display:none}.navgroup summary:after{content:'+'}.navgroup[open] summary:after{content:'−'}.content{min-width:0;padding:0 30px 32px}.topbar{height:66px;display:flex;align-items:center;justify-content:space-between;gap:16px;border-bottom:1px solid var(--line);margin-bottom:25px}.search{display:flex;gap:8px;align-items:center;flex:1;max-width:530px}.search input{flex:1;min-width:0;background:#171b24;border:1px solid var(--line);border-radius:8px;color:var(--white);padding:10px 13px}.search button{min-height:38px}.topbar .badge{white-space:nowrap}.badge{color:#6dd9c0;font-size:11px;letter-spacing:.07em;font-weight:800}.logout button{color:var(--muted)}.hero{border:1px solid #49515a;border-radius:13px;padding:26px 30px;background:radial-gradient(ellipse at 90% 0%,#4b3c24 0%,transparent 55%),linear-gradient(125deg,#111924,#1c2739);display:flex;justify-content:space-between;align-items:center;gap:20px;margin-bottom:18px}.hero h1{margin:8px 0}.hero p{max-width:650px;margin-bottom:0}.hero-emblem{width:104px;height:104px;display:grid;place-items:center;border:1px solid #89703d;border-radius:22px;background:#27291d;color:var(--gold);font-size:62px;flex:none}.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:15px 0 24px}.stat{background:#171b24;border:1px solid var(--line);border-radius:9px;padding:12px 15px;min-width:0}.stat strong{display:block;font-size:20px;color:var(--cyan);margin-top:5px;overflow-wrap:anywhere}.muted,small,label{color:var(--muted)}.tabs{display:flex;overflow-x:auto;gap:19px;border-bottom:1px solid var(--line);margin:12px 0 24px;scrollbar-width:thin}.tab{display:block;padding:13px 2px;color:var(--muted);white-space:nowrap;font-weight:600;border-bottom:2px solid transparent}.tab.active{color:var(--white);border-bottom-color:var(--gold)}.tab:hover{text-decoration:none;color:var(--white)}.section{margin:28px 0 10px}.section h2{margin-bottom:14px}.section h2:after{content:'';display:block;height:2px;background:#4d5666;width:62px;margin-top:9px}.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}.tile,.card,.notice{border-radius:10px;background:var(--panel);border:1px solid var(--line);padding:19px;min-width:0}.tile{display:flex;flex-direction:column;align-items:flex-start;min-height:204px;gap:7px}.tile h3{margin-top:6px}.tile p{margin:0 0 9px;flex:1;font-size:13px}.module-icon{width:46px;height:46px;background:#223a4d;border-radius:10px;display:grid;place-items:center;font-size:24px;color:var(--cyan)}.tile.planned .module-icon{background:#28303f;color:#9caac0}.tile.planned{border-color:#323a48}.tile-head{display:flex;width:100%;align-items:center;justify-content:space-between;gap:6px}.pill{font-size:11px;border-radius:20px;padding:5px 9px;color:#a2b0c4;background:#2e3442;white-space:nowrap}.pill.ready{color:#6dd9c0;background:#163b39}.tile .button{margin-top:auto}.tile.planned .button{color:var(--muted);background:#272d37}.detail-head{display:flex;align-items:center;gap:14px;margin-bottom:18px}.detail-head .module-icon{width:58px;height:58px;font-size:30px}.detail-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(270px,.55fr);gap:16px}.detail-grid .card{align-self:start}.action{display:grid;gap:9px;margin:15px 0;padding:15px;border:1px solid var(--line);border-radius:8px}.action button{justify-self:start}.action select{width:100%;background:#0f1520;border:1px solid var(--line);color:inherit;padding:10px;border-radius:7px;margin-top:7px}.action input[type=checkbox]{accent-color:var(--gold)}.notice{border-color:#7c643d;background:#302a20;color:#f4dca7;white-space:pre-wrap;overflow-wrap:anywhere;margin:15px 0}.footer{color:var(--muted);font-size:12px;margin:30px 0 0}.login{max-width:460px;margin:12vh auto;padding:26px}.login form{display:grid;gap:12px}.login input{padding:12px;background:#0f1520;border:1px solid var(--line);border-radius:8px;color:inherit;width:100%}.login h1{margin:10px 0}.mobile-nav{display:none}.smallnote{font-size:12px;color:var(--muted)}
@media(max-width:1350px){.grid{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:1000px){.shell{grid-template-columns:220px minmax(0,1fr)}.content{padding:0 20px 24px}.grid{grid-template-columns:repeat(2,minmax(0,1fr))}.stats{grid-template-columns:repeat(2,minmax(0,1fr))}.detail-grid{grid-template-columns:1fr}.hero-emblem{width:70px;height:70px;font-size:40px}}@media(max-width:700px){.shell{display:block}.sidebar{display:none}.mobile-nav{display:block;background:var(--nav);padding:12px;border-bottom:1px solid var(--line)}.mobile-nav summary{cursor:pointer;font-weight:750;color:var(--gold)}.mobile-links{display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-top:10px}.content{padding:0 14px 22px}.topbar{height:auto;min-height:72px;flex-wrap:wrap;gap:10px;padding:12px 0;margin-bottom:15px}.search{max-width:none;width:100%;flex-basis:100%}.hero{padding:19px}.hero-emblem{display:none}.grid{gap:10px}.tile{padding:13px;min-height:180px}.tile h3{font-size:14px}.tile p{font-size:12px}.pill{padding:4px 6px;font-size:10px}.module-icon{width:35px;height:35px;font-size:19px}.tile-head{align-items:flex-start}.tile .button{padding:8px;font-size:12px}.stat{padding:10px}.stat strong{font-size:17px}.stats{gap:8px}.login{margin:8vh 14px}}@media(max-width:370px){.grid{grid-template-columns:1fr}}
`;
const layout=(title,body)=>'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+esc(title)+' | Kings Gaming</title><style>'+css+'</style></head><body><main>'+body+'</main></body></html>';
const login=(error='')=>layout('Dashboard sign in','<section class="card login"><div class="brand">♛ FORGOTTEN KINGS GAMING</div><h1>Command Center</h1><p>Owner or Dashboard Access role required. Run <b>/kings-dashboard</b> in your Discord server to generate a private, one-time login code. It expires in two minutes.</p>'+(error?'<p class="notice">'+esc(error)+'</p>':'')+'<form method="post" action="/login"><label for="code">One-time code</label><input id="code" name="code" type="text" maxlength="48" autocomplete="off" autocapitalize="off" spellcheck="false" required><button class="primary">Sign in to Kings Gaming</button></form><p class="footer">Never enter your Discord password or bot token here.</p></section>');
const link=(id)=>id==='all'?'/':'/?view='+encodeURIComponent(id);
const btn=(action,csrf,channels=[],view='all')=>{
 const a=actions[action];
 const select=a.channel?'<label>Choose existing text channel<select name="channel" required><option value="">Select channel</option>'+channels.map(c=>'<option value="'+esc(c.id)+'">#'+esc(c.name)+'</option>').join('')+'</select></label>':'';
 return '<form class="action" method="post" action="/action"><input type="hidden" name="csrf" value="'+esc(csrf)+'"><input type="hidden" name="action" value="'+esc(action)+'"><input type="hidden" name="view" value="'+esc(view)+'">'+select+(a.write?'<label><input type="checkbox" name="confirm" value="yes" required> Confirm this specific action</label>':'')+'<button class="'+(a.write?'primary':'')+'">'+esc(a.label)+'</button></form>';
};
const navItem=(m,view)=>'<a class="navlink '+(view===m.id?'active':'')+'" href="'+link(m.id)+'"><span class="navicon">'+esc(m.icon)+'</span>'+esc(m.title)+'<span class="dot '+(m.state==='ready'?'ready':'')+'" aria-hidden="true"></span></a>';
const tile=m=>'<article class="tile '+m.state+'"><div class="tile-head"><div class="module-icon" aria-hidden="true">'+esc(m.icon)+'</div><span class="pill '+m.state+'">'+(m.state==='ready'?'Available':'Planned')+'</span></div><h3>'+esc(m.title)+'</h3><p>'+esc(m.desc)+'</p><a class="button" href="'+link(m.id)+'">'+(m.state==='ready'?'⚙ Open settings':'View details')+' →</a></article>';
const dashboard=(g,session,member,result='',requested='all',query='')=>{
 const selected=moduleById(requested), group=groups.find(x=>x.id===requested), view=selected?.id||group?.id||'all';
 const csrf=session.csrf,channels=[...g.channels.cache.values()].filter(c=>c.type===0&&(isOwner(session.userId)||c.permissionsFor(member)?.has(P.ViewChannel))).sort((a,b)=>a.name.localeCompare(b.name));
 const n=gameChoices.filter(name=>findRoleMatches(g,name).size===1).length,a=findPrivateLog(g,'activity'),l=findPrivateLog(g,'leave');
 const sidebar='<aside class="sidebar"><a class="logo" href="/"><span class="brandmark">♛</span>KINGS GAMING</a><div class="serverbox"><span class="server-avatar">♛</span>'+esc(g.name)+'</div><a class="navlink '+(view==='all'?'active':'')+'" href="/">▦ &nbsp; Dashboard</a>'+groups.map(gr=>'<details class="navgroup" '+(view==='all'||gr.id===view||selected?.group===gr.id?'open':'')+'><summary class="navtitle">'+esc(gr.label)+'</summary>'+groupModules.filter(m=>m.group===gr.id).map(m=>navItem(m,view)).join('')+'</details>').join('')+'</aside>';
 const mobile='<details class="mobile-nav"><summary>♛ Kings Gaming · Browse modules</summary><div class="mobile-links"><a class="navlink" href="/">Dashboard</a>'+groups.map(gr=>'<a class="navlink" href="'+link(gr.id)+'">'+esc(gr.label)+'</a>').join('')+'</div></details>';
 const top='<header class="topbar"><form class="search" method="get" action="/"><input name="q" aria-label="Search modules" maxlength="80" placeholder="Search plugins, settings and modules…" value="'+esc(query)+'"><button>Search</button></form><span class="badge">● CONNECTED · '+(isOwner(session.userId)?'OWNER':'DASHBOARD ACCESS')+'</span><form class="logout" method="post" action="/logout"><input type="hidden" name="csrf" value="'+esc(csrf)+'"><button>Sign out</button></form></header>';
 const stats='<div class="stats"><div class="stat"><small>Server</small><strong>'+esc(g.name)+'</strong></div><div class="stat"><small>Members</small><strong>'+esc(g.memberCount??'—')+'</strong></div><div class="stat"><small>Game roles</small><strong>'+n+'/6</strong></div><div class="stat"><small>Private logs</small><strong>'+(Number(!!a)+Number(!!l))+'/2</strong></div></div>';
 const notice=result?'<div class="notice" role="status">'+esc(result)+'</div>':'';
 let body='';
 if(selected){
   const controls=selected.actions.filter(action=>isOwner(session.userId)||delegateActions.has(actions[action].cmd+':'+actions[action].sub)).map(action=>btn(action,csrf,channels,selected.id)).join('');
   const inviteStats=selected.id==='invites'?inviteTrackerSummary():null;
   const inviteInfo=inviteStats?'<p><b>Tracking:</b> '+(inviteStats.enabled?(inviteStats.ready?'Enabled':'Waiting for baseline'):'Disabled')+'</p><p><b>Attributed referrals:</b> '+inviteStats.credited+' · <b>Active (observed):</b> '+inviteStats.active+' · <b>Unattributed:</b> '+inviteStats.unknown+'</p><p>Members can run <b>/kings-invites</b> for their own counts. Invite attribution begins after the owner enables tracking; Discord may not identify every invite.</p>':'';
   const help=selected.id==='help'?'<p>Use <b>/kings-dashboard</b> for owner or Dashboard Access role sign-in, <b>/jtz-hub</b> for member access. Bot permissions, channel visibility and role hierarchy are still managed in Discord. <b>/jtz-logs status</b> checks the member intent and audit-log permission.</p>':'';
   body='<p><a href="'+link(selected.group)+'">← '+esc(groups.find(x=>x.id===selected.group).label)+'</a></p><div class="detail-head"><div class="module-icon">'+esc(selected.icon)+'</div><div><h1>'+esc(selected.title)+'</h1><p>'+esc(selected.desc)+'</p></div></div>'+notice+'<div class="detail-grid"><section class="card"><h2>'+ (selected.state==='ready'?'Module settings':'Planned module')+'</h2>'+ (selected.state==='ready'?(controls||help):'<p>This module is a roadmap item. It is not enabled, and there are no active controls yet.</p>')+'</section><section class="card"><h2>Module status</h2><p><span class="pill '+selected.state+'">'+(selected.state==='ready'?'Available to configure':'Not implemented yet')+'</span></p><p>'+ (selected.state==='ready'?'Actions use the same guarded Discord commands. Existing permissions stay unchanged except the specific operation you confirm.':'Future features will be added here when they are built and tested.')+'</p>'+ (selected.id==='logs'||selected.id==='departures'?'<p>Private log destinations: '+(a?'activity ready':'activity missing')+' · '+(l?'departures ready':'departures missing')+'.</p>':'')+inviteInfo+(selected.id==='hub'?'<p>Members open <b>/jtz-hub</b> in Discord. The verification requirement remains in place. Game profile and live server integrations are planned.</p>':'')+(selected.id==='honeypot'?'<p>Test mode only from this dashboard. Automatic punishment is not enabled by these controls.</p>':'')+'</section></div>';
 }else{
   const hero='<div class="hero"><div><div class="brand">FORGOTTEN KINGS GAMING</div><h1>Command Center</h1><p>One dashboard for your community. Configure the tools you need, review live status, and keep your existing Discord layout.</p></div><div class="hero-emblem" aria-hidden="true">♛</div></div>';
   const tabs='<nav class="tabs" aria-label="Module categories"><a class="tab '+(view==='all'?'active':'')+'" href="/">All Modules</a>'+groups.map(gr=>'<a class="tab '+(view===gr.id?'active':'')+'" href="'+link(gr.id)+'">'+esc(gr.label)+'</a>').join('')+'</nav>';
   const search=query.toLowerCase().trim(), shown=groupModules.filter(m=>(!group||m.group===group.id)&&(!search||[m.title,m.desc,groups.find(x=>x.id===m.group).label].join(' ').toLowerCase().includes(search)));
   body=hero+stats+notice+'<h2>'+(search?'Search results':'Modules')+'</h2>'+tabs+(search?'<p>'+shown.length+' matching module'+(shown.length===1?'':'s')+' for “'+esc(query)+'”. <a href="/">Clear search</a></p>':'')+(shown.length?groups.map(gr=>{const cards=shown.filter(m=>m.group===gr.id);return cards.length?'<section class="section"><h2>'+esc(gr.label)+'</h2><div class="grid">'+cards.map(tile).join('')+'</div></section>':'';}).join(''):'<section class="card"><p>No modules match your search.</p><a href="/">Browse all modules</a></section>');
 }
 return layout(selected?.title||'Admin dashboard',mobile+'<div class="shell">'+sidebar+'<div class="content">'+top+body+'<p class="footer">Kings Gaming · Private authorized dashboard. Planned modules do not run. No whole-server layout changes or automatic punishment.</p></div></div>');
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
export const dashboardCommand={name:'kings-dashboard',description:'Open your private authorized browser dashboard sign-in'};
export function attachDashboard(client){
 const env=config(),issued=new Map(),sessions=new Map();let serverReady=false,busy=false,attemptWindow=0,attempts=0;
 const guild=()=>client.guilds.cache.find(g=>isApproved(g.id));
 const prune=(map,now)=>{for(const [key,v] of map)if(v.expires<=now||(!isOwner(v.userId)&&v.revision!==accessRevision()))map.delete(key);};
 const revokeUser=(map,userId)=>{for(const [key,v] of map)if(v.userId===userId)map.delete(key);};
 const sessionFor=(req,now)=>{prune(sessions,now);const cookie=cookieOf(req);return /^[0-9a-f]{48}$/.test(cookie)?sessions.get(cookie):null;};
 const stillValid=(map,item)=>!!item&&map.get(item.id)===item&&item.expires>Date.now()&&(isOwner(item.userId)||item.revision===accessRevision());
 client.on('interactionCreate',async i=>{
  if(!i.isChatInputCommand()||i.commandName!=='kings-dashboard')return;
  if(!i.inGuild()||!isApproved(i.guildId))return i.reply({content:'Dashboard is only available in Forgotten Kings Gaming.',flags:64});
  await i.deferReply({flags:64});
  const member=await dashboardMember(i.guild,i.user.id);
  if(!member)return i.editReply('Dashboard access required. Ask the owner for the Dashboard Access role.');
  if(!env||!serverReady)return i.editReply('Dashboard is not active. Ask the owner to check the Bot-Hosting HTTPS domain.');
  const now=Date.now();
  prune(issued,now);revokeUser(issued,i.user.id);
  if(issued.size>=32)return i.editReply('Too many pending sign-ins. Try again shortly.');
  const code=random();
  issued.set(code,{userId:i.user.id,revision:accessRevision(),expires:now+CODE_MS});
  return i.editReply({content:'**Kings Gaming dashboard**\nOpen '+env.origin+'\nPaste your one-time code: `'+code+'`\nExpires in 2 minutes. Keep it private; never share your bot token.',allowedMentions:{parse:[]}});
 });
 if(!env)return;
 const server=createServer({maxHeaderSize:8192,requestTimeout:120000},async(req,res)=>{
  try{
   if(req.headers.host!==env.host)return response(res,421,'Invalid host.');
   const url=new URL(req.url,env.origin);if(url.origin!==env.origin||url.search.length>512||(url.search&&(req.method!=='GET'||url.pathname!=='/')))return response(res,400,'Invalid request.');
   const now=Date.now(),g=guild(),session=sessionFor(req,now);
   if(req.method==='GET'&&url.pathname==='/'){
    if(!session)return response(res,200,login());
    const member=await dashboardMember(g,session.userId);
    if(!member||!stillValid(sessions,session)){sessions.delete(session.id);return response(res,403,login('Dashboard access expired or was removed.'),{'Set-Cookie':sessionCookie('',0)});}
    const view=(url.searchParams.get('view')||'all').slice(0,50),query=(url.searchParams.get('q')||'').slice(0,80);
    return response(res,200,dashboard(g,session,member,'',view,query));
   }
   if(req.method!=='POST'||!['/login','/logout','/action'].includes(url.pathname))return response(res,404,'Not found.');
   if(req.headers.origin!==env.origin)return response(res,403,layout('Sign-in request rejected','<section class="card login"><h1>Open a fresh page</h1><p>This form did not originate from the configured HTTPS dashboard. Open the dashboard again, then get a fresh one-time code from Discord.</p><p><a href="/">Return to dashboard</a></p></section>'));
   const form=await readForm(req);
   if(url.pathname==='/login'){
    if(now-attemptWindow>60000){attemptWindow=now;attempts=0;}
    if(++attempts>20)return response(res,429,login('Too many attempts. Try again in a minute.'));
    prune(issued,Date.now());
    const code=form.get('code')?.trim(),entry=/^[0-9a-f]{48}$/.test(code||'')?issued.get(code):null;
    if(!entry)return response(res,403,login('Invalid or expired code. Run /kings-dashboard for a fresh code.'));
    // Consume synchronously before awaiting Discord: each code is one-use and identity-bound.
    issued.delete(code);
    const member=await dashboardMember(g,entry.userId);
    if(!member||entry.expires<=Date.now()||(!isOwner(entry.userId)&&entry.revision!==accessRevision()))return response(res,403,login('Dashboard access is unavailable or was removed.'));
    prune(sessions,Date.now());
    revokeUser(sessions,entry.userId);
    if(sessions.size>=32)return response(res,429,login('Too many active sessions. Try again shortly.'));
    const newSession={id:random(),csrf:random(),userId:entry.userId,revision:entry.revision,expires:Date.now()+SESSION_MS};
    sessions.set(newSession.id,newSession);
    return response(res,303,'Redirecting…',{'Set-Cookie':sessionCookie(newSession.id,SESSION_MS/1000),Location:'/'});
   }
   if(!session||!same(form.get('csrf'),session.csrf)||!stillValid(sessions,session))return response(res,403,login('Session expired. Sign in again.'));
   if(url.pathname==='/logout'){sessions.delete(session.id);return response(res,303,'Signed out.',{'Set-Cookie':sessionCookie('',0),Location:'/'});}
   const act=Object.hasOwn(actions,form.get('action'))?actions[form.get('action')]:null;
   if(!act||(act.write&&form.get('confirm')!=='yes'))return response(res,400,'Confirm an available action.');
   const delegated=!isOwner(session.userId);
   if(delegated&&!delegateActions.has(act.cmd+':'+act.sub))return response(res,403,'Only the original owner can run this action.');
   const member=await dashboardMember(g,session.userId);
   if(!member||!stillValid(sessions,session)){sessions.delete(session.id);return response(res,403,login('Dashboard access expired or was removed.'),{'Set-Cookie':sessionCookie('',0)});}
   if(busy)return response(res,409,dashboard(g,session,member,'Another dashboard action is running. Try again shortly.'));
   busy=true;
   try{
    let channel=null;
    if(act.channel){
     await g.channels.fetch();channel=g.channels.cache.get(form.get('channel'));
     if(!channel||channel.type!==0||(delegated&&!channel.permissionsFor(member)?.has(P.ViewChannel)))return response(res,400,'Select a visible text channel.');
    }
    // Revalidate after channel fetch and before an action. Always keep actual actor identity.
    const verified=act.channel?await dashboardMember(g,session.userId):member;
    if(!verified||!stillValid(sessions,session))return response(res,403,login('Dashboard access expired or was removed.'));
    let result='Action completed.';
    const reply=async v=>{result=typeof v==='string'?v:String(v?.content||'Action completed.');};
    const i={guild:g,guildId:g.id,user:{id:session.userId},memberPermissions:verified.permissions,channel,commandName:act.cmd,options:{getSubcommand:()=>act.sub},inGuild:()=>true,isChatInputCommand:()=>true,isButton:()=>false,isStringSelectMenu:()=>false,isModalSubmit:()=>false,deferred:false,replied:false,deferReply:async()=>{i.deferred=true;},reply,editReply:reply};
    if(delegated)await invokeDashboardAction(i,()=>act.fn(client,i));else await act.fn(client,i);
    if(act.write)await postPrivateLog(g,'activity','**🛠 Dashboard action requested**\nActor: <@'+session.userId+'> ('+session.userId+')\nAction: '+act.label+(channel?' in <#'+channel.id+'>':'')+'\nCheck corresponding Discord audit events for the outcome.');
    return response(res,200,dashboard(g,session,verified,result,moduleForAction(form.get('action'),form.get('view'))));
   }finally{busy=false;}
  }catch(e){console.error('Kings dashboard request failed:',e.message);if(!res.headersSent)response(res,500,'Request failed. Check the bot console.');else res.end();}
 });
 server.on('error',e=>{serverReady=false;console.error('Kings dashboard unavailable:',e.message);});
 server.listen(env.port,'0.0.0.0',()=>{serverReady=true;console.log('Kings Gaming dashboard listening on configured primary port.');});
}
