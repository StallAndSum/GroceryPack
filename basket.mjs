import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

function compare(a,b) {
  for(let i=0;i<a.length;i++) if(a[i]!==b[i]) return a[i]-b[i];
  return 0;
}

// Retain a single winner at each exact weight. All future promotions are
// independent of the previous types, so replacing a loser cannot hurt.
export function basket({demand,offers}) {
  function check(n,min,max) {
    if(!Number.isInteger(n)||n<min||n>max) throw RangeError('Unsupported integer quantity');
  }
  check(demand,0,1000000);
  if(!Array.isArray(offers)) throw TypeError('Expected a list of offers');
  check(offers.length,1,10);
  let available=0;
  for(const o of offers) {
    check(o.drained,1,5000);
    check(o.stock,0,20);
    check(o.pence,0,100000);
    if(typeof o.threeForTwo!=='boolean') throw TypeError('Missing promotion flag');
    available+=o.stock*o.drained;
  }
  if(available<demand) return {shortfall:demand-available};
  let states=new Map([[0,[0,0]]]);
  for(const {drained,pence,stock,threeForTwo} of offers) {
    const next = new Map();
    for(const [weight,[cost,count,...vector]] of states) {
      for(let q=0;q<=stock;q++) {
        const g=weight+q*drained;
        const paid=q-(threeForTwo ? Math.floor(q/3) : 0);
        const row=[cost+paid*pence,count+q,...vector,q];
        if(!next.has(g)||compare(row,next.get(g))<0) next.set(g,row);
        if(g>=demand) break; // More tins cannot reduce cost or excess.
      }
    }
    states=next;
  }
  let best;
  for(const [g,[p,...tail]] of states) {
    if(g<demand) continue;
    const score=[p,g-demand,...tail];
    if(!best||compare(score,best)<0) best=score;
  }
  const [pence,excess,tins,...quantities]=best;
  return {pence,excess,tins,quantities};
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const input=JSON.parse(readFileSync(process.argv[2]||'demo.json','utf8'));
  if(process.argv[3]!==undefined) input.demand=Number(process.argv[3]);
  console.log(JSON.stringify(basket(input)));
}
