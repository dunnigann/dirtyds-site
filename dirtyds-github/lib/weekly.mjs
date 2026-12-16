// Postgame editions use the roster in that week's matchup, never today's roster.
export function rankWeek(snapshots,week,identity,model){
 const stats=new Map(),results=new Map(),current=snapshots[week];
 if(!current?.finalized||current.rows.length!==12)throw Error('Waiting for a final slate');
 for(let w=1;w<=week;w++){
  const s=snapshots[w];
  if(!s?.finalized||s.rows.length!==12)throw Error('Missing final week '+w);
  for(const row of s.rows){
   const id=row.roster_id,op=s.rows.find(r=>row.matchup_id!=null&&r.matchup_id===row.matchup_id&&r!==row);
   const pts=r=>Number(r.custom_points??r.points);
   const record=results.get(id)||{w:0,l:0,t:0,pf:0,pa:0};
   if(w<=14){
    if(!op||!Number.isFinite(pts(row)+pts(op)))throw Error('Incomplete match');
    record.pf+=pts(row);record.pa+=pts(op);record[pts(row)>pts(op)?'w':pts(row)<pts(op)?'l':'t']++;
   }
   results.set(id,record);
   for(const [pid,p] of Object.entries(row.players_points||{})){
    if(!Number.isFinite(p))continue;
    const map=stats.get(pid)||new Map();map.set(w,p);stats.set(pid,map);
   }
  }
 }
 const order=[...results.keys()].sort((a,b)=>{const x=results.get(a),y=results.get(b);return 2*(y.w-x.w)+y.t-x.t||y.pf-x.pf||y.pa-x.pa||a-b});
 const teams=current.rows.map(row=>{
  const id=row.roster_id,record=results.get(id),player=pid=>current.players[pid]||{};
  const pool=[...new Set(row.players.map(String))].map(pid=>{
   const p=player(pid),pos=p.position||(/^[A-Z]+$/.test(pid)?'DEF':'');
   const history=[...stats.get(pid)?.values()||[]],last=Array.from({length:4},(_,i)=>stats.get(pid)?.get(week-i)??0);
   const mean=a=>a.reduce((n,v)=>n+v,0)/Math.max(a.length,1);
   const points=.45*mean(history)+.55*mean(last);
   return {id:pid,name:p.full_name||pid,pos,positions:p.fantasy_positions?.length?p.fantasy_positions:[pos],points,available:!['IR','Out','PUP','Suspended'].includes(p.injury_status)};
  });
  const slots=['QB','RB','RB','WR','WR','TE','FLEX','SUPER_FLEX','K','DEF'];
  const best=model.assignLegalLineup(slots,pool);
  const starters=(row.starters||[]).map((pid,i)=>({name:player(pid).full_name||pid,points:row.starters_points?.[i]??row.players_points?.[pid]??0})).sort((a,b)=>b.points-a.points);
  const backup=pool.filter(p=>!(row.starters||[]).includes(p.id)).map(p=>({name:p.name,points:row.players_points?.[p.id]??0})).sort((a,b)=>b.points-a.points);
  const depth=best.backup.filter(p=>['QB','RB','WR','TE'].includes(p.pos)).slice(0,3).reduce((n,p)=>n+p.points,0);
  return {...identity(id,current),roster_id:id,record,standing:order.indexOf(id)+1,average:best.mean,depth,
   detail:{starters,backup,score:row.custom_points??row.points??0,op:current.rows.find(r=>row.matchup_id!=null&&r.matchup_id===row.matchup_id&&r!==row)?.roster_id,core:best.lineup.filter(p=>p.id).sort((a,b)=>b.points-a.points).slice(0,3).map(p=>p.name)}};
 });
 const scale=(t,k)=>{const vals=teams.map(x=>x[k]),min=Math.min(...vals);return (t[k]-min)/(Math.max(...vals)-min||1)};
 for(const t of teams)t.powerScore=40*(12-t.standing)/11+50*scale(t,'average')+10*scale(t,'depth');
 teams.sort((a,b)=>b.powerScore-a.powerScore||a.standing-b.standing);
 teams.forEach((t,i)=>t.rank=i+1);
 return {week,teams};
}


