import { mkdirSync as md, readdirSync as rd, readFileSync as rf, writeFileSync as wf } from 'node:fs';
import { join as jn } from 'node:path';

const ML=72,FWD=new Float64Array(ML*ML);
let BWD=new Float64Array(ML),NBW=new Float64Array(ML);
const W0=new Float64Array(ML),W1=new Float64Array(ML),OUTP=new Float64Array(ML),HARD=new Uint8Array(ML);
const PREF=new Float64Array(ML),ARG=new Int16Array(42*ML);
let DPP=new Float64Array(ML),DPC=new Float64Array(ML);
const LO=new Uint8Array(ML);

const parse=t=>{
const ls=t.trim().split('\n'),[W,H]=ls[0].trim().split(/\s+/).map(Number);
const pc=s=>{const x=s.trim();return x===''||x==='0'?[]:x.split(/\s+/).map(Number);};
return{W,H,R:ls.slice(1,1+H).map(pc),C:ls.slice(1+H,1+H+W).map(pc)};
};

const verify=(p,g)=>{
const{W,H,R,C}=p;
for(let y=0;y<H;y++){
const c=R[y];let k=0,r=0,b=y*W;
for(let x=0;x<W;x++){if(g[b+x]===1)r++;else if(r){if(k>=c.length||c[k++]!==r)return false;r=0;}}
if(r&&(k>=c.length||c[k++]!==r))return false;if(k!==c.length)return false;
}
for(let x=0;x<W;x++){
const c=C[x];let k=0,r=0;
for(let y=0;y<H;y++){if(g[y*W+x]===1)r++;else if(r){if(k>=c.length||c[k++]!==r)return false;r=0;}}
if(r&&(k>=c.length||c[k++]!==r))return false;if(k!==c.length)return false;
}
return true;
};

const fmt=(p,g)=>{
const out=[];
for(let y=0;y<p.H;y++){let s='',b=y*p.W;for(let x=0;x<p.W;x++)s+=g[b+x]===1?'#':'.';out.push(s);}
return out.join('\n')+'\n';
};

const mkNFA=(cl,L)=>{
const tl=[];
for(let j=0;j<cl.length;j++){if(j>0)tl.push(0);for(let z=0;z<cl[j];z++)tl.push(1);}
const M=tl.length,st=new Uint8Array(M+1);st[0]=1;st[M]=1;
for(let s=1;s<M;s++)if(tl[s-1]===0)st[s]=1;
return{c:Int32Array.from(cl),k:cl.length,L,M,S:L-M,T:Uint8Array.from(tl),st,ep:new Int32Array(L+1),fp:new Int32Array(L+1),hf:false};
};

const bpLine=n=>{
const{T,M,S,st,L}=n;if(S<0)return false;
const sd=S+2;FWD.fill(0,0,(L+1)*sd);FWD[0]=1;
for(let x=0;x<L;x++){
const lo=M-(L-x)>0?M-(L-x):0,hi=M<x?M:x,nlo=M-(L-1-x)>0?M-(L-1-x):0,nhi=M<x+1?M:x+1;
const bs=x*sd,nb=(x+1)*sd,a0=W0[x],a1=W1[x];let mx=0;
for(let s=lo;s<=hi;s++){
const v=FWD[bs+s-lo];if(!v)continue;
if(st[s]&&a0>0&&s>=nlo&&s<=nhi){const nv=(FWD[nb+s-nlo]+=v*a0);if(nv>mx)mx=nv;}
if(s<M&&s+1>=nlo&&s+1<=nhi){const aw=T[s]?a1:a0;if(aw>0){const nv=(FWD[nb+s+1-nlo]+=v*aw);if(nv>mx)mx=nv;}}
}
if(!mx)return false;const iv=1/mx;for(let s=nlo;s<=nhi;s++)FWD[nb+s-nlo]*=iv;
}
if(!FWD[L*sd])return false;BWD.fill(0,0,sd);BWD[0]=1;
for(let x=L-1;x>=0;x--){
const lo=M-(L-x)>0?M-(L-x):0,hi=M<x?M:x,nlo=M-(L-1-x)>0?M-(L-1-x):0,nhi=M<x+1?M:x+1;
const bs=x*sd,a0=W0[x],a1=W1[x];let z0=0,z1=0,mx=0;
for(let s=lo;s<=hi;s++){
const fv=FWD[bs+s-lo];let bv=0;
if(st[s]&&s>=nlo&&s<=nhi){const b=BWD[s-nlo];z0+=fv*b;bv+=b*a0;}
if(s<M&&s+1>=nlo&&s+1<=nhi){const b=BWD[s+1-nlo];if(T[s]){z1+=fv*b;bv+=b*a1;}else{z0+=fv*b;bv+=b*a0;}}
NBW[s-lo]=bv;if(bv>mx)mx=bv;
}
if(!z0&&!z1)return false;
if(!z0){HARD[x]=1;OUTP[x]=1;}else if(!z1){HARD[x]=2;OUTP[x]=0;}else{HARD[x]=0;OUTP[x]=z1/(z0+z1);}
if(mx>0){const iv=1/mx;for(let s=lo;s<=hi;s++)NBW[s-lo]*=iv;}
const t=BWD;BWD=NBW;NBW=t;
}
return true;
};

