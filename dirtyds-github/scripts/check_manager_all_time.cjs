const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const pub=path.resolve(__dirname,'../public'),ctx=vm.createContext({console,Intl});
for(const file of ['rulebook','engine','manager-all-time-media','manager-all-time'])vm.runInContext(fs.readFileSync(path.join(pub,'assets/js',file+'.js'),'utf8'),ctx);
const {LeagueRules:R,LeagueEngine:E,ManagerAllTime:A,ManagerAllTimeMedia:M}=ctx;
const seasons=Object.keys(R.seasons).map(y=>E.season(JSON.parse(fs.readFileSync(path.join(pub,'data/league',y+'.json'),'utf8'))));
assert.ok(seasons.every(s=>!s.errors.length));
const owners=[...new Set(seasons.flatMap(s=>Object.keys(s.teams)))];
let slots=0;
for(const o of owners){
 const list=A.lineup(seasons,o,'all');assert.equal(list.length,R.slug==='dirtyd'?10:9);
 const used=list.filter(p=>p.id);assert.equal(new Set(used.map(p=>p.id)).size,used.length);
 assert.equal(new Set(used.map(p=>A.norm(p.name))).size,used.length);
 for(const p of used){
  const starts=seasons.flatMap(s=>s.rows.filter(r=>r.owner===o).flatMap(r=>r.st.filter(x=>A.playerKey(x)===p.id)));
  assert.equal(starts.length,p.starts);assert.equal(starts.reduce((n,x)=>n+x.points,0),p.points);
  const eligible=p.slot==='SUPER_FLEX'?['QB','RB','WR','TE']:p.slot==='FLEX'?['RB','WR','TE']:[p.slot];assert.ok(p.positions.some(x=>eligible.includes(x)));
  assert.ok(M[p.id],p.name+' missing media entry');
  const image=M[p.id].action||M[p.id].portrait||M[p.id].logo;assert.ok(fs.existsSync(path.join(pub,image)),p.name+' missing image');slots++;
 }
}
if(R.slug==='dirtyd'){const brent=A.lineup(seasons,'Brent');assert.equal(brent.find(p=>p.name==='Justin Jefferson').points,136994);}
console.log(R.slug+': '+owners.length+' managers, '+slots+' populated starting slots; starter totals, unique identities, positions, and local images verified.');
