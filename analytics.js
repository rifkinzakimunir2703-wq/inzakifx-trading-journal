/* INZAKI TRADE - Analitik Kuantitatif (V21): statistik edge, distribusi R, Monte Carlo peluang lulus challenge, sweep risiko. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const Q=window.INZAKI_QUANT={defaults:{risk:.5,target:6,target2:0,dd:4,daily:2,days:60,trail:false,fee:0,pay:0}};
const sum=a=>a.reduce((x,y)=>x+y,0),mean=a=>a.length?sum(a)/a.length:0;
const sd=a=>{if(a.length<2)return 0;const m=mean(a);return Math.sqrt(a.reduce((s,v)=>s+(v-m)**2,0)/(a.length-1))};
const wilson=(w,n)=>{if(!n)return[0,0];const z=1.96,p=w/n,d=1+z*z/n,c=p+z*z/(2*n),m=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n));return[(c-m)/d,(c+m)/d]};
const pct=v=>(v*100).toFixed(1)+'%',f2=v=>Number.isFinite(v)?v.toFixed(2):'∞',fR=v=>(v>0?'+':'')+v.toFixed(2)+'R',esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const dk=t=>{const d=new Date(t);return isNaN(d)?'':d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
Q.stats=rs=>{const n=rs.length,w=rs.filter(v=>v>0),l=rs.filter(v=>v<0),m=mean(rs),s=sd(rs),gp=sum(w),gl=Math.abs(sum(l)),avgW=mean(w),avgL=Math.abs(mean(l)),wr=n?w.length/n:0,b=avgL?avgW/avgL:0,se=s/Math.sqrt(n||1);
  let eq=0,pk=0,dd=0,mw=0,ml=0,cw=0,cl=0;rs.forEach(v=>{eq+=v;pk=Math.max(pk,eq);dd=Math.max(dd,pk-eq);if(v>0){cw++;cl=0}else if(v<0){cl++;cw=0}else{cw=0;cl=0}mw=Math.max(mw,cw);ml=Math.max(ml,cl)});
  return{n,wins:w.length,losses:l.length,wr,ci:wilson(w.length,n),avgW,avgL,b,exp:m,expCI:[m-1.96*se,m+1.96*se],sd:s,sqn:n>1&&s?Math.sqrt(Math.min(n,100))*m/s:0,sharpe:s?m/s:0,pf:gl?gp/gl:(gp>0?Infinity:0),dd,maxW:mw,maxL:ml,cur:cw?cw:-cl,kelly:b?wr-(1-wr)/b:0,net:sum(rs)}};
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
Q.simulate=(U,P,N,seed)=>{if(!U.length)return{pass:0,ddFail:0,dayFail:0,timeout:0,med:0,N:0};const R=rng(seed||1);let pass=0,fd=0,fy=0,to=0;const ds=[];
  for(let i=0;i<N;i++){let eq=0,pk=0,res=0,d=1;for(;d<=P.days&&!res;d++){const u=U[R()*U.length|0];let day=0;for(const x of u){const r=x*P.risk;day+=r;eq+=r;pk=Math.max(pk,eq);if((P.trail?eq-pk:eq)<=-P.dd){res=2;break}if(day<=-P.daily){res=3;break}}if(!res&&eq>=P.target){res=1;break}}
    if(res===1){pass++;ds.push(d)}else if(res===2)fd++;else if(res===3)fy++;else to++}
  ds.sort((a,b)=>a-b);return{pass:pass/N,ddFail:fd/N,dayFail:fy/N,timeout:to/N,med:ds.length?ds[ds.length>>1]:0,N}};
Q.chall=(U,P,N,seed)=>{const a=Q.simulate(U,P,N,seed);if(!(P.target2>0))return{...a,p1:a.pass,p2:1,total:a.pass};const b=Q.simulate(U,{...P,target:P.target2},N,(seed||1)+7);return{...a,p1:a.pass,p2:b.pass,total:a.pass*b.pass}};
Q.band=(U,P,M,N)=>{M=M||30;N=N||300;const R=rng(99),v=[];for(let m=0;m<M;m++){const B=Array.from({length:U.length},()=>U[R()*U.length|0]);v.push(Q.chall(B,P,N,1000+m).total)}v.sort((x,y)=>x-y);return{lo:v[Math.floor(M*.05)],hi:v[Math.ceil(M*.95)-1],mean:mean(v)}};
Q.ev=(p,P)=>P.pay>0?p*P.pay-(P.fee||0):null;
Q.roll=(rs,k)=>{k=k||20;return rs.length>=k?mean(rs.slice(-k)):null};
Q.units=strat=>{const m=new Map();Q.rows(strat).forEach(t=>{const k=dk(t.trade_date);if(!m.has(k))m.set(k,[]);m.get(k).push(Number(t.r_result)||0)});return[...m.values()]};
Q.rows=strat=>{const d=window.INZAKI_DATA?window.INZAKI_DATA():{ideas:[]};return d.ideas.filter(t=>!strat||t.strategy===strat).slice().sort((a,b)=>String(a.trade_date).localeCompare(String(b.trade_date)))};
Q.run=(strat,P)=>{const U=Q.units(strat),rs=Q.rows(strat).map(t=>Number(t.r_result)||0),PP={...Q.defaults,...P};return{rs,U,n:rs.length,P:PP,st:Q.stats(rs),sim:Q.chall(U,PP,5000,42),band:U.length>=3?Q.band(U,PP):null}};
const dc={};Q.dash=()=>{const rs=Q.rows('').map(t=>Number(t.r_result)||0),key=rs.length+'|'+sum(rs).toFixed(3);if(dc.k===key)return dc.v;const U=Q.units(''),P={...Q.defaults};dc.k=key;dc.v={P,sim:Q.chall(U,P,3000,42),band:U.length>=3?Q.band(U,P,24,250):null,days:U.length};return dc.v};
function cv(id){const c=$(id),dpr=devicePixelRatio||1,w=c.clientWidth||600,h=c.clientHeight||240;c.width=w*dpr;c.height=h*dpr;const x=c.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);x.font='11px Outfit,sans-serif';return{x,w,h}}
function hist(rs){const{x,w,h}=cv('anHist'),L=36,R=10,T=14,B=28;if(!rs.length){x.fillStyle='#93a29a';x.fillText('Belum ada data',L,40);return}
  let st=.5,lo=Math.floor(Math.min(...rs)/st)*st,hi=Math.ceil(Math.max(...rs)/st)*st;if(hi<=lo)hi=lo+st;if((hi-lo)/st>30){st=1;lo=Math.floor(Math.min(...rs));hi=Math.ceil(Math.max(...rs));if(hi<=lo)hi=lo+1}
  const nb=Math.round((hi-lo)/st),ct=Array(nb).fill(0);rs.forEach(v=>{ct[Math.min(nb-1,Math.floor((v-lo)/st))]++});const mx=Math.max(...ct),bw=(w-L-R)/nb;
  x.strokeStyle='#202522';x.beginPath();x.moveTo(L,h-B);x.lineTo(w-R,h-B);x.stroke();
  ct.forEach((c,i)=>{const bh=c/mx*(h-T-B),mid=lo+(i+.5)*st;x.fillStyle=mid>=0?'#16D99A':'#f0766b';x.fillRect(L+i*bw+2,h-B-bh,bw-4,bh);x.fillStyle='#93a29a';x.textAlign='center';if(nb<=14||i%2===0)x.fillText((lo+i*st).toFixed(1),L+i*bw,h-10);if(c){x.fillStyle='#e8eeea';x.fillText(c,L+(i+.5)*bw,h-B-bh-4)}});
  const m=mean(rs),mxp=L+(m-lo)/(hi-lo)*(w-L-R);x.setLineDash([4,4]);x.strokeStyle='#e8eeea';x.beginPath();x.moveTo(mxp,T);x.lineTo(mxp,h-B);x.stroke();x.setLineDash([]);x.fillStyle='#e8eeea';x.textAlign='left';x.fillText('rata-rata '+fR(m),Math.min(mxp+5,w-90),T+8)}
function sweep(pts,cur){const{x,w,h}=cv('anSweep'),L=36,R=14,T=14,B=28,pw=w-L-R,ph=h-T-B,X=i=>L+i/(pts.length-1)*pw,Y=v=>T+(1-v)*ph;
  x.textAlign='right';[0,.5,1].forEach(v=>{x.strokeStyle='#202522';x.beginPath();x.moveTo(L,Y(v));x.lineTo(w-R,Y(v));x.stroke();x.fillStyle='#93a29a';x.fillText(Math.round(v*100)+'%',L-6,Y(v)+4)});
  const line=(k,col)=>{x.strokeStyle=col;x.lineWidth=2.5;x.beginPath();pts.forEach((p,i)=>{const v=k(p);i?x.lineTo(X(i),Y(v)):x.moveTo(X(i),Y(v))});x.stroke();pts.forEach((p,i)=>{x.fillStyle=col;x.beginPath();x.arc(X(i),Y(k(p)),p.risk===cur?6:3.5,0,7);x.fill()})};
  line(p=>p.sim.pass,'#16D99A');line(p=>p.sim.ddFail+p.sim.dayFail,'#f0766b');x.lineWidth=1;x.textAlign='center';x.fillStyle='#93a29a';pts.forEach((p,i)=>x.fillText(p.risk+'%',X(i),h-10));
  x.textAlign='left';x.fillStyle='#16D99A';x.fillText('● peluang lulus',L+8,T+10);x.fillStyle='#f0766b';x.fillText('● peluang gagal',L+110,T+10)}
const card=(a,b,c,cls)=>'<div class="card"><small>'+a+'</small><strong class="'+(cls||'')+'">'+b+'</strong>'+(c?'<small>'+c+'</small>':'')+'</div>';
let last=null;
function read(){const g=i=>parseFloat($(i).value);return{strat:$('anS').value,P:{risk:g('anRisk')||.5,target:g('anTarget')||6,target2:g('anTarget2')||0,dd:g('anDD')||4,daily:g('anDaily')||2,days:Math.max(5,g('anDays')||60),trail:$('anTrail').value==='1',fee:g('anFee')||0,pay:g('anPay')||0}}}
function render(){
  const s=$('anS'),old=s.value,d=window.INZAKI_DATA?window.INZAKI_DATA():{ideas:[],accounts:[],payouts:[]};const names=[...new Set(d.ideas.map(t=>t.strategy).filter(Boolean))];
  s.innerHTML='<option value="">Semua strategi</option>'+names.map(n=>'<option>'+esc(n)+'</option>').join('');if(names.includes(old))s.value=old;
  if($('anFee').value===''){const fa=d.accounts.filter(x=>Number(x.purchase_fee)>0);if(fa.length)$('anFee').value=(sum(fa.map(x=>Number(x.purchase_fee)))/fa.length).toFixed(0)}
  if($('anPay').value===''){const pd=d.payouts.filter(p=>String(p.status).toLowerCase()==='paid'),ac=new Set(pd.map(p=>p.account_id));if(ac.size)$('anPay').value=(sum(pd.map(p=>Number(p.amount)||0))/ac.size).toFixed(0)}
  const{strat,P}=read(),r=Q.run(strat,P),S=r.st,m=r.sim,b=r.band;last=r;Q.last=r;
  $('anWarn').innerHTML=!S.n?'<p class="anNote">Belum ada trade strategi untuk dianalisis.</p>':(S.n<30||r.U.length<20)?'<p class="anNote warn">Sampel kecil ('+S.n+' trade, '+r.U.length+' hari trading). Interval lebar dan simulasi belum bisa diandalkan. Targetkan minimal 30 trade dan 20 hari, idealnya 100 trade.</p>':'';
  $('anStats').innerHTML='<div class="cards four">'+card('Sampel',S.n+' trade',S.wins+' menang · '+S.losses+' kalah')+card('Win rate',pct(S.wr),'CI 95%: '+pct(S.ci[0])+' – '+pct(S.ci[1]))+card('Expectancy',fR(S.exp),'CI 95%: '+fR(S.expCI[0])+' – '+fR(S.expCI[1]),S.exp>0?'positive':S.exp<0?'negative':'')+card('Profit factor',f2(S.pf),'Net '+fR(S.net))+'</div><div class="cards four">'+card('SQN',f2(S.sqn),'√min(n,100) × mean ÷ sd')+card('Std dev R',S.sd.toFixed(2),'Sharpe per trade '+S.sharpe.toFixed(2))+card('Max drawdown',fR(-S.dd),'dari puncak equity R','negative')+card('Kelly',pct(Math.max(0,S.kelly)),'½ Kelly '+pct(Math.max(0,S.kelly)/2)+' · payoff '+S.b.toFixed(2))+'</div><div class="cards four">'+card('Rata-rata menang',fR(S.avgW),'')+card('Rata-rata kalah',fR(-S.avgL),'')+card('Streak terpanjang',S.maxW+' W / '+S.maxL+' L','')+card('Streak saat ini',S.cur>0?S.cur+' menang':S.cur<0?(-S.cur)+' kalah':'-','')+'</div>';
  hist(r.rs);
  const ev=Q.ev(m.total,P),two=P.target2>0;
  $('anMC').innerHTML='<div class="cards four">'+card('Peluang lulus',pct(m.total),b?'interval 90% (ketidakpastian sampel): '+pct(b.lo)+' – '+pct(b.hi):'sampel terlalu kecil untuk interval','positive')+card(two?'Fase 1 · Fase 2':'Fase 1',two?pct(m.p1)+' · '+pct(m.p2):pct(m.p1),'target '+P.target+(two?'% / '+P.target2:'')+'% dalam '+P.days+' hari')+card('Gagal max DD '+(P.trail?'(trailing)':'(statis)'),pct(m.ddFail),'fase 1, batas '+P.dd+'%','negative')+card('Gagal daily loss',pct(m.dayFail),'fase 1, batas '+P.daily+'%','negative')+'</div><div class="cards four">'+card('EV per akun',ev==null?'-':'$'+ev.toFixed(0),ev==null?'isi biaya dan payout':'lulus × $'+P.pay+' − $'+P.fee,ev>0?'positive':ev<0?'negative':'')+card('Median hari lulus',m.med?m.med+' hari':'-','fase 1 · timeout '+pct(m.timeout))+card('Peluang lulus impas',P.pay>0?pct((P.fee||0)/P.pay):'-','biaya ÷ payout')+card('Sampel hari',r.U.length+' hari','di-resample per hari utuh')+'</div>';
  const lv=[.25,.5,.75,1,1.5,2],pts=lv.map(rk=>{const c=Q.chall(r.U,{...r.P,risk:rk},1500,7);return{risk:rk,sim:{pass:c.total,ddFail:c.ddFail,dayFail:c.dayFail},ev:Q.ev(c.total,P)}});sweep(pts,P.risk);
  const useEV=P.pay>0,best=pts.reduce((x,y)=>(useEV?y.ev>x.ev:y.sim.pass>x.sim.pass)?y:x,pts[0]);
  $('anBest').innerHTML=S.n?'Menurut '+(useEV?'<b>EV per akun</b>':'peluang lulus')+', risiko <b>'+best.risk+'%</b> per trade terbaik (lulus '+pct(best.sim.pass)+(useEV?', EV $'+best.ev.toFixed(0):'')+'). Seed tetap, jadi hasil bisa diulang. ½ Kelly dari data: '+pct(Math.max(0,S.kelly)/2)+'. Kelly mengasumsikan edge pasti benar, jadi praktiknya pakai jauh lebih kecil.':'';
}
function bind(){['anRun'].forEach(i=>$(i).addEventListener('click',render));$('anS').addEventListener('change',render);let rz;window.addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(!$('analytics').classList.contains('hidden'))render()},300)})}
window.INZAKI_ANALYTICS={render};
document.addEventListener('DOMContentLoaded',bind);
})();