const prepMask=(n,gl)=>{
const{L,ep,fp}=n;ep[0]=0;fp[0]=0;
for(let x=0;x<L;x++){ep[x+1]=ep[x]+(gl[x]===2?1:0);fp[x+1]=fp[x]+(gl[x]===1?1:0);}
n.hf=fp[L]>0;
};

const vit=(n,w)=>{
const{c,k,L,S,ep,fp}=n;if(!k||S<0){LO.fill(0,0,L);return;}
PREF[0]=0;for(let x=0;x<L;x++)PREF[x+1]=PREF[x]+w[x];
const W1s=S+1;let bs=0;
if(!n.hf&&ep[L]===0){
const l0=c[0];for(let t=0;t<=S;t++){DPP[t]=PREF[t+l0]-PREF[t];ARG[t]=t;}bs=l0+1;
for(let j=1;j<k;j++){
const ln=c[j],jW=j*W1s;let bv=-1e300,bt=0;
for(let t=0;t<=S;t++){if(DPP[t]>bv){bv=DPP[t];bt=t;}const s=bs+t;DPC[t]=bv+(PREF[s+ln]-PREF[s]);ARG[jW+t]=bt;}
bs+=ln+1;const tmp=DPP;DPP=DPC;DPC=tmp;
}
}else{
for(let j=0;j<k;j++){
const ln=c[j],jW=j*W1s;let bv=-1e300,bt=-1;
for(let t=0;t<=S;t++){
if(j===0){if(fp[t]===0){bv=0;bt=t;}else{bv=-1e300;bt=-1;}}
else{if(DPP[t]>bv){bv=DPP[t];bt=t;}if(fp[bs+t]!==fp[bs+t-1]){bv=-1e300;bt=-1;}}
const s=bs+t;
if(bt>=0&&ep[s+ln]===ep[s]&&(j<k-1||fp[L]===fp[s+ln])){DPC[t]=bv+(PREF[s+ln]-PREF[s]);ARG[jW+t]=bt;}
else{DPC[t]=-1e300;ARG[jW+t]=-1;}
}
bs+=ln+1;const tmp=DPP;DPP=DPC;DPC=tmp;
}
}
let bt=0,bv=DPP[0];for(let t=1;t<=S;t++)if(DPP[t]>bv){bv=DPP[t];bt=t;}
LO.fill(0,0,L);if(bv<-1e200)return;
for(let j=k-1;j>=0;j--){bs-=c[j]+1;const s=bs+bt;LO.fill(1,s,s+c[j]);bt=ARG[j*W1s+bt];}
};

