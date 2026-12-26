globalThis.fetch=async()=>{throw Error("offline")};
import fs from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import initSqlJs from 'sql.js';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const load=s=>import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'));
const source=fs.readFileSync(resolve(root,'addon.js'),'utf8');
const api='fitInterval,skillGeneKey,SKILLS_7K,metaCache,analyzeDatabase,skillVector,affinityOf,advanceHeld,readBook,saveObserved,spWarmShape,stepWarmupMinutes,buildOptimalSchedule,spPrestigeAdvice,historyKey,checkedEntries,normalizeLiveProfile,progressionPoint,syncProgress,spEffectiveLevelOf,lookupMapSkillXp,spXpForLevel';
const app=async i=>load(source+'\nexport {'+api+'};\n// session '+i);
const p=await app(1);
const mem=new Map();
globalThis.localStorage={getItem:key=>mem.get(key)??null,setItem:(k,v)=>mem.set(k,v)};
let game;
if(process.argv[2]){
 const src=resolve(process.argv[2],'packages/shared/src');
 const code=['xp','upgrades','big'].map(x=>'export * from '+JSON.stringify(resolve(src,x+'.ts'))+';').join('\n');
 const g=await build({stdin:{contents:code,resolveDir:root},bundle:true,write:false,format:'esm',platform:'node',nodePaths:[resolve(root,'node_modules')]});
 game=await load(g.outputFiles[0].text);
}
const SQL=await initSqlJs();
const db=new SQL.Database();
globalThis.window={db:{read:f=>f(db),write:f=>f(db),saved:async()=>{}}};
const sql=fs.readFileSync(resolve(root,'scripts/web-test.mjs'),'utf8').split('db.run('+String.fromCharCode(96))[1].split('INSERT INTO playlist VALUES')[0];
db.run(sql);
const baseTime=Date.now();
let clock=baseTime-24*3600000;
const realNow=Date.now;
Date.now=()=>clock;
const skills=Object.fromEntries(p.SKILLS_7K.map(sk=>[sk,{xp_level:0,xp:'0',total_xp:'0',level:0,progress:0,upgrades:0,prestige:0,overdrive:'0',xp_multipliers:{total:'1'}}]));
skills.speed.prestige=1;
const state={character_id:78,generation:1,skills,warmup:{bar:.48,level:1},fatigue:{minutes:76,level:0}};
const host={api:{me:async()=>structuredClone(state)},state:{current:()=>({})},ruleset:{current:()=>'mania7k'}};
const refresh=async plugin=>{
 for(let bid=1;bid<=12;bid++) plugin.metaCache.set(bid,{keys:7,sr:3+bid/5,dur:180,objects:400+120*bid});
 const result=await plugin.analyzeDatabase(host,null,{forceProfile:true});
 assert.ok(result.personal, JSON.stringify([result.personalError,result.characterId]));
 return result;
};
const insert=r=>{
 db.run("INSERT INTO score VALUES(?,?,78,1,'',?,0.986,'S',200,1,0)",[r.id,r.bid,r.at]);
 db.run("INSERT INTO score_xp VALUES(?,?)",[r.id,JSON.stringify(r.g)]);
};
const batch=[], startLevels=[];
const simulate=(id,g)=>{
 const bid=id%12+1;
 clock+=212000;
 startLevels.push(p.spEffectiveLevelOf({level:skills.speed.xp_level,xp:+skills.speed.xp,prestige:1}));
 batch.push({id,bid,g,at:clock-500});
 for(const [sk,value] of Object.entries(g)){
  const s=skills[sk],held=[s.xp_level,Number(s.xp),Number(s.total_xp)];
  if(game){
   const ref=game.gainLevels(held[0],held[1],value);
   s.xp_level=ref.level;s.xp=String(ref.xp.round().toNumber());
  }else{
   p.advanceHeld(held,value);s.xp_level=held[0];s.xp=String(held[1]);
  }
  s.total_xp=String(Number(s.total_xp)+value);s.level=s.xp_level+s.prestige;
 }
 state.fatigue.at=new Date(clock-450).toISOString();
};
const first=await refresh(p);
assert.ok(first.personal.anchored);
const n=200;
for(let i=1;i<=n;i++)simulate(i,{speed:100+i%11,ln:45,focus:14,stamina:30,accuracy:8});
for(const row of batch.slice(0,37)) insert(row);
const partial=await refresh(await app(2));
assert.equal(partial.personal.waiting,1);
assert.equal(partial.personal.sync,0);
assert.equal(partial.totalPlays,37);
clock+=1000;
for(const row of batch.slice(37)) insert(row);
const active=await app(3);
const full=await refresh(active);
assert.equal(full.personal.waiting,0);
assert.equal(full.personal.sync,n);
assert.equal(full.personal.live,0);
assert.equal(full.totalPlays,n);
assert.ok(full.personal.near>0 && full.personal.near<n);
const book=active.readBook(78);
for(let i=0;i<n;i++) assert.ok(Math.abs(book.rows[i].v[1][0]-startLevels[i])<.00051);
assert.equal((await refresh(active)).personal.sync,n);
assert.ok(full.rankings.speed.some(x=>x.calibrationCount>0));
const plan=p.buildOptimalSchedule(full,{hours:4,targetSkills:['speed'],keepPeakWarmup:false});
assert.ok(plan.projectedSpeed>startLevels.at(-1));
assert.ok(plan.entries.length>0 && plan.entries.every(x=>x.rate===1));
console.log('Unattended session',n,'matched;',full.personal.near,'near current levels; effective Speed',startLevels[0],startLevels.at(-1).toFixed(3));
db.run('UPDATE score_xp SET scoreId=scoreId+1000; UPDATE score SET id=id+1000;');
assert.equal((await refresh(active)).personal.sync,n);
clock+=1000;
skills.speed.prestige=2;skills.speed.xp_level=0;skills.speed.xp='0';
const reset=await refresh(active);
assert.ok(reset.personal.note.includes('转生'));
assert.equal(reset.passStats.charSkills.speed,2);
assert.equal(reset.personal.near,0);
assert.ok(reset.passStats.comboPassStats.size===0);
assert.equal(reset.totalPlays,n);
clock+=212000;
const record={id:78,v:p.skillVector(reset.skillDetails),play:{beatmapId:1,rate:1,mods:[],startedAt:clock-50000,endsAt:clock+80000}};
assert.ok(p.saveObserved(record,{beatmapId:1,endedAt:clock},true));
assert.ok(!p.saveObserved(record,{beatmapId:1,endedAt:clock},true));
const failed=await refresh(active);
assert.equal(failed.personal.fail,1);
assert.equal(failed.passStats.comboPassStats.get('1|1|').pass,0);
assert.equal(failed.totalPlays,n);
state.character_id=79;clock+=1000;
const other=await refresh(active);
assert.equal(other.personal.sync+other.personal.live,0);
assert.equal(other.totalPlays,0);
assert.equal(p.spPrestigeAdvice('focus',{level:100,prestige:0}).tag,'非冲榜可转');
assert.equal(p.spPrestigeAdvice('focus',{level:100,prestige:0},{genetics:{picks:['focus']}}).tag,'按基因可转');
assert.equal(p.spPrestigeAdvice('memory',{level:100,prestige:0}).tag,'建议转生');
assert.equal(p.spPrestigeAdvice('stamina',{level:100,prestige:0,upgrades:2}).tag,'重算热身');
const edge=[0,0,0];p.advanceHeld(edge,100);assert.deepEqual(edge,[0,100,100]);p.advanceHeld(edge,1);assert.deepEqual(edge,[1,1,101]);
// An aggregate endpoint only constrains a shared offset. Unusable endpoints do not calibrate.
const genes={picks:['speed'],genes:[]};
const a={g:p.skillGeneKey(genes),m:75,time:clock,state:Array.from({length:10},()=>[30,0,1000,0,0])};
const seq=[],k='1|1|';
const pace={estimatedByKey:new Map([[k,.49]])};
let m=a.m;
for(let i=1;i<=9;i++){
 seq.push({k,at:clock+i*212000,gains:{speed:45}});
 m=p.stepWarmupMinutes(m,.505,3,.5,p.spWarmShape()).nextMin;
}
const end={g:a.g,m,time:seq.at(-1).at,at:seq.at(-1).at};
assert.ok(Math.abs(p.fitInterval(a,end,seq,seq,pace,genes)-.0075)<.00001);
assert.equal(p.fitInterval(a,{...end,m:0},seq,seq,pace,genes),null);
assert.equal(p.fitInterval(a,{...end,g:'changed'},seq,seq,pace,genes),null);
assert.equal(p.fitInterval(a,{...end,time:end.time+200000},seq,seq,pace,genes),null);
assert.equal(p.fitInterval(a,end,seq,seq.slice(1).concat({at:seq[0].at}),pace,genes),null);
console.log('Passed offline heat fit and rejection rules.');
Date.now=realNow;
db.close();
console.log('Passed partial sync, restart, per-play level reconstruction, ID rebuild, duplicate result, failure, role isolation and prestige checks.');
