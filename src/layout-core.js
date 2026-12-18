
"use strict";
/* In Memoriam – gemeinsame Kernlogik für Browser (Web Worker) und Build-Skript (Node) */
function report(m){if(typeof self!=="undefined"&&typeof self.postMessage==="function"&&typeof importScripts==="function")self.postMessage(m);else if(typeof globalThis.__report==="function")globalThis.__report(m)}
function rng(s){return function(){s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const LAND_DE={"Afghanistan":"Afghanistan","Albania":"Albanien","Algeria":"Algerien","Angola":"Angola","Argentina":"Argentinien","Armenia":"Armenien","Australia":"Australien","Austria":"Österreich","Azerbaijan":"Aserbaidschan","Bahrain":"Bahrain","Bangladesh":"Bangladesch","Belgium":"Belgien","Benin":"Benin","Bosnia-Herzegovina":"Bosnien und Herzegowina","Botswana":"Botswana","Brazil":"Brasilien","Burkina Faso":"Burkina Faso","Burundi":"Burundi","Cambodia":"Kambodscha","Cameroon":"Kamerun","Canada":"Kanada","Central African Republic":"Zentralafrikanische Republik","Chad":"Tschad","Chile":"Chile","China":"China","Colombia":"Kolumbien","Comoros":"Komoren","Congo":"Republik Kongo","Costa Rica":"Costa Rica","Croatia":"Kroatien","Cyprus":"Zypern","DR Congo":"DR Kongo","Djibouti":"Dschibuti","Dominica":"Dominica","Dominican Republic":"Dominikanische Republik","Ecuador":"Ecuador","Egypt":"Ägypten","El Salvador":"El Salvador","Eritrea":"Eritrea","Ethiopia":"Äthiopien","France":"Frankreich","Gambia":"Gambia","Georgia":"Georgien","Germany":"Deutschland","Ghana":"Ghana","Guatemala":"Guatemala","Guinea":"Guinea","Guinea-Bissau":"Guinea-Bissau","Guyana":"Guyana","Haiti":"Haiti","Honduras":"Honduras","India":"Indien","Indonesia":"Indonesien","Iran":"Iran","Iraq":"Irak","Israel":"Israel","Ivory Coast":"Côte d’Ivoire","Jamaica":"Jamaika","Jordan":"Jordanien","Kenya":"Kenia","Kingdom of eSwatini":"Eswatini","Kuwait":"Kuwait","Kyrgyzstan":"Kirgisistan","Laos":"Laos","Lebanon":"Libanon","Lesotho":"Lesotho","Liberia":"Liberia","Libya":"Libyen","Madagascar":"Madagaskar","Malaysia":"Malaysia","Mali":"Mali","Mauritania":"Mauretanien","Mexico":"Mexiko","Moldova":"Moldau","Morocco":"Marokko","Mozambique":"Mosambik","Myanmar":"Myanmar","Namibia":"Namibia","Nepal":"Nepal","Netherlands":"Niederlande","Nicaragua":"Nicaragua","Niger":"Niger","Nigeria":"Nigeria","North Macedonia":"Nordmazedonien","Oman":"Oman","Pakistan":"Pakistan","Palestine":"Palästinensische Gebiete","Panama":"Panama","Papua New Guinea":"Papua-Neuguinea","Paraguay":"Paraguay","Peru":"Peru","Philippines":"Philippinen","Poland":"Polen","Romania":"Rumänien","Russia":"Russland","Rwanda":"Ruanda","Saudi Arabia":"Saudi-Arabien","Senegal":"Senegal","Serbia":"Serbien","Sierra Leone":"Sierra Leone","Solomon Islands":"Salomonen","Somalia":"Somalia","South Africa":"Südafrika","South Sudan":"Südsudan","Spain":"Spanien","Sri Lanka":"Sri Lanka","Sudan":"Sudan","Sweden":"Schweden","Syria":"Syrien","Tajikistan":"Tadschikistan","Tanzania":"Tansania","Thailand":"Thailand","Togo":"Togo","Tunisia":"Tunesien","Turkey":"Türkei","Uganda":"Uganda","Ukraine":"Ukraine","United Arab Emirates":"Vereinigte Arabische Emirate","United Kingdom":"Vereinigtes Königreich","United States of America":"USA","United States":"USA","Uzbekistan":"Usbekistan","Venezuela":"Venezuela","Yemen":"Jemen","Zambia":"Sambia","Zimbabwe":"Simbabwe"};
/* Wolken nach Land: Klammerzusätze (z. B. „(Zaire)“) entfallen; UCDP führt Gaza und Westjordanland unter „Israel“ – geografisch eigene Wolke */
function landKey(co,a1){const c=String(co||'').replace(/\s*\([^)]*\)/g,'').trim();
  if(/^israel$/i.test(c)&&/gaza|west bank/i.test(a1||''))return'Palästinensische Gebiete';return LAND_DE[c]||c||'Unbekannt'}
const MON={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
function iso(v){
  if(!v)return'';v=String(v).trim();
  let m=v.match(/^(\d{4})-(\d{2})-(\d{2})/);if(m)return m[1]+'-'+m[2]+'-'+m[3];
  m=v.match(/^(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})/);if(m&&MON[m[2].toLowerCase()])return m[3]+'-'+String(MON[m[2].toLowerCase()]).padStart(2,'0')+'-'+m[1].padStart(2,'0');
  m=v.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})/);if(m)return m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
  m=v.match(/^(\d{4})$/);if(m)return m[1];
  return'';
}
function mapper(h){
  const k=h.map(x=>String(x==null?'':x).replace(/^\uFEFF/,'').trim().toLowerCase());
  const ix=n=>k.indexOf(n);
  if(ix('deaths_civilians')>=0){
    const c={id:ix('id'),d:ix('date_start'),de:ix('date_end'),y:ix('year'),co:ix('country'),cn:ix('conflict_name'),dy:ix('dyad_name'),pl:ix('where_coordinates'),a1:ix('adm_1'),n:ix('deaths_civilians'),la:ix('latitude'),lo:ix('longitude'),pr:ix('where_prec')};
    const PU=[0,0,.1,.3,.5,.7,1,1];
    return{label:'UCDP GED',map:r=>{const n=Math.round(+r[c.n]||0);if(n<=0)return null;const pl=r[c.pl]||'',a=r[c.a1]||'',cf=r[c.cn]||r[c.dy]||'';
      return{id:r[c.id]||'',date:iso(r[c.d])||iso(r[c.y]),d1:c.de>=0?iso(r[c.de]):'',co:r[c.co]||'',pl:a&&pl.indexOf(a)<0?(pl?pl+', '+a:a):pl,cf,key:landKey(r[c.co],a),src:'UCDP GED',n,lat:parseFloat(r[c.la]),lon:parseFloat(r[c.lo]),pf:PU[+r[c.pr]|0]??.5}}};
  }
  if(ix('fatalities')>=0&&(ix('event_id_cnty')>=0||ix('event_type')>=0)){
    const c={id:ix('event_id_cnty'),d:ix('event_date'),y:ix('year'),co:ix('country'),pl:ix('location'),a1:ix('admin1'),et:ix('event_type'),se:ix('sub_event_type'),ct:ix('civilian_targeting'),s:ix('source'),n:ix('fatalities'),la:ix('latitude'),lo:ix('longitude'),pr:ix('geo_precision')};
    const PA=[0,0,.3,.7];
    return{label:'ACLED',map:r=>{const n=Math.round(+r[c.n]||0);if(n<=0)return null;
      const civ=(c.ct>=0&&/civilian/i.test(r[c.ct]||''))||/violence against civilians/i.test(r[c.et]||'');if(!civ)return null;
      const pl=r[c.pl]||'',a=r[c.a1]||'';
      return{id:r[c.id]||'',date:iso(r[c.d])||iso(r[c.y]),co:r[c.co]||'',pl:a&&a!==pl?(pl?pl+', '+a:a):pl,cf:r[c.se]||r[c.et]||'',key:landKey(r[c.co],a),src:'ACLED'+(r[c.s]?' · '+String(r[c.s]).slice(0,90):''),n,lat:parseFloat(r[c.la]),lon:parseFloat(r[c.lo]),pf:PA[+r[c.pr]|0]??.3}}};
  }
  return null;
}
async function readCSV(file,onRow){
  const rd=file.stream().getReader(),dec=new TextDecoder('utf-8');
  let carry='',loaded=0,SEP=-1,last=0;
  for(;;){
    const{done,value}=await rd.read();
    if(value)loaded+=value.length;
    const s=carry+(done?dec.decode():dec.decode(value,{stream:true}));
    if(SEP<0&&s.length){const nl=s.indexOf('\n'),f=nl<0?s:s.slice(0,nl);const cnt=ch=>f.split(ch).length;SEP=cnt('\t')>cnt(',')&&cnt('\t')>cnt(';')?9:cnt(';')>cnt(',')?59:44}
    const n=s.length,fin=done;let i=0,ls=0,row=[];
    while(i<n){
      let val;
      if(s.charCodeAt(i)===34){
        let j=i+1,acc='',ok=false;
        while(j<n){const q=s.indexOf('"',j);if(q<0)break;
          if(q+1<n&&s.charCodeAt(q+1)===34){acc+=s.slice(j,q+1);j=q+2;continue}
          if(q+1>=n&&!fin)break;
          acc+=s.slice(j,q);j=q+1;ok=true;break}
        if(!ok){if(fin){val=acc+s.slice(j);i=n}else break}else{val=acc;i=j}
      }else{
        let j=i;while(j<n){const ch=s.charCodeAt(j);if(ch===SEP||ch===10||ch===13)break;j++}
        if(j>=n&&!fin)break;
        val=s.slice(i,j);i=j;
      }
      row.push(val);
      if(i>=n){if(fin){onRow(row);row=[];ls=n}break}
      const ch=s.charCodeAt(i);
      if(ch===SEP){i++;if(i>=n&&fin){row.push('');onRow(row);row=[];ls=n}continue}
      if(ch===13){i++;if(i>=n&&!fin)break}
      if(i<n&&s.charCodeAt(i)===10)i++;
      onRow(row);row=[];ls=i;
    }
    carry=s.slice(ls);
    const now=Date.now();if(now-last>120||done){last=now;report({type:'progress',loaded,total:file.size})}
    if(done)break;
  }
}
/* ---- Anordnung: eine lockere Wolke pro Konflikt, Wolken eng gepackt ---- */
const DMIN=.75,SPACE=2.05;
function dayNum(d){if(!d)return NaN;const p=d.split('-');return Date.UTC(+p[0],(+p[1]||1)-1,+p[2]||1)/864e5}
function gauss(rnd){return Math.sqrt(-2*Math.log(rnd()+1e-12))*Math.cos(6.2832*rnd())}
function pct(a,p){if(!a.length)return 0;const b=Float64Array.from(a).sort();return b[Math.min(b.length-1,Math.max(0,Math.floor(p*(b.length-1))))]}
function placeCluster(evs,per,n,rnd){
  // Form aus den Orten der Ereignisse, Tiefe aus der Zeit (jüngste vorne), Opfer eines Ereignisses als Klumpen
  const E=evs.length,gx=new Float32Array(E),gy=new Float32Array(E),tt=new Float32Array(E),te=new Float32Array(E);
  const xs=[],ys=[];let lat0=0,lon0=0,cntg=0;
  for(const e of evs)if(isFinite(e.lat)&&isFinite(e.lon)){lat0+=e.lat;lon0+=e.lon;cntg++}
  if(cntg){lat0/=cntg;lon0/=cntg}
  const cl=Math.cos(lat0*Math.PI/180);
  for(const e of evs)if(isFinite(e.lat)&&isFinite(e.lon)){xs.push((e.lon-lon0)*cl);ys.push(e.lat-lat0)}
  const x0=pct(xs,.02),x1=pct(xs,.98),y0=pct(ys,.02),y1=pct(ys,.98),mx=(x0+x1)/2,my=(y0+y1)/2,sc=Math.max(x1-x0,y1-y0,1e-3)/2;
  let d0=Infinity,d1=-Infinity;for(const e of evs){const d=dayNum(e.date);if(isFinite(d)){if(d<d0)d0=d;if(d>d1)d1=d}}
  const comp=v=>Math.sign(v)*Math.pow(Math.min(1.8,Math.abs(v)),.85);
  evs.forEach((e,i)=>{
    if(isFinite(e.lat)&&isFinite(e.lon)){gx[i]=comp(((e.lon-lon0)*cl-mx)/sc);gy[i]=comp((e.lat-lat0-my)/sc)}
    else{gx[i]=gauss(rnd)*.4;gy[i]=gauss(rnd)*.4}
    const d=dayNum(e.date);tt[i]=isFinite(d)&&d1>d0?(d-d0)/(d1-d0):.5;
    // zusammengefasste Ereignisse (Start bis Ende über Wochen/Monate): Opfer über diesen Zeitraum in die Tiefe verteilen statt als Kugel
    const de=e.d1?dayNum(e.d1):NaN;te[i]=isFinite(de)&&de>d&&d1>d0?Math.min(1,(de-d0)/(d1-d0)):tt[i];
  });
  const R0=Math.cbrt(n/4.18879)*SPACE*1.15+.8,Dp=R0*.8;
  const HS=1<<Math.max(10,Math.ceil(Math.log2(n*2))),mask=HS-1,head=new Int32Array(HS).fill(-1),next=new Int32Array(n),Q=new Float32Array(n*3);
  const DG=.55,cs=DG,D2=DG*DG,hc=(a,b,c)=>(Math.imul(a,73856093)^Math.imul(b,19349663)^Math.imul(c,83492791))&mask;
  const free=(x,y,z)=>{const ix=Math.floor(x/cs),iy=Math.floor(y/cs),iz=Math.floor(z/cs);
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){for(let j=head[hc(ix+a,iy+b,iz+c)];j>=0;j=next[j]){const dx=Q[j*3]-x,dy=Q[j*3+1]-y,dz=Q[j*3+2]-z;if(dx*dx+dy*dy+dz*dz<D2)return false}}
    return true};
  // Mittelpunkte aller Ereignisse: große, ungenau verortete Ereignisse verteilen ihre Opfer über die Form der Wolke
  const GX=new Float32Array(E),GY=new Float32Array(E);for(let i=0;i<E;i++){GX[i]=gx[i]*R0;GY[i]=gy[i]*R0}
  let k=0;
  for(let i=0;i<E;i++){
    const e=evs[i],reps=per?1:e.n,sp=(e.pf||0)*R0*.14,big=reps>40&&E>1,mixMax=Math.min(1,(e.pf||0)+.25);
    const cx=gx[i]*R0+gauss(rnd)*sp,cy=gy[i]*R0+gauss(rnd)*sp,cz0=(tt[i]-.5)*Dp+gauss(rnd)*(sp*.5+R0*.02),span=(te[i]-tt[i])*Dp;
    let r=DG*1.1,fails=0,cz=cz0;
    for(let q=0;q<reps;q++){
      let px=cx,py=cy;
      if(big){const j=Math.floor(rnd()*E),w=mixMax*Math.sqrt(rnd());px=cx+(GX[j]-cx)*w;py=cy+(GY[j]-cy)*w;r=DG*1.1;fails=0}
      if(span>DG){cz=cz0+span*rnd();if(!big)r=Math.max(DG*1.1,r*.8)}else cz=cz0;
      if(big)cz+=gauss(rnd)*(R0*.05+DG*2);
      for(;;){
        const u=rnd()*2-1,ph=rnd()*6.283,sq=Math.sqrt(1-u*u),rr=r*Math.cbrt(rnd());
        const x=px+rr*sq*Math.cos(ph),y=py+rr*u,z=cz+rr*sq*Math.sin(ph);
        if(free(x,y,z)){Q[k*3]=x;Q[k*3+1]=y;Q[k*3+2]=z;const h=hc(Math.floor(x/cs),Math.floor(y/cs),Math.floor(z/cs));next[k]=head[h];head[h]=k;k++;break}
        if(++fails%3===0)r*=1.12;
      }
    }
  }
  let ax=0,ay=0,az=0;for(let i=0;i<n;i++){ax+=Q[i*3];ay+=Q[i*3+1];az+=Q[i*3+2]}ax/=n;ay/=n;az/=n;
  const dd=new Float32Array(n);for(let i=0;i<n;i++){Q[i*3]-=ax;Q[i*3+1]-=ay;Q[i*3+2]-=az;dd[i]=Math.hypot(Q[i*3],Q[i*3+1],Q[i*3+2])}
  return{L:Q,r:n>1?pct(dd,.9):.5};
}
function synthEvents(n,rnd){
  // Testmodus: erfundene Ereignisse mit Brennpunkten, einer Frontlinie und Streuung (keine realen Daten)
  const hs=[],H=2+((rnd()*4)|0);for(let i=0;i<H;i++)hs.push([gauss(rnd)*.6,gauss(rnd)*.45,.08+rnd()*.15]);
  const fr=[];let fx=-1+rnd()*.3,fy=gauss(rnd)*.5;for(let i=0;i<7;i++){fr.push([fx,fy]);fx+=.3+rnd()*.15;fy+=gauss(rnd)*.25}
  const ev=[];let left=n,day=0;const t0=Date.UTC(2016,0,1)/864e5;
  while(left>0){const k=Math.min(left,140,Math.max(1,Math.round(Math.pow(rnd(),-1.15))));left-=k;
    let x,y;const m=rnd();
    if(m<.55){const h=hs[(rnd()*H)|0];x=h[0]+gauss(rnd)*h[2];y=h[1]+gauss(rnd)*h[2]}
    else if(m<.85){const s=rnd()*6,i=s|0,f=s-i;x=fr[i][0]+(fr[i+1][0]-fr[i][0])*f+gauss(rnd)*.04;y=fr[i][1]+(fr[i+1][1]-fr[i][1])*f+gauss(rnd)*.04}
    else{x=gauss(rnd)*.45;y=gauss(rnd)*.35}
    day+=rnd()<.02?60*rnd():rnd()*1.2;
    const dt=new Date((t0+day)*864e5);ev.push({lat:y*3,lon:x*3,pf:rnd()<.8?0:.5,n:k,date:dt.toISOString().slice(0,10)})}
  return ev;
}
function pack(rs,gap,rnd){
  // Größte Wolke in die Mitte, jede weitere so nah wie möglich daneben, ohne Überlappung
  const C=rs.length,cen=new Float64Array(C*3);if(C<2)return cen;
  const dirs=[],K=200;
  for(let i=0;i<K;i++){const y=1-2*(i+.5)/K,r=Math.sqrt(1-y*y),a=i*2.399963;let d=[Math.cos(a)*r,y*.62,Math.sin(a)*r];const l=Math.hypot(...d);dirs.push([d[0]/l,d[1]/l,d[2]/l])}
  for(let c=1;c<C;c++){
    let bt=Infinity,bd=dirs[0];const o=rnd()*6.283,co=Math.cos(o),so=Math.sin(o);
    for(const q of dirs){
      const dx=q[0]*co-q[2]*so,dy=q[1],dz=q[0]*so+q[2]*co,iv=[];
      for(let j=0;j<c;j++){const x=cen[j*3],y=cen[j*3+1],z=cen[j*3+2],DD=rs[c]+rs[j]+gap,b=dx*x+dy*y+dz*z,disc=b*b-(x*x+y*y+z*z-DD*DD);if(disc>0){const s=Math.sqrt(disc);iv.push(b-s,b+s)}}
      const m=iv.length/2,ord=Array.from({length:m},(_,i)=>i).sort((a,b)=>iv[a*2]-iv[b*2]);
      let t=0;for(const i of ord){if(iv[i*2]>t)break;if(iv[i*2+1]>t)t=iv[i*2+1]}
      if(t<bt){bt=t;bd=[dx,dy,dz]}
    }
    cen[c*3]=bd[0]*bt;cen[c*3+1]=bd[1]*bt;cen[c*3+2]=bd[2]*bt;
  }
  let sx=0,sy=0,sz=0,sw=0;for(let c=0;c<C;c++){const w=rs[c]**3;sx+=cen[c*3]*w;sy+=cen[c*3+1]*w;sz+=cen[c*3+2]*w;sw+=w}
  for(let c=0;c<C;c++){cen[c*3]-=sx/sw;cen[c*3+1]-=sy/sw;cen[c*3+2]-=sz/sw}
  return cen;
}
function layoutClusters(groups,per,seed){
  const rnd=rng(seed),C=groups.length,Ls=[],rs=new Float32Array(C);
  for(let c=0;c<C;c++){if(c%5===0)report({type:'phase',text:'Wolke '+(c+1)+' von '+C+' wird geformt …'});
    const o=placeCluster(groups[c].ev,per,groups[c].n,rnd);Ls.push(o.L);rs[c]=o.r+.6}
  const cen=pack(Array.from(rs),.9,rnd);
  let N=0;for(const g of groups)N+=g.n;
  const P=new Float32Array(N*3);let o=0;
  for(let c=0;c<C;c++){const L=Ls[c];for(let i=0;i<L.length;i+=3){P[o++]=L[i]+cen[c*3];P[o++]=L[i+1]+cen[c*3+1];P[o++]=L[i+2]+cen[c*3+2]}Ls[c]=null}
  let R=0;for(let c=0;c<C;c++)R=Math.max(R,Math.hypot(cen[c*3],cen[c*3+1],cen[c*3+2])+rs[c]);
  return{P,cen:Float32Array.from(cen),rs,R};
}

