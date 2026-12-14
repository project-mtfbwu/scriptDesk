// Fixed-horizon two-sided normal approximation for independent Bernoulli outcomes,
// equal allocation, alpha .05 and power .80. See Penn State STAT 509, lesson 8.
export function readiness(x){
 if(!Object.values(x).every(Number.isFinite))throw Error('Fill every field.')
 if(x.due!==undefined){
  const {due,cash,confirmed,early}=x
  if(![due,cash,confirmed,early].every(n=>Number.isSafeInteger(n)&&n>=0)||early>confirmed||!due)throw Error('Check whole amounts and award timing.')
  const gap=Math.max(0,due-cash-early)
  return 'First payment gap £'+gap.toLocaleString('en-GB')+'. '+(gap?
   'Keep a fallback until the gap is covered or a deferral is confirmed.':'First payment covered. Check later deadlines and restrictions separately.')
 }
 const {rate,lift,daily,cost,margin,days}=x
 const p=rate/100,q=(rate+lift)/100,m=(p+q)/2
 if(!(p>0&&lift>0&&q<1&&q>p&&daily>0&&margin>0&&cost>=0&&days>0&&[days,daily].every(Number.isSafeInteger)))throw Error('Check traffic, costs and rates. Target must be below 100%.')
 const n=Math.ceil(((1.959964*Math.sqrt(2*m*(1-m))+.841621*Math.sqrt(p*(1-p)+q*(1-q)))/(q-p))**2)
 if(!Number.isSafeInteger(n)||Math.min(n*p,n*(1-q))<10)throw Error('Use an exact power analysis for these inputs.')
 const needed=Math.ceil(2*n/daily),orders=Math.ceil(cost/margin)
 if(!Number.isSafeInteger(orders))throw Error('Check unit contribution.')
 return 'About '+n.toLocaleString('en-US')+' visitors per arm · '+needed+' days · '+orders+' extra retained orders to cover the cost. '+(needed>days?
 'Traffic is too low for this window. Run a comprehension check without claiming a sales effect.':'Volume looks feasible. Predefine the endpoint and wait for returns before deciding.')
}
