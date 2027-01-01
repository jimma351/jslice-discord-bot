import test from 'node:test';
import assert from 'node:assert/strict';
import {terminalCommand,terminalAdminCommand,handleTerminal} from '../src/terminal.js';
import {personalGuildId} from '../src/config.js';
test('public member hub has no game role or verification dependency',async()=>{
 const i={guildId:personalGuildId,inGuild:()=>true,isChatInputCommand:()=>true,commandName:'hub',isButton:()=>false,user:{id:'999'},guild:{name:'Viperz Gaming',members:{fetch:async()=>({displayName:'Member',joinedAt:new Date()})}},deferReply:async()=>{i.deferred=true;},editReply:async v=>{i.result=v;}};
 await handleTerminal({},i);
 assert.equal(terminalCommand.name,'hub');assert.equal(terminalAdminCommand.name,'hub-panel');
 assert.ok(i.result.embeds.length);assert.ok(!JSON.stringify(i.result.components.map(x=>x.toJSON())).includes('jtzv2_game'));
});
test('old guild and old game-role component are ignored',async()=>{
 let called=false;
 for(const [guildId,commandName] of [['1584986500641202310','hub'],[personalGuildId,'jtz-hub']]){
  const i={guildId,inGuild:()=>true,isChatInputCommand:()=>true,commandName,isButton:()=>false,deferReply:async()=>{called=true;}};
  await handleTerminal({},i);
 }
 assert.equal(called,false);
});