const lns=(p,rN,cN,bg,bPR,bPC,maxN)=>{
const{W,H}=p,N=W*H,br=new Uint8Array(H),bc=new Uint8Array(W);
for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(bPR[y*W+x]!==bPC[y*W+x]){br[y]=1;bc[x]=1;}
const g=new Uint8Array(N),tr=new Int32Array(N),dr=new Uint8Array(H),dc=new Uint8Array(W);
for(const m of[0,1]){
let tt=0;
for(let y=0;y<H;y++)for(let x=0;x<W;x++){
const i=y*W+x;
if(bg[i]){g[i]=bg[i];tt++;}
else if(m===0?(!br[y]||!bc[x]):(!br[y]&&!bc[x])){const v=bPR[i]===bPC[i]?(bPR[i]?1:2):0;g[i]=v;if(v)tt++;}
else g[i]=0;
}
dr.fill(1);dc.fill(1);
const prop=()=>{
let mv=true;
while(mv){
mv=false;
for(let y=0;y<H;y++){
if(!dr[y])continue;dr[y]=0;
for(let x=0;x<W;x++){const v=g[y*W+x];W0[x]=v===1?0:1;W1[x]=v===2?0:1;}
if(!bpLine(rN[y]))return false;
for(let x=0;x<W;x++)if(HARD[x]&&!g[y*W+x]){const i=y*W+x;g[i]=HARD[x];tr[tt++]=i;dc[x]=1;mv=true;}
}
for(let x=0;x<W;x++){
if(!dc[x])continue;dc[x]=0;
for(let y=0;y<H;y++){const v=g[y*W+x];W0[y]=v===1?0:1;W1[y]=v===2?0:1;}
if(!bpLine(cN[x]))return false;
for(let y=0;y<H;y++)if(HARD[y]&&!g[y*W+x]){const i=y*W+x;g[i]=HARD[y];tr[tt++]=i;dr[y]=1;mv=true;}
}
}
return true;
};
if(!prop())continue;
let nd=0;
const dfs=()=>{
if(++nd>maxN)return null;
let bC=-1,bM=9999;
for(let y=0;y<H;y++){let u=0,fc=-1;for(let x=0;x<W;x++)if(!g[y*W+x]){u++;if(fc<0)fc=y*W+x;}if(u>0&&u<bM){bM=u;bC=fc;}}
for(let x=0;x<W;x++){let u=0,fc=-1;for(let y=0;y<H;y++)if(!g[y*W+x]){u++;if(fc<0)fc=y*W+x;}if(u>0&&u<bM){bM=u;bC=fc;}}
if(bC<0){const o=new Uint8Array(N);for(let i=0;i<N;i++)o[i]=g[i]===1?1:0;return verify(p,o)?o:null;}
const pf=bPR[bC]?1:2;
for(const v of[pf,3-pf]){
const mk=tt;g[bC]=v;tr[tt++]=bC;dr[(bC/W)|0]=1;dc[bC%W]=1;
if(prop()){const r=dfs();if(r)return r;}
while(tt>mk)g[tr[--tt]]=0;dr.fill(0);dc.fill(0);if(nd>maxN)return null;
}
return null;
};
const s=dfs();if(s)return s;
}
return null;
};