/* ---- Aus gemappten Ereignissen die komplette Darstellung bauen ---- */
function filterYears(ev,yFrom,yTo){if(!yFrom&&!yTo)return ev;return ev.filter(e=>{const y=+String(e.date).slice(0,4);return!((yFrom&&y<yFrom)||(yTo&&y>yTo))})}
function buildFromEvents(ev,o){
  const per=o.mode==='event',cap=Math.max(1000,o.cap|0||2000000);
  if(!ev.length)throw new Error('Keine zivilen Opfer gefunden.');
  ev.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
  let tot=0;for(const e of ev)tot+=per?1:e.n;
  let first=0,cut=0;
  if(tot>cap){let s=0,i=ev.length-1;for(;i>=0;i--){const k=per?1:ev[i].n;if(s+k>cap)break;s+=k}first=i+1;cut=tot-s;tot=s}
  const kept=ev.slice(first),E=kept.length;
  kept.forEach((e,i)=>e.rank=E>1?i/(E-1):1);
  const groups=new Map();for(const e of kept){let g=groups.get(e.key);if(!g)groups.set(e.key,g={name:e.key,ev:[],n:0});g.ev.push(e);g.n+=per?1:e.n}
  const gl=[...groups.values()].sort((a,b)=>b.n-a.n);
  const order=[];for(const g of gl)for(const e of g.ev)order.push(e);
  const starts=new Uint32Array(E),counts=new Uint32Array(E),idx=new Uint32Array(tot),Tm=new Float32Array(tot);
  const ids=new Array(E),dates=new Array(E),pls=new Array(E),cos=new Array(E),cfs=new Array(E),srcs=new Array(E);
  let p=0;
  for(let i=0;i<E;i++){const e=order[i];starts[i]=p;counts[i]=e.n;ids[i]=e.id;dates[i]=e.date;pls[i]=e.pl;cos[i]=e.co;cfs[i]=e.cf;srcs[i]=e.src;const k=per?1:e.n;idx.fill(i,p,p+k);Tm.fill(e.rank,p,p+k);p+=k}
  const sizes=gl.map(g=>g.n);
  const{P,cen,rs,R}=layoutClusters(gl,per,7);
  const msg={type:'done',test:false,label:o.label||'',per,total:tot,events:E,cut,rows:o.rows||ev.length,y0:kept[0].date.slice(0,4),y1:kept[E-1].date.slice(0,4),P,T:Tm,R,
    cl:{names:gl.map(g=>g.name),counts:Uint32Array.from(sizes),cen,rs},idx,starts,counts,ids,dates,pls,cos,cfs,srcs};
  return{msg,transfer:[P.buffer,Tm.buffer,idx.buffer,starts.buffer,counts.buffer]};
}
function buildTest(N){
  const p=[.3,.18,.12,.09,.07,.05,.04,.03,.025,.02,.015,.012,.01,.008,.006,.005,.004,.003];
  const sizes=p.map(x=>Math.max(1,Math.round(x*N)));let s=sizes.reduce((a,b)=>a+b,0);sizes[0]+=N-s;
  const rnd=rng(5),groups=sizes.map(n=>({n,ev:synthEvents(n,rnd)}));
  const{P,cen,rs,R}=layoutClusters(groups,false,3);
  const Tm=new Float32Array(N);let o=0;
  for(const g of groups){const d0=dayNum(g.ev[0].date),d1=dayNum(g.ev[g.ev.length-1].date)||d0+1;for(const e of g.ev){const t=(dayNum(e.date)-d0)/((d1-d0)||1);for(let i=0;i<e.n;i++)Tm[o++]=t}}
  return{msg:{type:'done',test:true,total:N,P,T:Tm,R,cl:{names:sizes.map((_,i)=>'Platzhalter-Wolke '+(i+1)),counts:Uint32Array.from(sizes),cen,rs}},transfer:[P.buffer,Tm.buffer]};
}
if(typeof module!=='undefined'&&module.exports)module.exports={mapper,iso,readCSV,filterYears,buildFromEvents,buildTest};
