import * as React from 'react';
import * as dom from 'react-dom/client';
import { mount, unmount } from '../addon.js';
const SQL = await window.initSqlJs();
const db = new SQL.Database();
window.sql = db;
window.db={ read:fn=>fn(db), write:fn=>fn(db),saved:async()=>{} };
db.run(`CREATE TABLE playlist(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT,createdAt INTEGER,characterId INTEGER,ruleset TEXT);
CREATE TABLE playlist_entry(id INTEGER PRIMARY KEY AUTOINCREMENT,playlistId INTEGER,beatmapId INTEGER,rate REAL,position INTEGER,repeat INTEGER,mods TEXT);
CREATE TABLE character(id INTEGER PRIMARY KEY,local INTEGER,current INTEGER,generation INTEGER,name TEXT,overallLevel INTEGER);
CREATE TABLE character_mania7k(characterId INTEGER,speedUpgrades INTEGER,speedPrestige INTEGER,speedXP TEXT,speed INTEGER);
CREATE TABLE score(id INTEGER PRIMARY KEY,beatmapId INTEGER,characterId INTEGER,rate REAL,mods TEXT,playedAt INTEGER,accuracy REAL,grade TEXT,pp REAL,MISS INTEGER,unranked INTEGER);
CREATE TABLE score_xp(scoreId INTEGER,gains TEXT);
INSERT INTO playlist VALUES(1,'Legacy',100,2,'mania7k');
INSERT INTO playlist_entry VALUES(1,1,1,0.6,1,100,'RT');
INSERT INTO playlist_entry VALUES(2,1,2,1.45,2,2,'HR');
INSERT INTO playlist_entry VALUES(3,1,3,0,3,1,'');`);
const meta={};
for(let i=1;i<=72;i++){
 meta[i]={title:'Song '+i,version:'Hard',keys:7,sr:i%2?6:2,dur:120+i,objects:1200};
 db.run("INSERT INTO score VALUES(?,?,2,?,'',?,0.98,'S',120,1,0)",[i,i,i%4?1:1.35,Date.now()-100000+i]);
 db.run("INSERT INTO score_xp VALUES(?,?)",[i,JSON.stringify({speed:22,ln:31,focus:10,accuracy:10,sv:20})]);
}
for(let bid=100;bid<158;bid++)meta[bid]={title:"Radar "+bid,version:"Easy",keys:7,sr:5.9,dur:160,objects:1200,bpm:160,folder:"private",osuFile:"secret"};
const skills={};
for(const k of ['accuracy','speed','jacks','focus','stamina','ln','independence','technical','sv','memory'])skills[k]={total_xp:"250000",xp_level:42,xp:'1',level:83,progress:75,upgrades:k==='speed'?10:0,prestige:0,overdrive:'1.5'};
const remote=Number(localStorage.getItem('return-account')||0);
if(!remote){
 // This synthetic tracker contains unrelated rows, one old generation and one valid pair.
 const epoch=Date.now()-600000;
 const pts=[0,1].map(i=>{
   const at=epoch+i*169000;
   db.run('UPDATE score SET playedAt=? WHERE id=?',[at,10+i]);
   const answer={character_id:2,generation:1,skills,fatigue:{at:new Date(at).toISOString(),minutes:90+i}};
   return {at,ms:0,answer:structuredClone(answer)};
 });
 const extra=structuredClone(pts[1]);
 extra.answer.character_id=3;
 const older=structuredClone(pts[1]);
 older.answer.generation=0;
 await new Promise((ok,no)=>{
   const req=indexedDB.open('7k-score-tracker',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('kv');
   req.onsuccess=()=>{
     const t=req.result.transaction('kv','readwrite');
     t.objectStore('kv').put([extra,older,...pts.reverse()],'api-log');
     t.oncomplete=()=>{req.result.close();ok()};
     t.onabort=()=>no(t.error);
   };
   req.onerror=()=>no(req.error);
 });
}
if(remote){
 const saved=Number(localStorage.getItem('return-at'));
 skills.stamina.upgrades=10;
 // A different local SQL database instance is created on each page load.
 skills.speed={...skills.speed,xp_level:0,xp:'60',total_xp:'250060',prestige:1,upgrades:0};
 for(let n=1;n<=remote;n++){
  db.run("INSERT INTO score VALUES(?,?,2,1,'',?,0.97,'S',100,1,0)",[500+n,n,saved+n*300]);
  db.run("INSERT INTO score_xp VALUES(?,?)",[500+n,JSON.stringify({speed:10})]);
 }
}
window.state={scene:'menu'};
let cb;
window.update=patch=>{Object.assign(window.state,patch);cb(window.state)};
window.prestige=()=>{skills.speed={...skills.speed,xp_level:0,xp:'0',upgrades:0,prestige:1};};
window.recover=(level,upgrades)=>{skills.stamina.upgrades=10;skills.speed={...skills.speed,xp_level:level,xp:'0',upgrades,prestige:1}};
window.ossIdle={react:{react:React,'react-dom/client':dom},state:{current:()=>window.state,watch:f=>{cb=f;return ()=>{}}},ruleset:{current:()=>'mania7k',watch:()=>()=>{}},api:{me:async()=>({character_id:2,generation:1,skills:JSON.parse(JSON.stringify(skills)),warmup:{bar:.48,level:1},fatigue:{minutes:92,level:0},username:'test'})}};
localStorage.setItem('skillpilot:guide-seen:v1','1');
localStorage.setItem('skillpilot:meta-cache:v7',JSON.stringify(meta));
window.stopPilot=unmount;
await new Promise((ok,no)=>{
 const op=indexedDB.open('beatmaps',3);
 op.onupgradeneeded=()=>{op.result.createObjectStore("meta",{keyPath:"id"});op.result.createObjectStore("charts")};
 op.onsuccess=()=>{
  const tx=op.result.transaction(["meta","charts"],"readwrite");
  const text=['osu file format v14','[Difficulty]','HPDrainRate:6','OverallDifficulty:7','CircleSize:7','[HitObjects]',...Array.from({length:1200},(_,i)=>[(i%7)*73+35,192,i*133+500,1,0,'0:0:0:0:'].join(','))].join('\n');
  for(let bid=100;bid<158;bid++){
   tx.objectStore('meta').put({id:bid+200,title:'Radar '+bid,versions:[{id:bid,mode:3,version:'Easy',keys:7,difficulty:5.9,total_length:159967,objects:1200,bpm:160}]});
   tx.objectStore('charts').put({[bid]:text},bid+200);
  }
  tx.oncomplete=()=>{op.result.close();ok()};tx.onerror=no;
 };op.onerror=no;
});
mount({},window.ossIdle);
