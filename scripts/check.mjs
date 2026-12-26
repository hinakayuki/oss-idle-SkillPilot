globalThis.fetch=async()=>{throw Error("offline")};
// Node 22+. With an oss-idle checkout, compare against its actual modules.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import initSqlJs from 'sql.js';
import { build } from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(resolve(here,'../addon.js'),'utf8');
const names = 'warmupStageOf,peakCaption,overwritePlaylistById,lookupMapSkillXp,speedCapacity,heatRate,restMinutes,stepWarmupMinutes,spWarmShape,spWarmthAt,spFatigueOf,spXpKept,spExtractWarmGenes,speedSteps,legalRate,unlockedRates,checkedEntries,normalizeMods,queueDelay,buildOptimalSchedule,simulatePlaylistThermalTrace,simulatePlaylistSequentialEta,recommendNewMapRate,saveNativePlaylist,loadNativePlaylists,analyzeDatabase,learnPlay,physicalBand,strainIndex,metaCache,normalizeLiveProfile,decodePlaylistCode,encodePlaylistCode,mindFactor,spPlayLevel,spEffectiveLevelOf,spPrestigeAdvice,SKILLS_7K,MINDBLOCK_IMMUNE_7K';
const mod = text => import('data:text/javascript;base64,'+Buffer.from(text).toString('base64'));
const p = await mod(src+'\nexport {'+names+'};');
const near = (a,b,e=1e-8) => assert.ok(Math.abs(a-b)<e, [a,b,e].join(' '));
const mem = new Map();
globalThis.localStorage = {getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};
assert.equal(p.queueDelay(),30);
mem.set('autopilotDelay','6');mem.set('autopilotDelay:mania7k','17');assert.equal(p.queueDelay(),17);
mem.clear();
const gs=[{}, {strainRate:.25,restRate:.5,warmHold:50,warmRate:.5},
	{strainRate:.6,restRate:1.5,warmHold:110,warmRate:1.5},
	{strainRate:1.25,restRate:2.5,warmHold:250,warmRate:2.5}];
assert.deepEqual(p.spExtractWarmGenes({genes:{longSets:4,wellRested:2,stayWarm:3,quickWarmup:2},picks:[{skill:'speed'},{skill:'stamina'}]}),
	{strainRate:.05*4*1.5,restRate:.1*2*1.5,warmHold:45,warmRate:.1*2*1.5});