const fp1Dfs=(p,rN,cN,bg,pr,mxP,mxD)=>{
const{W,H}=p,N=W*H,g=bg.slice(),tr=new Int32Array(N);
let tt=0;for(let i=0;i<N;i++)if(g[i])tt++;
const dr=new Uint8Array(H).fill(1),dc=new Uint8Array(W).fill(1),rA=new Float64Array(H),cA=new Float64Array(W);
const rb=mk=>{while(tt>mk)g[tr[--tt]]=0;};
const prop=()=>{
let mv=true;
while(mv){
mv=false;
for(let y=0;y<H;y++){
if(!dr[y])continue;dr[y]=0;
for(let x=0;x<W;x++){const v=g[y*W+x];W0[x]=v===1?0:1;W1[x]=v===2?0:1;}
if(!bpLine(rN[y])){rA[y]+=1;return false;}
for(let x=0;x<W;x++)if(HARD[x]&&!g[y*W+x]){const i=y*W+x;g[i]=HARD[x];tr[tt++]=i;dc[x]=1;mv=true;}
}
for(let x=0;x<W;x++){
if(!dc[x])continue;dc[x]=0;
for(let y=0;y<H;y++){const v=g[y*W+x];W0[y]=v===1?0:1;W1[y]=v===2?0:1;}
if(!bpLine(cN[x])){cA[x]+=1;return false;}
for(let y=0;y<H;y++)if(HARD[y]&&!g[y*W+x]){const i=y*W+x;g[i]=HARD[y];tr[tt++]=i;dr[y]=1;mv=true;}
}
}
return true;
};
if(!prop())return null;
if(tt===N){const o=new Uint8Array(N);for(let i=0;i<N;i++)o[i]=g[i]===1?1:0;return verify(p,o)?o:null;}
if(mxP>0){
const uk=[],ru=new Int32Array(H),cu=new Int32Array(W);
for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(!g[y*W+x]){ru[y]++;cu[x]++;}
for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;if(!g[i])uk.push({i,s:Math.min(ru[y],cu[x])-0.1*Math.abs(pr[i]-0.5)});}
uk.sort((a,b)=>a.s-b.s);
const lim=Math.min(mxP,uk.length),sA=new Uint8Array(N);
for(let pi=0;pi<lim;pi++){
const c=uk[pi].i;if(g[c])continue;
const m0=tt;g[c]=1;tr[tt++]=c;dr[(c/W)|0]=1;dc[c%W]=1;
const okA=prop();if(okA)sA.set(g);rb(m0);dr.fill(0);dc.fill(0);
if(!okA){g[c]=2;tr[tt++]=c;dr[(c/W)|0]=1;dc[c%W]=1;if(!prop())return null;continue;}
g[c]=2;tr[tt++]=c;dr[(c/W)|0]=1;dc[c%W]=1;
if(!prop()){rb(m0);dr.fill(0);dc.fill(0);g[c]=1;tr[tt++]=c;dr[(c/W)|0]=1;dc[c%W]=1;if(!prop())return null;continue;}
const ag=[];for(let i=0;i<N;i++)if(!bg[i]&&sA[i]&&sA[i]===g[i])ag.push(i,sA[i]);
rb(m0);dr.fill(0);dc.fill(0);
if(ag.length>0){
for(let k=0;k<ag.length;k+=2){const gi=ag[k],gv=ag[k+1];if(!g[gi]){g[gi]=gv;tr[tt++]=gi;dr[(gi/W)|0]=1;dc[gi%W]=1;}}
if(!prop())return null;
}
if(tt===N){const o=new Uint8Array(N);for(let i=0;i<N;i++)o[i]=g[i]===1?1:0;return verify(p,o)?o:null;}
}
bg.set(g);
}
const rMk=tt;let tNd=0,sNd=0,sCp=120,lIdx=1,flp=false,exh=false;
const luby=i=>{let sz=1,sq=0;while(sz<i+1){sz=2*sz+1;sq++;}while(sz-1!==i){sz=(sz-1)>>1;sq--;i-=sz;}return 1<<sq;};
const pick=()=>{
let bs=Infinity,bc=-1;
for(let y=0;y<H;y++){
let u=0;for(let x=0;x<W;x++)if(!g[y*W+x])u++;
if(u>0){const sc=u/(1+0.1*rA[y]);if(sc<bs){bs=sc;let bcf=-1;for(let x=0;x<W;x++){const idx=y*W+x;if(!g[idx]){const cf=Math.abs(pr[idx]-0.5);if(cf>bcf){bcf=cf;bc=idx;}}}}}
}
for(let x=0;x<W;x++){
let u=0;for(let y=0;y<H;y++)if(!g[y*W+x])u++;
if(u>0){const sc=u/(1+0.1*cA[x]);if(sc<bs){bs=sc;let bcf=-1;for(let y=0;y<H;y++){const idx=y*W+x;if(!g[idx]){const cf=Math.abs(pr[idx]-0.5);if(cf>bcf){bcf=cf;bc=idx;}}}}}
}
return bc;
};
const dfs=()=>{
if(tNd>=mxD||sNd>=sCp)return null;tNd++;sNd++;
if(tt===N){const o=new Uint8Array(N);for(let i=0;i<N;i++)o[i]=g[i]===1?1:0;return verify(p,o)?o:null;}
const c=pick();if(c<0)return null;const pf=pr[c]>=0.5?1:2,v1=flp?3-pf:pf;
for(const v of[v1,3-v1]){
const mk=tt;g[c]=v;tr[tt++]=c;dr[(c/W)|0]=1;dc[c%W]=1;
if(prop()){const r=dfs();if(r)return r;}
rb(mk);dr.fill(0);dc.fill(0);if(tNd>=mxD||sNd>=sCp)return null;
}
return null;
};
while(tNd<mxD&&!exh){
sNd=0;sCp=120*luby(lIdx++);const s=dfs();if(s)return s;
if(sNd<sCp)exh=true;rb(rMk);dr.fill(0);dc.fill(0);flp=!flp;
for(let y=0;y<H;y++)rA[y]*=0.9;for(let x=0;x<W;x++)cA[x]*=0.9;
}
return null;
};

