import {basket} from './basket.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const demo=JSON.parse(readFileSync('demo.json','utf8'));
assert.deepEqual(basket(demo),{pence:170,excess:0,tins:3,quantities:[3,0]});
assert.deepEqual(basket({...demo,demand:601}),{pence:200,excess:19,tins:2,quantities:[0,2]});
assert.deepEqual(basket({...demo,demand:1221}),{shortfall:1});
for(const drained of [null,0,1.2,-10,'200',undefined])
  assert.throws(()=>basket({offers:[{...demo.offers[0],drained}],demand:1}));

// Independent oracle. Charge one tin at a time and enumerate every basket.
function brute(offers,demand){
  const rows=[];
  function add(i,grams,cost,qs){
    if(i===offers.length){
      rows.push({pence:cost,excess:grams-demand,tins:qs.reduce((a,b)=>a+b),quantities:qs});
      return;
    }
    const o=offers[i];
    add(i+1,grams,cost,[...qs,0]);
    for(let n=1;n<=o.stock;n++){
      grams+=o.drained;
      if(!o.threeForTwo||n%3) cost+=o.pence;
      add(i+1,grams,cost,[...qs,n]);
    }
  }
  add(0,0,0,[]);
  const candidates=rows.filter(x=>x.excess>=0);
  // Enumeration already orders quantity vectors. A stable sort retains it.
  candidates.sort((a,b)=>a.pence-b.pence||a.excess-b.excess||a.tins-b.tins);
  return candidates[0]??{shortfall:-Math.max(...rows.map(x=>x.excess))};
}
let seed=19;
function pick(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed*n/4294967296)}
for(let i=0;i<4096;i++){
  const offers=Array.from({length:1+pick(4)},()=>({
    drained:1+pick(10),stock:pick(7),pence:pick(8),threeForTwo:pick(2)===1
  }));
  const demand=pick(1+offers.reduce((a,o)=>a+o.drained*o.stock,0)+4);
  assert.deepEqual(basket({offers,demand}),brute(offers,demand),JSON.stringify({offers,demand}));
}
console.log('3 boundaries, 6 invalid yields and 4096 exhaustive comparisons passed.');