assert.deepEqual(p.unlockedRates(1),[.95,1,1.05]);
assert.equal(p.legalRate(.8,1),.95);
assert.equal(p.legalRate(1.4,1),1.05);
assert.equal(p.legalRate(1.03,3),1.05);
assert.equal(p.speedSteps({upgrades:0,prestige:1}),1);
assert.equal(p.normalizeMods("HR,EZ,RT,FL,JT,NF"),"HR,JT,RT");
assert.equal(p.spPrestigeAdvice('speed',{level:100,upgrades:10,prestige:0}).tag,'倍速将收窄');
assert.equal(p.spPlayLevel({level:0,playLevel:103.55,prestige:1}),103.55);
near(p.mindFactor(25),.25);
assert.equal(p.heatRate(1),3);
assert.equal(p.heatRate(.2),-1);
assert.equal(p.stepWarmupMinutes(420,1,5,.5,p.spWarmShape()).nextMin,419.5);
if(process.argv[2]){
	const game=resolve(process.argv[2],'packages/shared/src');
	const entryPoints=['fatigue','rate','mindblock','addonRules','mods','xp','rulesets/mania/4k/skills/levelCurve'];
	const code="export {default as Speed} from "+JSON.stringify(resolve(game,"rulesets/mania/4k/skills/speed.ts"))+";"+entryPoints.map(n=>'export * from '+JSON.stringify(resolve(game,n+'.ts'))+';').join('\n');
	const out=await build({stdin:{contents:code,resolveDir:here},bundle:true,write:false,format:'esm',platform:'node',nodePaths:[resolve(here,'../node_modules'),resolve(here,'../../node_modules')]});
	const g=await mod(out.outputFiles[0].text);
	const stage=await build({entryPoints:[resolve(game,'../../client/src/gameplay/warmupStage.ts')],alias:{'@oss-idle/shared/fatigue':resolve(game,'fatigue.ts')},bundle:true,write:false,format:'esm',platform:'node'});
	const ui=await mod(stage.outputFiles[0].text);
	for(const b of [0,.19999,.2,.39999,.4,.59999,.6,.79999,.8,1])assert.equal(p.warmupStageOf(b).id,ui.warmupStage(b));
	for(const u of [0,5,10,11,20])for(const genes of gs){
		const sh=p.spWarmShape(u,genes);
		assert.deepEqual(sh.curve,g.warmupCurve(u,genes));
		for(const m of [sh.peakFrom-.0001,sh.peakFrom+.0001,sh.peakTo-.0001,sh.peakTo+.0001]){
			assert.equal(m>=sh.peakFrom&&m<sh.peakTo,ui.warmupStage(g.warmupBar(m,u,genes))==='peak');
		}
	}
	assert.match(p.peakCaption({shape:p.spWarmShape(10),staminaUpgrades:10,hasGenes:true}),/11.78–183.96/);
	console.log('Game client stage boundaries and stamina gear passed.');
	assert.deepEqual(g.addonViolations(src),[]);
	for(const level of [0,1,9,35,89,90,100,109,110,200])for(const prestige of [0,1,5])
		for(const t of [0,.25,.9999,1]){
			const xp=g.xpForLevel(level).toNumber()*t;
			near(p.spEffectiveLevelOf({level,xp,prestige}),g.effectiveLevelOf(level,xp,prestige));
			near(p.speedCapacity({level,xp,prestige}),g.Speed.computeForLevel(g.mapLevel(g.effectiveLevelOf(level,xp,prestige))).nps);
		}
	let checks=0;
	for(let a=0;a<=15;a++)for(let b=0;b<=12;b++){
		const k=p.speedSteps({upgrades:a,prestige:b});
		assert.deepEqual(p.unlockedRates(k),g.rateSteps(g.rateUnlocks(a,b)));
		for(let i=5;i<=80;i++){
			const r=i/40;
			assert.equal(p.legalRate(r,k),g.allowedRate(r,a+b));checks++;
		}
	}
	console.log('Game rate matches:',checks);
	for(let i=0;i<=51;i++) near(p.mindFactor(i),g.mindblockFactor(i));
	for(const x of ['HR,EZ,RT,RT,FL,JT,NF','HD,NF,SD,PF,EZ','NM','NF,HR,RT'])
		assert.equal(p.normalizeMods(x),g.modsFor(g.cleanMods(x.split(',')),'mania7k').join(','));
	let n=0;
	for(const genes of gs)for(const u of [0,1,5,10,11,18,44]){
		const sh=p.spWarmShape(u,genes);
		for(let i=0;i<=420;i+=3){
			near(sh.barAt(i),g.warmupBar(i,u,genes));
			near(sh.minutesAtBar(sh.barAt(i)),i);
			near(p.spWarmthAt(i,sh.curve),g.warmup(i,u,genes));
			near(p.spXpKept(p.spFatigueOf(i)),g.fatigueXp(g.fatigueLevel(i)));
			for(const share of [0,.2,.34,.455,.52,.62,.8,.96,1])for(const gap of [0,.05,.5,2]){
				const len=3.25;
				const t=p.stepWarmupMinutes(i,share,len,gap,sh,genes);
				const settled=g.afterPlay({at:0,minutes:i},len,len*share,len*60000+2000,genes,u);
				near(t.settled,settled.minutes);
				near(t.nextMin,g.restedFatigue(settled,settled.at+gap*60000,genes,u));
				n++;
			}
		}
	}
	console.log('Game fatigue matches:',n,'; add-on violations: 0');
}
const item=(bid,share,rate=1,xp=100,effDur=180)=>({bid,rate,rawMods:'',plays:3,medXp:xp,peakXp:xp,
	medGains:{speed:xp},effDur,avgAcc:98,avgMiss:2,avgPp:140,strainShare:share,effSr:5,version:'Test',title:'Map '+bid});
const d={skills:p.SKILLS_7K,immuneSet:p.MINDBLOCK_IMMUNE_7K,ruleset:'mania7k',
	skillDetails:{speed:{upgrades:0,prestige:1,level:0}},warmup:{live:true,minutes:75},
	passStats:{safeSr:6,steps:1},rankings:{speed:[]}};
for(let i=0;i<90;i++)d.rankings.speed.push(item(i+1,[.22,.48,.53,.59,.76,.91][i%6],1,100+i%7,113+(i*37)%143));
const run=(data,cfg={})=>p.buildOptimalSchedule(data,{hours:4,targetSkills:['speed'],...cfg});
for(const hours of [4,8,12,24])for(const delay of [3,30,120]){
	const plan=run(d,{hours,gapSec:delay});
	assert.ok(plan.totalSec>=hours*3600*.97);
	assert.equal(plan.exitSec,null);
	assert.ok(plan.peakRatio===1 && plan.maxBar<.6 && plan.minBar>=.4);
	assert.ok(plan.entries.every(e=>[.95,1,1.05].includes(e.rate)));
	const trace=p.simulatePlaylistThermalTrace(plan.entries,{shape:p.spWarmShape(),startMin:75},delay);
	near(trace.endMin,plan.endMin);
	near(trace.maxBar,plan.maxBar);
	assert.equal(trace.totalRuns,plan.totalRuns);
	console.log(hours,delay,plan.totalRuns,plan.endMin.toFixed(3),plan.exitSec);
}
// A rapid level gain changes density preference. Only upgrades widen the rate grid.
p.metaCache.set(1231,{objects:900});p.metaCache.set(1232,{objects:3500});
const recovery=(level,upgrades)=>run({...d,skillDetails:{speed:{level,xp:0,playLevel:111,prestige:1,upgrades}},
	rankings:{speed:[item(1231,.51,1,80),item(1232,.51,1,140),item(1233,.51,1.35,260)]}},{keepPeakWarmup:false});