const initSt=p=>{
const{W,H,R,C}=p,N=W*H,rN=R.map(c=>mkNFA(c,W)),cN=C.map(c=>mkNFA(c,H));
const bg=new Uint8Array(N),pr=new Float64Array(N).fill(0.5),g01=new Uint8Array(N);
const dr=new Uint8Array(H).fill(1),dc=new Uint8Array(W).fill(1);let mv=true;
while(mv){
mv=false;
for(let y=0;y<H;y++){
if(!dr[y])continue;dr[y]=0;
for(let x=0;x<W;x++){const g=bg[y*W+x];W0[x]=g===1?0:1;W1[x]=g===2?0:1;}
if(!bpLine(rN[y]))return{p,rN,cN,bg,pr,g01,unk:N,ok:false,bad:true};
for(let x=0;x<W;x++)if(HARD[x]&&!bg[y*W+x]){bg[y*W+x]=HARD[x];dc[x]=1;mv=true;}
}
for(let x=0;x<W;x++){
if(!dc[x])continue;dc[x]=0;
for(let y=0;y<H;y++){const g=bg[y*W+x];W0[y]=g===1?0:1;W1[y]=g===2?0:1;}
if(!bpLine(cN[x]))return{p,rN,cN,bg,pr,g01,unk:N,ok:false,bad:true};
for(let y=0;y<H;y++)if(HARD[y]&&!bg[y*W+x]){bg[y*W+x]=HARD[y];dr[y]=1;mv=true;}
}
}
let unk=0;for(let i=0;i<N;i++){if(!bg[i])unk++;else{g01[i]=bg[i]===1?1:0;pr[i]=g01[i];}}
if(!unk&&verify(p,g01))return{p,rN,cN,bg,pr,g01,unk:0,ok:true,bad:false};
const mr=new Float64Array(N),mc=new Float64Array(N);
for(let i=0;i<N;i++){const v=bg[i]===1?1:bg[i]===2?0:0.5;mr[i]=v;mc[i]=v;}
for(let it=0;it<20;it++){
for(let y=0;y<H;y++){
for(let x=0;x<W;x++){const i=y*W+x,g=bg[i];W0[x]=g===1?0:g===2?1:1-mc[i];W1[x]=g===2?0:g===1?1:mc[i];}
if(!bpLine(rN[y]))return{p,rN,cN,bg,pr,g01,unk,ok:false,bad:true};
for(let x=0;x<W;x++){const i=y*W+x;if(HARD[x]&&!bg[i])bg[i]=HARD[x];mr[i]=bg[i]===1?1:bg[i]===2?0:mr[i]*0.35+OUTP[x]*0.65;}
}
for(let x=0;x<W;x++){
for(let y=0;y<H;y++){const i=y*W+x,g=bg[i];W0[y]=g===1?0:g===2?1:1-mr[i];W1[y]=g===2?0:g===1?1:mr[i];}
if(!bpLine(cN[x]))return{p,rN,cN,bg,pr,g01,unk,ok:false,bad:true};
for(let y=0;y<H;y++){const i=y*W+x;if(HARD[y]&&!bg[i])bg[i]=HARD[y];mc[i]=bg[i]===1?1:bg[i]===2?0:mc[i]*0.35+OUTP[y]*0.65;}
}
unk=0;
for(let i=0;i<N;i++){
if(bg[i]){g01[i]=bg[i]===1?1:0;pr[i]=g01[i];}
else{unk++;const p1=mr[i]*mc[i],p0=(1-mr[i])*(1-mc[i]),b=p1/(p1+p0+1e-30);pr[i]=b;g01[i]=b>=0.5?1:0;}
}
if(verify(p,g01))return{p,rN,cN,bg,pr,g01,unk,ok:true,bad:false};
}
return{p,rN,cN,bg,pr,g01,unk,ok:false,bad:false};
};

