import fs from 'node:fs';
import initSqlJs from 'sql.js';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const src=fileURLToPath(new URL('../addon.js',import.meta.url));
const game=resolve(process.argv[2],'packages/shared/src');
const mod=s=>import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'));
const v3=process.argv[3].endsWith('.zip')?execFileSync("unzip",["-p",process.argv[3],"SkillPilot/addon.js"],{encoding:"utf8"}):fs.readFileSync(process.argv[3],'utf8');
const buildModule=s=>mod(s+'\nexport {buildOptimalSchedule,spWarmShape,SKILLS_7K,MINDBLOCK_IMMUNE_7K};');
const old=await buildModule(v3),current=await buildModule(fs.readFileSync(src,'utf8')+'\nexport {saveNativePlaylist,overwritePlaylistById};');
const SQL=await initSqlJs();
const db=new SQL.Database();
db.run(`CREATE TABLE playlist(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT,createdAt INTEGER,characterId INTEGER,ruleset TEXT);
CREATE TABLE playlist_entry(id INTEGER PRIMARY KEY AUTOINCREMENT,playlistId INTEGER,beatmapId INTEGER,rate REAL,position INTEGER,repeat INTEGER,mods TEXT);`);
globalThis.window={db:{read:f=>f(db),write:f=>f(db),saved:async()=>{}}};
globalThis.ossIdle={api:{me:async()=>({character_id:2,skills:{speed:{upgrades:0,prestige:1}}})}};
const gameModule=await build({entryPoints:[resolve(game,'fatigue.ts')],bundle:true,write:false,format:'esm',platform:'node',nodePaths:[resolve(src,'../node_modules')]});
const g=await mod(gameModule.outputFiles[0].text);
globalThis.localStorage={getItem:()=>null,setItem:()=>{}};
const scores=Array.from({length:90},(_,i)=>{
 const share=[.22,.48,.53,.59,.76,.91][i%6],xp=100+i%7,sec=113+(i*37)%143;
 return {bid:i+1,rate:1,rawMods:'',mods:'',plays:3,medXp:xp,peakXp:xp,effDur:sec,origDur:sec,avgAcc:98,avgMiss:2,avgPp:140,medXpm:xp*60/sec,peakXpm:xp*60/sec,
  medGains:{speed:xp},effSr:5,strainShare:share,version:'Test',title:'Map '+(i+1),c24:0};
});
const strain=new Map(scores.map(x=>[x.bid+'|1|',x.strainShare]));
const records=[];
for(const hours of [4,8,12,24])for(const delay of [3,30,120])for(const engine of [old,current]){
 const data={skills:current.SKILLS_7K,immuneSet:current.MINDBLOCK_IMMUNE_7K,ruleset:'mania7k',updatedAt:Date.UTC(2026,11,26),
  skillDetails:{speed:{upgrades:0,prestige:1,level:85}},warmup:{live:true,minutes:75,bar:g.warmupBar(75)},
  rankings:Object.fromEntries(current.SKILLS_7K.map(k=>[k,k==='speed'?scores.map(x=>({...x})):[]])),
  passStats:{safeSr:6,steps:1},strainByKey:strain,xpPace:{strainByKey:strain}};
 const plan=engine.buildOptimalSchedule(data,{hours,gapSec:delay+(engine===old?2:0),targetSkills:['speed'],keepPeakWarmup:true});
 let entries=plan.entries;
 if(engine===current){
  const args={name:"Check",ruleset:"mania7k",entries,characterId:2};
  if(!db.exec("select id from playlist limit 1").length)await current.saveNativePlaylist(args);
  else await current.overwritePlaylistById({...args,playlistId:1});
  const rows=db.exec("select beatmapId,rate,mods,repeat from playlist_entry where playlistId=1 order by position")[0].values;
  assert.deepEqual(rows,entries.map(e=>[e.bid,e.rate,e.mods,e.repeat]));
  entries=rows.map(([bid,rate,mods,repeat])=>({bid,rate,mods,repeat}));
 }
 const list=entries.flatMap(e=>Array(e.repeat||1).fill(scores[e.bid-1]));
 assert.ok(list.length);
 let m=75,elapsed=0,plays=0,peak=0,first=null;
 const check=(x,t)=>{const bar=g.warmupBar(x);if(bar>=.4&&bar<.6)return true;first??=t;return false;};
 while(elapsed<86400){
  const it=list[plays%list.length];
  if(check(m,elapsed))peak++;
  plays++;
  const len=it.effDur/60;
  const settled=g.afterPlay({at:0,minutes:m},len,len*it.strainShare,it.effDur*1000+2000);
  elapsed+=it.effDur+2;
  if(elapsed<=86400)check(settled.minutes,elapsed);
  m=g.restedFatigue(settled,settled.at+delay*1000);
  elapsed+=delay;
 }
 if(engine===current){assert.equal(first,null);assert.ok(plan.totalSec>=hours*3600*.97);}
 records.push([engine===old?'3.0':'3.2',hours,delay,entries.length,plays,peak,first??'']);
}
console.log(['version,requested_hours,delay_s,entries,starts_24h,peak_starts,first_exit_s',...records.map(a=>a.join(','))].join('\n'));
db.close();
