import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const mod=text=>import('data:text/javascript;base64,'+Buffer.from(text).toString('base64'));
const file=fileURLToPath(new URL('../addon.js',import.meta.url));
const p=await mod(fs.readFileSync(file,'utf8')+'\nexport {metaCache,chartCache,buildFeatureVec,parseOsuChartPhysics,physicalEstimate,buildOptimalSchedule,SKILLS_7K,MINDBLOCK_IMMUNE_7K,buildUnplayedGemPool,recommendNewMapRate,mineUnplayedGems,skillForecast,scoutPrefs,notePlaylist,saveScout,calibrationData,spWarmShape,simulatePlaylistThermalTrace,notePressure,thermalProgress,spEtMappedLevel,scoutSamples,stepWarmupMinutes};');
const mem=new Map();
globalThis.localStorage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};
function chart(n=1500,step=120,lanes=1,hold=false,keys=7){
 const rows=['osu file format v14','[Difficulty]','CircleSize:'+keys,'HPDrainRate:6','OverallDifficulty:7','[HitObjects]'];
 for(let i=0;i<n;i++)for(let j=0;j<lanes;j++){
  const col=(i*lanes+j)%7, t=3500+step*i;
  rows.push([Math.round(512*(col+.5)/7),192,t,hold?128:1,0,hold?t+90+':0:0:0:0:':'0:0:0:0:'].join(','));
 }
 return p.parseOsuChartPhysics(rows.join('\n'));
}
assert.equal(chart(8,120,1,false,4),null);
const easy=chart(), trap=chart(3000,30,4,true);
assert.equal(easy.durSec,183.38);
const skills=p.SKILLS_7K;
const data={characterId:41,characterName:'private',skills,immuneSet:p.MINDBLOCK_IMMUNE_7K,delaySec:3,
 skillDetails:Object.fromEntries(skills.map(k=>[k,{level:85,xp:0,upgrades:1,prestige:1}])),
 rankings:Object.fromEntries(skills.map(k=>[k,[]])),xpPace:{comboXp:new Map()},
 passStats:{featureSamples:[],safeSr:5.4,charSkills:Object.fromEntries(skills.map(k=>[k,86])),steps:2,mapRateHistory:new Map()},
 playedBidCounts:{},warmup:{live:true,minutes:75},updatedAt:Date.UTC(2026,11,26)};
