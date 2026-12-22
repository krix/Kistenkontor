const L=require('../levels.js'),S=require('../solver.js');let bad=0,mx=0,un=0,nul=0,tot=0,falseDead=0;
L.forEach(([m,sol],i)=>{const rows=m.split('|'),w=rows[0].length,h=rows.length,f=new Uint8Array(w*h),goals=[],b=[];let p;rows.forEach((r,y)=>[...r].forEach((c,x)=>{const k=y*w+x;if(c!='#'&&c!='_'){f[k]=1;if('.*+'.includes(c))goals.push(k);if('$*'.includes(c))b.push(k);if('@+'.includes(c))p=k}}));
 // geschlossen?
 const D=[-1,1,-w,w];for(let k=0;k<w*h;k++)if(f[k]){const x=k%w,y=k/w|0;if(!x||!y||x==w-1||y==h-1)bad++,console.log('offen',i)}
 const T=S.topo({w,h,floor:f,goals});const sb=[...b];let q=p;
 for(const c of sol){const d='lrud'.indexOf(c.toLowerCase()),n=q+D[d];const j=b.indexOf(n);if(!f[n]||(j>=0)!==(c<'a')){bad++;console.log('zug',i);break}if(j>=0){const t=n+D[d];if(!f[t]||b.includes(t)){bad++;break}b[j]=t;const occ=new Uint8Array(T.n);b.forEach(x=>occ[T.id[x]]=1);if(S.stuck(T,occ,T.id[t]))falseDead++}q=n}
 if(!b.every(x=>goals.includes(x))||b.length!==goals.length){bad++;console.log('ungelöst',i)}
 let t=Date.now(),r=S.solve(T,sb.map(x=>T.id[x]),T.id[p]);t=Date.now()-t;tot+=t;if(t>mx)mx=t;if(!r.ok){nul++;console.log('solver',i,r,t)}
 else{const bb=sb.map(x=>T.id[x]);for(const m of r.pushes){const j=bb.indexOf(m.from);bb[j]=T.nb[m.dir][m.from]}if(!bb.every(x=>T.isGoal[x])){bad++;console.log('solverlösung falsch',i)}}
 // zufällig verfahren
 let c=[...sb],z=p,rnd=i*7+1;const R=n=>(rnd=(rnd*1103515245+12345)&0x7fffffff)%n;for(let k=0;k<150;k++){const d=R(4),n=z+D[d];if(!f[n])continue;const j=c.indexOf(n);if(j>=0){const t=n+D[d];if(!f[t]||c.includes(t))continue;c[j]=t}z=n}
 t=Date.now();r=S.solve(T,c.map(x=>T.id[x]),T.id[z]);t=Date.now()-t;if(t>mx)mx=t;if(r.ok===false)un++;if(r.ok===null){nul++;console.log('limit',i,t)}});
console.log({n:L.length,bad,falseDead,mxMs:mx,avg:tot/L.length,unlösbarErkannt:un,nul});