// Tuesdays at 09:00 America/Chicago. All remaining 2026 fantasy rounds fall in CST.
export const releases={15:'2026-12-22T09:00:00-06:00',16:'2026-12-29T09:00:00-06:00',17:'2027-01-05T09:00:00-06:00'};
export function writeEdition(snapshots,w,identity,model){
 const edition=rankWeek(snapshots,w,identity,model);
 for(const t of edition.teams){
  const d=t.detail,op=edition.teams.find(x=>x.roster_id===d.op),a=d.starters.filter(p=>p.name!=='0'),b=d.backup[0];
  const [star,next]=a,core=d.core.slice(0,2).join(' and '),total=d.score.toFixed(2);
  const pair=star&&next?(star.points+next.points).toFixed(2):null;
  const lead=star?star.name+' ('+star.points+')':'an empty lineup';
  const result=op?d.score===op.detail.score?'matched '+op.manager+' on points':(d.score>op.detail.score?'outscored ':'trailed ')+op.manager+' by '+Math.abs(d.score-op.detail.score).toFixed(2):'had no head-to-head game';
  const reserve=b&&b.points>0?b.name+' had '+b.points+' in reserve.':'There was no scoring help on the bench.';
  const record=t.record.w+'–'+t.record.l+(t.record.t?'–'+t.record.t:'');
  const role=t.standing<=2?'a first-round bye':t.standing<=6?'a spot in the title bracket':'a trip to the consolation side';
  const gap=t.standing-t.rank;
  const call=gap>1?'I’d take this roster over its No. '+t.standing+' seed.':gap< -1?'The No. '+t.standing+' finish flatters the current roster.':'The roster grades about where the standings put it.';
  const review={
   Jack:[`Jack spent fourteen weeks earning a Sunday on the couch. I still ran the lineup math. The case for No. ${t.rank} starts with ${core}, and there’s finally a real game next week.`,`Commissioner’s report: Jack ${result}. ${lead} gets the game ball. The audit department would like a word about the bench. ${reserve}`,`The final entry in Jack’s ledger is ${total}. ${lead} did the heavy lifting, but the offseason keeper discussion starts with ${core}.`],
   James:[`MrWick got the one playoff opponent guaranteed to cause zero trouble. The bye came courtesy of a ${record} regular season. ${core} are the two names I’d circle on the scouting report.`,`Back from vacation and straight into a ${total}-point afternoon. James ${result}. ${lead} made the loudest entrance.`,`Roll credits on MrWick. ${lead} headlines the finale, but ${core} get top billing across the recent numbers. James ${result}.`],
   Ben:[`The rematch with Nick is in the books. Ben ${result}. ${lead} was the main course. Here’s the side order: ${reserve}`,`The Cheese Curds put ${total} on the board. ${lead} gets first dibs on the postgame spread. ${call}`,`Ben’s best two starters chipped in ${pair} together. After a ${record} regular season I’d put ${core} on the short list for next year.`],
   Nick:[`Ben got the last word in the regular season. This time Nick ${result}, with ${lead} at the front of the line. ${reserve}`,`My two-man warning label for the Hammers reads ${core}. On the actual scoreboard Nick ${result} with ${total}.`,`Tools down. Nick closed with ${total}, including ${pair} from the top two starters. ${lead} gets the last swing.`],
   Dan:[`The analyst’s top seed and the actual standings had a small disagreement last week. Dan ${result} in the opener. ${lead} supplied the main exhibit.`,`Keep the Bear Goggles on for this one. Dan’s top two starters were worth ${pair}, with ${lead} out front. ${reserve}`,`Dan signed off with ${total} after a ${record} regular season. If I’m pricing next year’s roster, the bidding starts with ${core}.`],
   Tyler:[`A title defense with a very real opponent this week. Tyler ${result}. The leading line belonged to ${lead}. ${call}`,`Pittsburgh’s favorite fantasy front office got ${pair} from its two best starters. ${reserve} The full tab came to ${total}.`,`The champ’s final box score of the season reads ${total}. Tyler ${result}, and ${lead} gets to take the last bow.`],
   Vinny:[`After a year of decimal-point heartbreak I’m rounding nothing. ${total} points for Vinny. ${lead} led the way. ${reserve}`,`Vinny ${result}. I’d still rather negotiate with a used-car dealer than pry ${core} away from this roster.`,`Put the calculator away, Vinny. The final tally was ${total}, with ${lead} setting the pace. ${call}`],
   Brent:[`The LongSpurs earned ${role} at ${record}. That leaves us scouting keepers. ${core} are the first two names in my notebook.`,`Brent’s best two starters supplied ${pair} of ${total}. The bench submitted its own performance review. ${reserve}`,`One last ride for the LongSpurs. Brent ${result}. ${lead} was the headline act, with a longer-term case for ${core}.`],
   Fritz:[`Fritz made it through a ${record} season without changing his number. ${lead} gets the first interview for a spot on next year’s roster. ${reserve}`,`The rebuild committee has a recommendation: start with ${core}. Fritz ${result} this week on a total of ${total}.`,`Close the book and open the auction catalog. Fritz got ${pair} from the two leading starters this week. ${reserve}`],
   Jake:[`RockNFlow came up a win short of eight. This week Jake ${result}, and ${lead} led the box score. I’m watching ${core} for keeper value.`,`Jake’s latest two-man act put up ${pair}. The rest of the cast got him to ${total}. ${reserve}`,`The last track on the album belongs to ${lead}. Jake ${result}. ${call}`],
   Bobby:[`Bobby beat a bye team last week and got ${role} for his trouble. Slim Shiesty’s strongest recent assets are ${core}. ${reserve}`,`Bobby ${result} with ${total}. Somebody get ${lead} the good parking space. ${call}`,`Bobby’s top two chipped in ${pair} on closing night. My first offseason phone call would be about the asking price for ${d.core[0]}.`],
   Jeff:[`El Jefe’s leading scorer this week was ${lead}. The top two combined for ${pair}. At ${record}, Jeff has plenty of time to mull over the supporting cast.`,`Jeff checked in with ${total}. The real question for next year is what it costs to keep ${core} in the building. ${reserve}`,`Exit interview for El Jefe: Jeff ${result}. I’d let ${lead} skip the meeting. ${call}`]
  };
  const offWeek=[
   `The schedule gave ${t.manager} the week off after a ${record} regular season. ${core} still have plenty of work to do.`,
   `No scoreboard for ${t.manager} this week. The depth chart still tells a story: ${core} are the engines of a lineup I’d price at No. ${t.rank}.`,
   `No final matchup for ${t.manager}. I’d spend the winter figuring out how to get ${core} back in the building for less than the price of a used sedan.`
  ];
  if(!core||!review[t.manager])t.blurb=`${t.manager} finished ${record}, good for ${role}. ${call}`;
  else if(!op&&w===15&&['Jack','James','Brent'].includes(t.manager))t.blurb=review[t.manager][0];
  else if(!op&&w===15&&t.manager==='Fritz')t.blurb=`One win, thirteen losses and now a Sunday without an opponent. Fritz finally found a way to stop the bleeding. I’m keeping the phone lines open on ${core}.`;
  else if(!op)t.blurb=offWeek[w-15];
  else if(!pair)t.blurb=`${t.manager} ${result}. ${core} give me more hope than this week’s lineup card. ${call}`;
  else t.blurb=review[t.manager][w-15];
 }
 for(const t of edition.teams)delete t.detail;
 return {...edition,publishedAt:releases[w]};
}


export async function releasedArchive(base,storage,identity,model,now=Date.now()){
 const editions={...base.editions};
 let publishedAt=base.publishedAt;
 for(const [number,date] of Object.entries(releases)){
  if(now<Date.parse(date))break;
  const w=Number(number),key='edition:2026:'+w;
  let edition=await storage.get(key);
  if(!edition){
   const snapshots={};
   for(let i=w;i>0;i--){
    const s=await storage.get('snapshot:2026:'+i);
    if(!s?.finalized||s.rows?.length!==12||new Set(s.rows.map(r=>r.roster_id)).size!==12||
       s.rows.some(r=>r.matchup_id!=null&&(!Number.isFinite(r.custom_points??r.points)||!s.rows.some(other=>other!==r&&other.matchup_id===r.matchup_id))))break;
    snapshots[i]=s;
   }
   if(!snapshots[1])break;
   edition=writeEdition(snapshots,w,identity,model);
   await storage.put(key,edition);
  }
  editions[w]=edition;
  publishedAt=date;
 }
 return {...base,publishedAt,editions,publishedWeeks:Object.keys(editions).map(Number)};
}