const stats=data.passStats;
stats.skillDetails=data.skillDetails;
const map={sr:5,keys:7,folder:'private',osuFile:'secret',dur:easy.durSec,objects:easy.totalObjs,bpm:160,lnRatio:0};
for(let i=1;i<=190;i++){
 p.metaCache.set(i,{...map,title:'private'+i});p.chartCache.set(i,easy);
 if(i<=15){
  stats.featureSamples.push({...p.buildFeatureVec({...map,rate:1}),bid:i,rate:1,mods:'',acc:98,passed:true});
  stats.mapRateHistory.set(i,[{rate:1,mods:'',acc:98,passed:true,at:10}]);data.playedBidCounts[i]=10;
  data.xpPace.comboXp.set(i+'|1|',{recent:{speed:[80]}});
 }
}
for(let i=201;i<=300;i++)data.rankings.speed.push({bid:i,rate:1,rawMods:'',medGains:{speed:80},medXp:80,peakXp:80,effDur:180,plays:3,avgAcc:98,effSr:5,strainShare:[0,.48,.65,.75,1][i%5]});
// Increased Speed makes the same chart cooler. The optimizer may not assume extra gear.
const low={...data.skillDetails,speed:{level:1,prestige:1,upgrades:0,xp:0}};
p.chartCache.set(350,chart(600,150,2));
const modeled=p.physicalEstimate(350,1,low);
const prog=p.thermalProgress({skillDetails:low},p.spWarmShape(),{});
const candidate={model:modeled,share:modeled.share,origin:modeled.share,rate:1,active:60,dur:65,it:{bid:350},sk:'speed',xp:5000000};
prog.update(75);prog.advance(candidate,75);prog.update(75);
assert.ok(prog.refresh(candidate)&&candidate.share<modeled.share);
assert.equal(low.speed.level,1);
const rec=(bid,s=stats)=>p.recommendNewMapRate({...map,bid},s,{fast:true});
assert.equal(rec(19).eligible,true);
assert.equal(rec(19,{...stats,featureSamples:Array(500).fill(stats.featureSamples[0])}).eligible,false);
assert.equal(rec(19,{...stats,charSkills:{speed:0,stamina:0},empCaps:{empPeakNps:90,empPeakCol:80}}).eligible,false);
p.chartCache.set(188,trap);
p.chartCache.delete(189);
stats.mapRateHistory.set(190,[{rate:.90,mods:'',passed:false,at:20}]);
for(const i of [188,189,190])assert.equal(rec(i).eligible,false,'unsafe '+i);
const get=()=>p.buildUnplayedGemPool(data);
const pool=get();
const items=p.mineUnplayedGems({data,pool,limit:Infinity}).items;
assert.equal(items.length,172);
assert.equal(items[0].bestSkill,'speed');
assert.equal(p.mineUnplayedGems({data,pool,targetSkill:'accuracy'}).items.length,0);
const run=extra=>p.buildOptimalSchedule(data,{targetSkills:['speed'],hours:8,explore:true,...extra});
const base=run({explore:false}), plan=run(), trials=plan.entries.filter(x=>x.explore);
assert.equal(base.explored,0);assert.ok(plan.explored>1);
assert.ok(plan.explored<=plan.totalRuns*.15 && plan.exploredSec<=plan.totalSec*.15);
assert.equal(plan.exitSec,null);
assert.ok(trials.some(x=>x.explore==='新图')&&trials.some(x=>x.explore==='试速'&&x.rate!==1));
assert.equal(trials.length,new Set(trials.map(x=>x.bid)).size);
assert.ok(trials.every(x=>x.repeat===1&&x.rate>=.9&&x.rate<=1.1));
assert.ok(plan.entries.every((x,i)=>!x.explore||!plan.entries[i-1]?.explore));
const trace=p.simulatePlaylistThermalTrace(plan.entries,{shape:p.spWarmShape(),startMin:75},3);
assert.ok(Math.abs(trace.endMin-plan.endMin)<1e-8);
const first=items.slice(0,100);
p.notePlaylist(data,first.map(g=>({bid:g.bid,rate:g.idealRate,mods:'',repeat:1})),3,true);
assert.equal(get().candidates.length,72);
const pref=p.scoutPrefs(41);pref.skip[items.at(-1).bid]=true;p.saveScout(41,pref);
assert.equal(get().candidates.length,71);
assert.equal(p.buildUnplayedGemPool({...data,characterId:42}).candidates.length,172);
assert.doesNotMatch(JSON.stringify(p.calibrationData(data,items)),/secret|private|characterId|token/i);
console.log('Radar',items.length,'new',trials.filter(x=>x.explore==='新图').length,'other rates',trials.filter(x=>x.explore==='试速').length,'of',plan.totalRuns,'time share',plan.exploredSec/plan.totalSec);
if(process.argv[2]){
 const src=resolve(process.argv[2],'packages/shared/src/rulesets/mania/4k/skills');
 const names=['speed','stamina','jackspeed','release'];
 const code=names.map(n=>'export {default as '+n+'} from '+JSON.stringify(resolve(src,n+'.ts'))).join(';');
 const out=await build({stdin:{contents:code,resolveDir:src},bundle:true,write:false,format:'esm',platform:'node',nodePaths:[resolve(file,'../node_modules')]});
 const game=await mod(out.outputFiles[0].text);
 let count=0;
 for(const level of [10,35,65,88,110])for(const c of [chart(300,125),chart(580,101,2),chart(440,150,3),chart(750,120,1,true),chart(720,120,2,true)]){
  const lv=p.spEtMappedLevel(level), got=p.notePressure(c.heads,1,{speed:lv,jacks:lv,ln:lv,stamina:lv},11);
  const objs=Array.from(c.heads,(x,i)=>({column:x&7,time:x>>>4,hold:!!(x&8),getId:()=>''+i}));
  const context={notes:objs,keyCount:7,recentNotes:(t,d=1000)=>objs.filter(x=>x.time>=t-d&&x.time<t),npsAt:(t,d=1000,k)=>context.recentNotes(t,d).filter(x=>x.column===k).length};
  const state=()=>Object.fromEntries(names.map(n=>[n,[]]));
  const all=state(),cols=Array.from({length:7},state),sk=names.map(n=>new game[n](level));
  let hot=0;
  for(const note of objs){
   const strains=sk.map(s=>s.analyze(note,context,all,cols[note.column]));
   hot+=strains.some(x=>(Math.max(x.strain,x.release||0)-(x.baseline||0))/(1-(x.baseline||0))>.2);
  }
  const share=Math.min(1,hot/objs.length/.4);
  assert.equal(got.share,share,'skill curves '+[level,c.totalObjs,got.share,share]);count++;
 }
 console.log('Public skill comparisons',count);
}
