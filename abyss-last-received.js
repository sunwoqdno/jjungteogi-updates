/* Last verified observation checked on the private test screen. No account data. */
((root)=>{
'use strict';
const record=Object.freeze({
 server:'네자칸',opponent:'카이시넬',
 matchedFrom:Date.parse('2026-12-09T10:00:00+09:00'),
 expires:Date.parse('2026-12-16T10:00:00+09:00'),
 observedAt:Date.parse('2026-12-15T14:52:08+09:00'),
 owners:Object.freeze({1001:'elyos',1002:'elyos',1003:'asmodian',2001:'elyos',2002:'asmodian',2003:'asmodian'})
});
const positions=[1002,1001,1003,2003,2001,2002];
function lastReceived(schedule,realm,now,matchRange,cycleExpiry){
 if(realm!==record.server||!Number.isSafeInteger(now)||now<record.observedAt||now>=record.expires)return null;
 const range=matchRange?.(schedule?.matching);
 if(!range||range.from!==record.matchedFrom||now>=range.until)return null;
 const pairing=schedule.matching.groups?.find(g=>[g.west,g.east].includes(realm));
 if(!pairing||![pairing.west,pairing.east].includes(record.opponent))return null;
 const match={left:record.server,right:record.opponent,startsAtMs:range.from,endsAtMs:Math.min(record.expires,range.until)};
 if(now>=(cycleExpiry?.(schedule,realm,match,record.observedAt)??match.endsAtMs))return null;
 return {match,rows:positions.map(artifactId=>({artifactId,ownerFaction:record.owners[artifactId],observedAtMs:record.observedAt}))};
}
if(typeof module==='object')module.exports={lastReceived};
if(!root?.document)return;
const read=(realm,now=Date.now())=>lastReceived(root.SCHEDULE,realm,now,root.JjungLiveContract?.matchRange,root.JjungArtifactCycleExpiry);
root.JjungArtifactLastReceived=read;
})(typeof window==='undefined'?null:window);
