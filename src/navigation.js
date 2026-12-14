// Small, static courtyard navigation grid; independent of the renderer.
export function makeNavigator(blocked, limit=17, step=.5) {
  const n=Math.round(2*limit/step)+1, count=n*n;
  const pos=i=>({x:(i%n)*step-limit,z:Math.floor(i/n)*step-limit});
  const free=new Uint8Array(count);
  for(let i=0;i<count;i++){const p=pos(i);free[i]=!blocked(p.x,p.z);}
  const clear=(a,b)=>{const d=Math.hypot(b.x-a.x,b.z-a.z), k=Math.max(1,Math.ceil(d/.08));for(let j=0;j<=k;j++){const t=j/k;if(blocked(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false;}return true;};
  function nearest(p,from=null){let best=-1,dist=Infinity;for(let i=0;i<count;i++){if(!free[i])continue;const q=pos(i),d=(q.x-p.x)**2+(q.z-p.z)**2;if(d<dist&&(!from||clear(from,q))){best=i;dist=d;}}return best;}
  function find(start,end){
    const goal={x:Math.max(-limit,Math.min(limit,end.x)),z:Math.max(-limit,Math.min(limit,end.z))};
    if(clear(start,goal))return [goal];
    const a=nearest(start,start), b=nearest(goal);if(a<0||b<0)return [];
    const g=new Float64Array(count).fill(Infinity), parent=new Int32Array(count).fill(-1), done=new Uint8Array(count), open=new Set([a]);g[a]=0;
    const h=i=>Math.hypot(i%n-b%n,Math.floor(i/n)-Math.floor(b/n));
    let best=a;
    while(open.size){let cur=-1,score=Infinity;for(const i of open){let f=g[i]+h(i);if(f<score){score=f;cur=i;}}open.delete(cur);done[cur]=1;if(h(cur)<h(best))best=cur;if(cur===b){best=b;break;}const x=cur%n,z=Math.floor(cur/n);
      for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;const xx=x+dx,zz=z+dz;if(xx<0||xx>=n||zz<0||zz>=n)continue;const j=zz*n+xx;if(!free[j]||done[j]||!clear(pos(cur),pos(j)))continue;const cost=g[cur]+Math.hypot(dx,dz);if(cost<g[j]){g[j]=cost;parent[j]=cur;open.add(j);}}
    }
    const route=[];for(let i=best;i>=0;i=parent[i]){route.push(pos(i));if(i===a)break;}route.reverse();if(best===b&&clear(pos(b),goal))route.push(goal);
    const smooth=[];let p=start;for(let i=0;i<route.length;){let j=route.length-1;while(j>i&&!clear(p,route[j]))j--;if(!clear(p,route[j]))break;p=route[j];smooth.push(p);i=j+1;}return smooth;
  }
  return {find,clear};
}
