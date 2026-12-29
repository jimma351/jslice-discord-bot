const alphabet='abcdefghijklmnopqrstuvwxyz';
const double=['𝕒','𝕓','𝕔','𝕕','𝕖','𝕗','𝕘','𝕙','𝕚','𝕛','𝕜','𝕝','𝕞','𝕟','𝕠','𝕡','𝕢','𝕣','𝕤','𝕥','𝕦','𝕧','𝕨','𝕩','𝕪','𝕫'];
const soft=['ᥲ','b','c','d','ᥱ','f','g','h','ι','j','k','ᥣ','m','n','o','ρ','q','r','s','t','u','v','w','x','ყ','z'];
const convert=(s,letters)=>[...s.toLowerCase()].map(c=>alphabet.includes(c)?letters[alphabet.indexOf(c)]:c).join('');
const icons={welcome:'👋',rules:'📜',announcements:'📢',general:'💬',suggestions:'💡','open-a-ticket':'🎫','verify-here':'✅','choose-your-games':'🎮','irl-photos':'📷','irl-videos':'🎥','game-screenshots':'📸','game-clips':'🎬',memes:'😂','server-status':'🟢','bug-reports':'🐛','scripts-and-resources':'📦','dev-projects':'🧩','moderation-logs':'🛡️','jtz-security-alerts':'🚨',tickets:'🎟️'};
const icon=n=>icons[n]||(n.includes('announcements')?'📢':n.includes('media')?'📸':n.includes('logs')?'📋':n.includes('chat')?'💬':n.includes('voice')?'🔊':n.includes('chill')?'🎮':'💬');
export const styledChannel=(n,voice=false)=>icon(n.toLowerCase())+'・'+convert(n.replaceAll('-',' '),soft).replaceAll(' ',voice?' ':'-');
export const styledCategory=n=>{const parts=n.split(' ');return parts[0]+' ┃ '+convert(parts.slice(1).join(' '),double);};
// Name matching only. No channel or category modification functions.
