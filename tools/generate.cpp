// Sokoban generator: hill-climb on room + goals, exact backward BFS (pulls), then move-optimal forward BFS
#include <bits/stdc++.h>
#include <immintrin.h>
using namespace std; typedef uint64_t u64;
int W,H; u64 ALL,NL,NR; mt19937 rng;
inline u64 sh(u64 b,int d){switch(d){case 0:return (b&NL)>>1;case 1:return (b&NR)<<1&ALL;case 2:return b>>W;default:return b<<W&ALL;}} // L R U D
inline u64 flood(u64 s,u64 f){u64 p;do{p=s;s|=(sh(s,0)|sh(s,1)|sh(s,2)|sh(s,3))&f;}while(s!=p);return s;}
struct Map{vector<int> t;vector<unsigned>st;unsigned cur=0;size_t m;Map(size_t n):t(n),st(n,0),m(n-1){} void clr(){cur++;}
 static size_t h(u64 k){k^=k>>31;k*=0x9E3779B97F4A7C15ull;k^=k>>29;return k*0xBF58476D1CE4E5B9ull>>20;}};
struct N{u64 b;int par;unsigned char r;};
struct Ev{double score=-1;u64 boxes=0;int rep=0,pushes=0,lines=0,changes=0,states=0;};
static vector<N> q; static Map M(1<<21);
Ev eval(u64 fl,u64 goals,int cap){Ev e;M.clr();q.clear();
 auto add=[&](u64 b,int r,int par){u64 k=_pext_u64(b,fl)|(u64)r<<58; k^=(u64)r*0x123456789ABull; size_t i=Map::h(k)&M.m;while(M.st[i]==M.cur){auto&n=q[M.t[i]];if(n.b==b&&n.r==r)return;i=(i+1)&M.m;}M.st[i]=M.cur;M.t[i]=q.size();q.push_back({b,par,(unsigned char)r});};
 u64 rest=fl&~goals;while(rest){u64 g=flood(rest&-rest,fl&~goals);add(goals,__builtin_ctzll(g),-1);rest&=~g;}
 for(size_t h=0;h<q.size();h++){if((int)q.size()>cap)return e;u64 b=q[h].b,fr=fl&~b,rg=flood(1ull<<q[h].r,fr);
  for(int d=0;d<4;d++){u64 c=rg&sh(b,d^1)&sh(fr,d);while(c){u64 p=c&-c;c^=p;u64 nb=(b^sh(p,d))|p,pl=sh(p,d^1);add(nb,__builtin_ctzll(flood(pl,fl&~nb)),h);}}}
 int n=q.size();e.states=n;int tested=0,deepest=-1;
 for(int i=n-1;i>=0&&tested<40;i--,tested++){int pu=0,li=0,ch=0;u64 lb=0;int ld=-1;for(int x=i;q[x].par>=0;x=q[x].par){u64 A=q[x].b,B=q[q[x].par].b,a=A&~B,b=B&~A;int d=0;for(;d<4;d++)if(sh(a,d)==b)break;pu++;if(a!=lb){ch++;li++;}else if(d!=ld)li++;lb=b;ld=d;}
  if(deepest<0)deepest=pu; if(pu<deepest-3)break;
  int on=__builtin_popcountll(q[i].b&goals);double s=li*1.6+ch*2.6+pu*.3-on*4-__builtin_popcountll(fl)*.35;
  if(s>e.score){e.score=s;e.boxes=q[i].b;e.rep=q[i].r;e.pushes=pu;e.lines=li;e.changes=ch;}}
 return e;}
// move-optimal
string moves(u64 fl,u64 goals,u64 boxes,int pl,size_t cap,size_t&st){vector<u64>Q;vector<unsigned>P;Q.reserve(1<<20);P.reserve(1<<20);size_t ts=1<<22;vector<unsigned>T(ts,~0u);
 auto ins=[&](u64 k,unsigned par){size_t i=Map::h(k)&(ts-1);while(T[i]!=~0u){if(Q[T[i]]==k)return;i=(i+1)&(ts-1);}T[i]=Q.size();Q.push_back(k);P.push_back(par);
  if(Q.size()*2>ts){ts*=2;T.assign(ts,~0u);for(size_t j=0;j<Q.size();j++){size_t i=Map::h(Q[j])&(ts-1);while(T[i]!=~0u)i=(i+1)&(ts-1);T[i]=j;}}};
 int idx[64],inv[64],c=0;for(int i=0;i<64;i++)if(fl>>i&1){idx[i]=c;inv[c++]=i;} u64 G=_pext_u64(goals,fl),m58=(1ull<<58)-1;
 ins(_pext_u64(boxes,fl)|(u64)idx[pl]<<58,~0u);
 for(size_t h=0;h<Q.size();h++){if(Q.size()>cap)return "";u64 k=Q[h];u64 b=_pdep_u64(k&m58,fl);u64 p=1ull<<inv[k>>58];
  if((k&m58)==G){st=Q.size();string s;const char*nm="lrud";size_t x=h;while(P[x]!=~0u){u64 A=Q[x],B=Q[P[x]];u64 pa=1ull<<inv[A>>58],pb=1ull<<inv[B>>58];int d=0;for(;d<4;d++)if(sh(pb,d)==pa)break;char ch=nm[d];if((A&m58)!=(B&m58))ch=toupper(ch);s+=ch;x=P[x];}reverse(s.begin(),s.end());return s;}
  for(int d=0;d<4;d++){u64 n=sh(p,d)&fl;if(!n)continue;u64 nb=b;if(n&b){u64 t=sh(n,d)&fl&~b;if(!t)continue;nb=(b^n)|t;}ins(_pext_u64(nb,fl)|(u64)idx[__builtin_ctzll(n)]<<58,h);}}
 return "";}
