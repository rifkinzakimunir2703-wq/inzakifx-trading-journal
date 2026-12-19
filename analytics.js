/* INZAKI TRADE - Analitik Kuantitatif (V21): statistik edge, distribusi R, Monte Carlo peluang lulus challenge, sweep risiko. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const Q=window.INZAKI_QUANT={defaults:{risk:.5,target:6,dd:4,daily:2,days:60}};
const sum=a=>a.reduce((x,y)=>x+y,0),mean=a=>a.length?sum(a)/a.length:0;
const sd=a=>{if(a.length<2)return 0;const m=mean(a);return Math.sqrt(a.reduce((s,v)=>s+(v-m)**2,0)/(a.length-1))};
const wilson=(w,n)=>{if(!n)return[0,0];const z=1.96,p=w/n,d=1+z*z/n,c=p+z*z/(2*n),m=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n));return[(c-m)/d,(c+m)/d]};
const pct=v=>(v*100).toFixed(1)+'%',f2=v=>Number.isFinite(v)?v.toFixed(2):'∞',fR=v=>(v>0?'+':'')+v.toFixed(2)+'R',esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const dk=t=>{const d=new Date(t);return isNaN(d)?'':d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
Q.stats=rs=>{const n=rs.length,w=rs.filter(v=>v>0),l=rs.filter(v=>v<0),m=mean(rs),s=sd(rs),gp=sum(w),gl=Math.abs(sum(l)),avgW=mean(w),avgL=Math.abs(mean(l)),wr=n?w.length/n:0,b=avgL?avgW/avgL:0,se=s/Math.sqrt(n||1);
  let eq=0,pk=0,dd=0,mw=0,ml=0,cw=0,cl=0;rs.forEach(v=>{eq+=v;pk=Math.max(pk,eq);dd=Math.max(dd,pk-eq);if(v>0){cw++;cl=0}else if(v<0){cl++;cw=0}else{cw=0;cl=0}mw=Math.max(mw,cw);ml=Math.max(ml,cl)});
  return{n,wins:w.length,losses:l.length,wr,ci:wilson(w.length,n),avgW,avgL,b,exp:m,expCI:[m-1.96*se,m+1.96*se],sd:s,sqn:n>1&&s?Math.sqrt(Math.min(n,100))*m/s:0,sharpe:s?m/s:0,pf:gl?gp/gl:(gp>0?Infinity:0),dd,maxW:mw,maxL:ml,cur:cw?cw:-cl,kelly:b?wr-(1-wr)/b:0,net:sum(rs)}};
Q.simulate=(rs,P,N)=>{const n=rs.length;if(!n)return{pass:0,ddFail:0,dayFail:0,timeout:0,med:0};let pass=0,fd=0,fy=0,to=0;const ds=[],tp=P.tpd&&P.tpd.length?P.tpd:[1];
  for(let i=0;i<N;i++){let eq=0,res=0,d=1;for(;d<=P.days&&!res;d++){const k=tp[Math.random()*tp.length|0];let day=0;for(let j=0;j<k;j++){const r=rs[Math.random()*n|0]*P.risk;day+=r;eq+=r;if(eq<=-P.dd){res=2;break}if(day<=-P.daily){res=3;break}}if(!res&&eq>=P.target){res=1;break}}
    if(res===1){pass++;ds.push(d)}else if(res===2)fd++;else if(res===3)fy++;else to++}
  ds.sort((a,b)=>a-b);return{pass:pass/N,ddFail:fd/N,dayFail:fy/N,timeout:to/N,med:ds.length?ds[ds.length>>1]:0,N}};
Q.rows=strat=>{const d=window.INZAKI_DATA?window.INZAKI_DATA():{ideas:[]};return d.ideas.filter(t=>!strat||t.strategy===strat).slice().sort((a,b)=>String(a.trade_date).localeCompare(String(b.trade_date)))};
Q.run=(strat,P,N)=>{const rows=Q.rows(strat),rs=rows.map(t=>Number(t.r_result)||0),cnt={};rows.forEach(t=>{const k=dk(t.trade_date);cnt[k]=(cnt[k]||0)+1});const tpd=Object.values(cnt);const PP={...Q.defaults,...P,tpd};return{rs,n:rs.length,P:PP,st:Q.stats(rs),sim:Q.simulate(rs,PP,N||5000)}};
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
function read(){const g=i=>parseFloat($(i).value);return{strat:$('anS').value,P:{risk:g('anRisk')||.5,target:g('anTarget')||6,dd:g('anDD')||4,daily:g('anDaily')||2,days:Math.max(5,g('anDays')||60)}}}
function render(){
  const s=$('anS'),old=s.value,d=window.INZAKI_DATA?window.INZAKI_DATA():{ideas:[]};const names=[...new Set(d.ideas.map(t=>t.strategy).filter(Boolean))];
  s.innerHTML='<option value="">Semua strategi</option>'+names.map(n=>'<option>'+esc(n)+'</option>').join('');if(names.includes(old))s.value=old;
  const{strat,P}=read(),r=Q.run(strat,P,5000),S=r.st;last=r;Q.last=r;
  $('anWarn').innerHTML=!S.n?'<p class="anNote">Belum ada trade strategi untuk dianalisis.</p>':S.n<30?'<p class="anNote warn">Sampel kecil ('+S.n+' trade). Interval kepercayaan lebar dan hasil simulasi belum bisa diandalkan. Targetkan minimal 30 trade, idealnya 100.</p>':'';
  $('anStats').innerHTML='<div class="cards four">'+card('Sampel',S.n+' trade',S.wins+' menang · '+S.losses+' kalah')+card('Win rate',pct(S.wr),'CI 95%: '+pct(S.ci[0])+' – '+pct(S.ci[1]))+card('Expectancy',fR(S.exp),'CI 95%: '+fR(S.expCI[0])+' – '+fR(S.expCI[1]),S.exp>0?'positive':S.exp<0?'negative':'')+card('Profit factor',f2(S.pf),'Net '+fR(S.net))+'</div><div class="cards four">'+card('SQN',f2(S.sqn),'√min(n,100) × mean ÷ sd')+card('Std dev R',S.sd.toFixed(2),'Sharpe per trade '+S.sharpe.toFixed(2))+card('Max drawdown',fR(-S.dd),'dari puncak equity R','negative')+card('Kelly',pct(Math.max(0,S.kelly)),'½ Kelly '+pct(Math.max(0,S.kelly)/2)+' · payoff '+S.b.toFixed(2))+'</div><div class="cards four">'+card('Rata-rata menang',fR(S.avgW),'')+card('Rata-rata kalah',fR(-S.avgL),'')+card('Streak terpanjang',S.maxW+' W / '+S.maxL+' L','')+card('Streak saat ini',S.cur>0?S.cur+' menang':S.cur<0?(-S.cur)+' kalah':'-','')+'</div>';
  hist(r.rs);
  const m=r.sim,fail=m.ddFail+m.dayFail;
  $('anMC').innerHTML='<div class="cards four">'+card('Peluang lulus',pct(m.pass),'target '+P.target+'% dalam '+P.days+' hari','positive')+card('Gagal (max DD)',pct(m.ddFail),'DD statis '+P.dd+'%','negative')+card('Gagal (daily loss)',pct(m.dayFail),'batas harian '+P.daily+'%','negative')+card('Median hari lulus',m.med?m.med+' hari':'-','timeout '+pct(m.timeout))+'</div>';
  const lv=[.25,.5,.75,1,1.5,2],pts=lv.map(rk=>({risk:rk,sim:Q.simulate(r.rs,{...r.P,risk:rk},2500)}));sweep(pts,P.risk);
  const best=pts.reduce((a,b)=>b.sim.pass>a.sim.pass?b:a,pts[0]);
  $('anBest').innerHTML=S.n?'Dari simulasi, risiko <b>'+best.risk+'%</b> per trade memberi peluang lulus tertinggi (<b>'+pct(best.sim.pass)+'</b>, gagal '+pct(best.sim.ddFail+best.sim.dayFail)+'). Bandingkan dengan ½ Kelly '+pct(Math.max(0,S.kelly)/2)+' dari akun; Kelly mengasumsikan edge yang pasti benar, sehingga praktiknya pakai jauh lebih kecil.':'';
}
function bind(){['anRun'].forEach(i=>$(i).addEventListener('click',render));$('anS').addEventListener('change',render);let rz;window.addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(!$('analytics').classList.contains('hidden'))render()},300)})}
window.INZAKI_ANALYTICS={render};
document.addEventListener('DOMContentLoaded',bind);
})();