assert.equal(recovery(0,0).entries[0].bid,1231);
assert.equal(recovery(90,0).entries[0].bid,1232);
assert.equal(recovery(90,0).steps,1);
assert.equal(recovery(90,6).entries[0].rate,1.35);
assert.equal(recovery(90,6).steps,7);
p.metaCache.delete(1231);p.metaCache.delete(1232);
for(const start of [0,40,178,320,420]){
	const plan=run({...d,warmup:{live:true,minutes:start}});
	assert.ok(plan.totalRuns>0 && plan.entered);
}
const single=(list,minutes=75,extra={})=>run({...d,warmup:{live:true,minutes},rankings:{speed:list}},extra);
assert.equal(single([item(1,.6,1.5,1000),item(1,.4,1,15)]).entries[0].rate,1);
assert.equal(single([item(1,.6,1.5)]).entries[0].rate,1.05);
assert.equal(single([item(1,.4,.6)]).entries[0].rate,.95);
assert.equal(single([item(1,1)],0).short,true);
assert.equal(single([item(1,1)],p.spWarmShape().peakTo-1).totalRuns,0);
assert.equal(single([item(1,0)],0).totalRuns,0);
assert.equal(single([item(1,0)],0,{keepPeakWarmup:false}).totalRuns,10);
assert.equal(run(d,{targetSkills:[]}).totalRuns,0);
assert.equal(single([{...item(1,.5),rawMods:'NF'}]).totalRuns,0);
for(const fast of [true,false]){
	const rec=p.recommendNewMapRate({dur:250,sr:8},{...d.passStats,comboPassStats:new Map(),mapRateHistory:new Map(),featureSamples:[]},{fast});
	assert.ok(p.unlockedRates(1).includes(rec.idealRate));
}
const shape=p.spWarmShape(),play={beatmapId:91,rate:1,mods:['RT'],startedAt:Date.now()-183000,endsAt:Date.now()-1000};
const before={id:1,band:p.physicalBand({}),curve:JSON.stringify([shape.curve,{}]),play,start:75};
const after={characterId:1,rawMe:{},skills:{},fetchedAt:play.endsAt+1000,warmup:{at:new Date(play.endsAt).toISOString(),
	minutes:p.stepWarmupMinutes(75,.73,3,.5,shape).settled-1/60}};
assert.ok(p.learnPlay(before,after,shape,{}));
assert.ok(!p.learnPlay(before,after,shape,{}));
near(p.strainIndex(1,{}).get('91|1|RT'),.73);
assert.equal(p.strainIndex(2,{}).size,0);
assert.equal(p.strainIndex(1,{speed:{prestige:1}}).size,0);
const fallback={mapXpFallback:new Map([[1,{recent:{accuracy:[100]}}]])};
for(const [mods,expected] of [['NF',0],['EZ',50],['HR',110],['RT',100]])
	near(p.lookupMapSkillXp(1,1,mods,'accuracy',fallback).xp,expected);