int R(int n){return rng()%n;}
int main(int c,char**v){ // seed w h boxes target seconds
 int seed=atoi(v[1]);W=atoi(v[2]);H=atoi(v[3]);int B=atoi(v[4]);double target=atof(v[5]),secs=atof(v[6]);rng.seed(seed*7919+13);
 int n=W*H;ALL=n==64?~0ull:(1ull<<n)-1;u64 c0=0,c1=0;for(int y=0;y<H;y++){c0|=1ull<<y*W;c1|=1ull<<(y*W+W-1);}NL=ALL&~c0;NR=ALL&~c1;
 bool cluster=R(3)>0;int maxF=min(54,n*(66+R(16))/100),cap=B>=6?1000000:B==5?700000:400000;
 auto t0=chrono::steady_clock::now();auto el=[&]{return chrono::duration<double>(chrono::steady_clock::now()-t0).count();};
 auto clus=[&](u64 g){return flood(g&-g,g)==g;};
 u64 F=0,G=0,bF=0,bG=0;Ev cur,best;int stale=0;
 auto ok=[&](u64 f,u64 g){int k=__builtin_popcountll(f);return k<=maxF&&k>=B*2+4&&(g&f)==g&&__builtin_popcountll(g)==B&&flood(g&-g,f)==f&&(!cluster||clus(g));};
 auto init=[&]{for(;;){u64 f=0;int dens=55+R(20);for(int i=0;i<n;i++)if(R(100)<dens)f|=1ull<<i;u64 bestc=0,r=f;while(r){u64 g=flood(r&-r,f);if(__builtin_popcountll(g)>__builtin_popcountll(bestc))bestc=g;r&=~g;}f=bestc;
   for(int t=0;t<200;t++){u64 g=0;while(__builtin_popcountll(g)<B){u64 o=g&&cluster?(sh(g,0)|sh(g,1)|sh(g,2)|sh(g,3))&f&~g:f&~g;if(!o)break;int k=R(__builtin_popcountll(o));g|=_pdep_u64(1ull<<k,o);}if(ok(f,g)){F=f;G=g;cur=eval(F,G,cap);if(cur.score>0)return;}}}};
 init();best=cur;bF=F;bG=G;
 while(el()<secs&&best.score<target){u64 f=F,g=G;int k=1+R(3);while(k--){int t=R(10);if(t<6)f^=1ull<<R(n);else if(t<9){u64 o=_pdep_u64(1ull<<R(B),g);u64 m=sh(o,R(4));if(m&f&~g)g=(g^o)|m;}else{u64 o=_pdep_u64(1ull<<R(B),g);g^=o;u64 a=f&~g;g|=_pdep_u64(1ull<<R(__builtin_popcountll(a)),a);}}
  if((f==F&&g==G)||!(f&g))continue;f=flood(g&-g,f);if(!ok(f,g))continue;Ev e=eval(f,g,cap);
  if(e.score>=cur.score-(R(12)==0?2.5:0)){if(e.score>cur.score)stale=0;F=f;G=g;cur=e;}else stale++;
  if(cur.score>best.score){best=cur;bF=F;bG=G;}
  if(stale>(B>=5?250:700)){stale=0;init();}}
 u64 reg=flood(1ull<<best.rep,bF&~best.boxes);int pl=__builtin_ctzll(_pdep_u64(1ull<<R(__builtin_popcountll(reg)),reg));
 size_t st=0;string s=moves(bF,bG,best.boxes,pl,90000000,st);
 // crop + emit
 int x0=W,x1=-1,y0=H,y1=-1;for(int i=0;i<n;i++)if(bF>>i&1){x0=min(x0,i%W);x1=max(x1,i%W);y0=min(y0,i/W);y1=max(y1,i/W);}
 string L;for(int y=y0-1;y<=y1+1;y++){if(y>=y0)L+='|';for(int x=x0-1;x<=x1+1;x++){auto fl=[&](int X,int Y){return X>=0&&Y>=0&&X<W&&Y<H&&(bF>>(Y*W+X)&1);};
  if(fl(x,y)){u64 b=1ull<<(y*W+x);bool g=bG&b,o=best.boxes&b,p=y*W+x==pl;L+=o?(g?'*':'$'):p?(g?'+':'@'):g?'.':' ';}else{bool nr=0;for(int a=-1;a<2;a++)for(int b=-1;b<2;b++)nr|=fl(x+a,y+b);L+=nr?'#':'_';}}}
 printf("{\"seed\":%d,\"b\":%d,\"score\":%.1f,\"pushes\":%d,\"lines\":%d,\"changes\":%d,\"states\":%d,\"mstates\":%zu,\"m\":\"%s\",\"s\":\"%s\"}\n",seed,B,best.score,best.pushes,best.lines,best.changes,best.states,st,L.c_str(),s.c_str());}