const runSt=(st,dS,dI,off,mxP,mxD)=>{
if(st.ok||st.bad)return st.ok;
const{p,rN,cN,bg,pr}=st,{W,H}=p,N=W*H,gl=new Uint8Array(ML);
for(let y=0;y<H;y++){for(let x=0;x<W;x++)gl[x]=bg[y*W+x];prepMask(rN[y],gl);}
for(let x=0;x<W;x++){for(let y=0;y<H;y++)gl[y]=bg[y*W+x];prepMask(cN[x],gl);}
const pR=new Uint8Array(N),pC=new Uint8Array(N),bPR=new Uint8Array(N),bPC=new Uint8Array(N);
const lw=new Float64Array(ML),xR=new Float64Array(N),xC=new Float64Array(N);
let rng=(0x9e3779b9^(off*0x85ebca6b)^(W*2654435761)^(H*2246822519))>>>0||1;
const nxt=()=>{rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return(rng>>>0)/4294967296;};
const bs=[0.68,0.52,0.60,0.46,0.74,0.56,0.64,0.50];
for(let si=0;si<dS;si++){
const aS=off+si;let mD=99999;
for(let i=0;i<N;i++){
const b=pr[i]*2-1;
const v=aS===0?b*0.8+(nxt()-0.5)*0.05:aS<3||(aS&1)===1?b*0.3+(nxt()-0.5)*0.75:(nxt()-0.5)*0.8;
xR[i]=v;xC[i]=v;
}
const bt=bs[aS%bs.length],dp=aS>=3&&aS%3===1;
for(let it=0;it<dI;it++){
for(let y=0;y<H;y++){const rb=y*W;vit(rN[y],xR.subarray(rb,rb+W));pR.set(LO.subarray(0,W),rb);}
let df=0;
for(let x=0;x<W;x++){
for(let y=0;y<H;y++)lw[y]=xC[y*W+x];vit(cN[x],lw);
for(let y=0;y<H;y++){const i=y*W+x,b=LO[y];pC[i]=b;if(b!==pR[i])df++;}
}
if(!df&&verify(p,pR)){st.g01.set(pR);st.ok=true;return true;}
if(df<mD){
mD=df;bPR.set(pR);bPC.set(pC);
if(df<=12&&it>30){const rp=lns(p,rN,cN,bg,bPR,bPC,80);if(rp){st.g01.set(rp);st.ok=true;return true;}}
}
if(dp){
for(let i=0;i<N;i++){
const a=pR[i]?1:-1,c=pC[i]?1:-1,m=0.5*(xR[i]+xC[i]);
const nxR=xR[i]+bt*(c-m),nxC=xC[i]+bt*(a-m),u=0.5*(nxR+nxC),d=0.5*(nxR-nxC)*0.997;
xR[i]=u+d;xC[i]=u-d;
}
}else{
for(let i=0;i<N;i++){const a=pR[i]?1:-1,c=pC[i]?1:-1,m=0.5*(xR[i]+xC[i]);xR[i]+=bt*(c-m);xC[i]+=bt*(a-m);}
}
}
if(mD<=24){const rp=lns(p,rN,cN,bg,bPR,bPC,250);if(rp){st.g01.set(rp);st.ok=true;return true;}}
}
if(mxD>0&&st.unk<=900){const ex=fp1Dfs(p,rN,cN,bg,pr,mxP,mxD);if(ex){st.g01.set(ex);st.ok=true;return true;}}
return false;
};

const I=process.env.MAKEFUN_INPUT_DIR??'/input',O=process.env.MAKEFUN_OUTPUT_DIR??'/output',rem=[];
for(const id of rd(I).sort()){
const p=parse(rf(jn(I,id,'puzzle.txt'),'utf8')),st=initSt(p);
if(!st.ok&&!st.bad)runSt(st,3,1400,0,st.unk<=900?80:0,st.unk<=900?1200:0);
md(jn(O,id),{recursive:true});wf(jn(O,id,'solution.txt'),fmt(p,st.g01));
if(!st.ok&&!st.bad)rem.push({id,st});
}
if(rem.length>0){
const eS=Math.max(2,Math.floor(8/rem.length)),iS=Math.max(400,Math.floor(12000/(rem.length*eS)));
for(const{id,st}of rem){runSt(st,eS,iS,3,st.unk<=900?150:0,st.unk<=900?5000:0);if(st.ok)wf(jn(O,id,'solution.txt'),fmt(st.p,st.g01));}
}