for(const [needXp,ms] of [[50,182000],[150,394000]]) {
	const eta=p.simulatePlaylistSequentialEta({entries:[{bid:91,rate:1,effDur:180,repeat:2}],delaySec:30,skill:'speed',needXp,
		xpPace:{comboXp:new Map([['91|1|',{recent:{speed:[100]}}]])}});
	assert.equal(eta.ms,ms);
}
const SQL=await initSqlJs();
const db = new SQL.Database();
db.run(`CREATE TABLE playlist(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT,createdAt INTEGER,characterId INTEGER,ruleset TEXT);
CREATE TABLE playlist_entry(id INTEGER PRIMARY KEY AUTOINCREMENT,playlistId INTEGER,beatmapId INTEGER,rate REAL,position INTEGER,repeat INTEGER,mods TEXT);
CREATE TABLE character(id INTEGER PRIMARY KEY,local INTEGER,current INTEGER,generation INTEGER,name TEXT,overallLevel INTEGER);
CREATE TABLE character_mania7k(characterId INTEGER,speedUpgrades INTEGER,speedPrestige INTEGER,speedXP TEXT,speed INTEGER);
CREATE TABLE score(id INTEGER PRIMARY KEY,beatmapId INTEGER,characterId INTEGER,rate REAL,mods TEXT,playedAt INTEGER,accuracy REAL,grade TEXT,pp REAL,MISS INTEGER,unranked INTEGER);
CREATE TABLE score_xp(scoreId INTEGER,gains TEXT);
INSERT INTO character VALUES (-1,1,1,1,'guest',1);
INSERT INTO character_mania7k VALUES(-1,0,1,'82',3);`);
globalThis.window={db:{read:fn=>fn(db),write:fn=>fn(db),saved:async()=>{}}};
const args={name:'test',characterId:-1,ruleset:'mania7k',entries:Array.from({length:151},(_,i)=>({bid:100+i,rate:[0,.7,1.3,1.024,1][i%5],mods:'RT,HR',repeat:i===1?100:1}))};
await assert.rejects(p.saveNativePlaylist(args),/刷新/);
const saved=await p.saveNativePlaylist({...args,repair:true});
assert.equal(saved.count,151);
const {playlists}=await p.loadNativePlaylists(-1,'mania7k',{});
assert.equal(playlists[0].entries.length,151);
assert.equal(playlists[0].entries[1].repeat,100);
assert.equal(playlists[0].entries[0].follow,true);
assert.equal(playlists[0].entries[2].rate,1.05);
assert.equal(playlists[0].entries[2].mods,'HR,RT');
const decoded=p.decodePlaylistCode(p.encodePlaylistCode(playlists[0]));
assert.equal(decoded.entries[1].repeat,100);
assert.equal(decoded.entries[0].follow,true);
assert.throws(()=>p.checkedEntries([{bid:5,rate:NaN}],2));
assert.throws(()=>p.checkedEntries([{bid:5,repeat:101}],2));
db.run("CREATE TRIGGER no_write BEFORE INSERT ON playlist_entry WHEN NEW.position = 2 BEGIN SELECT RAISE(ABORT,'reject'); END");
await assert.rejects(p.saveNativePlaylist({...args,repair:true}),/reject/);
assert.equal(db.exec('SELECT COUNT(*) FROM playlist')[0].values[0][0],1);
await assert.rejects(p.overwritePlaylistById({...args,playlistId:1,entries:decoded.entries.slice(0,4)}),/reject/);
assert.equal(db.exec('SELECT COUNT(*) FROM playlist_entry WHERE playlistId=1')[0].values[0][0],151);
db.run('DROP TRIGGER no_write');
for(let i=0;i<60;i++){
	const id=i+1;
	p.metaCache.set(id,{keys:7,sr:5,dur:180,objects:1600});
	db.run("INSERT INTO score VALUES(?,?,-1,1,'',?,0.98,'S',120,1,0)",[id,id,Date.now()-100000+i]);
	db.run("INSERT INTO score_xp VALUES(?,?)",[id,JSON.stringify({speed:22,ln:31})]);
}
const data=await p.analyzeDatabase({});
assert.equal(data.characterId,-1);assert.equal(data.skillDetails.speed.xp,82);
assert.equal(data.recentScores.length,50);assert.equal(data.passStats.steps,1);
assert.equal(data.rankings.speed.length,60);
const plan=run(data,{keepPeakWarmup:false});
assert.ok(plan.totalRuns>0);
globalThis.ossIdle={api:{me:async()=>({character_id:23,skills:{speed:{upgrades:0,prestige:1}}})}};
await assert.rejects(p.saveNativePlaylist({...args,characterId:24,repair:true}),/切换/);
const online=await p.saveNativePlaylist({...args,characterId:23,repair:true});
assert.equal(online.steps,1);
globalThis.ossIdle.api.me=async()=>({character_id:23,skills:{speed:{upgrades:6,prestige:1}}});
assert.equal((await p.saveNativePlaylist({...args,characterId:23,entries:[{bid:1,rate:1.35}]})).steps,7);
globalThis.ossIdle.api.me=async()=>({character_id:23,skills:{speed:{upgrades:0,prestige:2}}});
await assert.rejects(p.saveNativePlaylist({...args,characterId:23,entries:[{bid:1,rate:1.35}]}),/刷新/);
// A non-Speed prestige must invalidate a recommendation, even at 1x.
globalThis.ossIdle.api.me=async()=>({character_id:23,skills:{speed:{upgrades:6,prestige:1},ln:{prestige:1,xp_level:0,upgrades:0}}});
const stale={...args,characterId:23,entries:[{bid:1,rate:1}],scoredSkills:{ln:{prestige:0,level:90,upgrades:3}}};
await assert.rejects(p.saveNativePlaylist(stale),/重置/);
await assert.rejects(p.overwritePlaylistById({...stale,playlistId:1}),/重置/);
db.close();
console.log('Passed planner, measurement, SQLite, sharing, guest and account checks.');
