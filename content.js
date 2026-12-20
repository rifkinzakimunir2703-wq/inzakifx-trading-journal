/* INZAKI TRADE - Generator Konten (V23). Membaca data portal lewat window.INZAKI_DATA() dan menggambar PNG (1080x1440 / 1080x1080 / 1080x1920).
   V23: template Winrate Strategi (statistik gabungan + peringkat per strategi). V22: filter pair/akun/periode, template Progres Akun, Kurva Equity, Perbandingan Pair, Kalender, Payout, mode sensor, carousel, caption, ukuran. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const MON=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const G='#16D99A',MU='#9fb5ac',NEG='#e8eeea',RED='#f0766b';
const logoP=new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src='logo.png'});
const D=()=>window.INZAKI_DATA?window.INZAKI_DATA():{ideas:[],trades:[],accounts:[],payouts:[],canon:s=>s};
const dk=t=>{const d=new Date(t);return isNaN(d)?'':d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const fdate=t=>{const d=new Date(t);return isNaN(d)?'-':String(d.getDate()).padStart(2,'0')+' '+MON[d.getMonth()]+' '+d.getFullYear()};
const sdate=t=>{const d=new Date(t);return isNaN(d)?'-':d.getDate()+' '+MON[d.getMonth()].slice(0,3)};
const jam=t=>{const z=new Date(t.trade_date);if(isNaN(z))return'-';const h=z.getHours(),m=z.getMinutes();return(h===12&&m===0)?'-':String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')};
const fR=v=>(v>0?'+':'')+v.toFixed(2)+'R',fM=v=>(v<0?'-':v>0?'+':'')+'$'+Math.abs(v).toFixed(2);
const money=v=>'$'+Number(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const stat=r=>r>0?'TP':r<0?'SL':'BE';
const sym=s=>/XAU/i.test(s||'')?'XAUUSD':/NAS/i.test(s||'')?'NASDAQ':/EURUSD/i.test(s||'')?'EURUSD':(s||'-');
const rOf=t=>Number(t.r_result)||0,plOf=t=>Number(t.pl)||0;
const byDate=(a,b)=>String(b.trade_date).localeCompare(String(a.trade_date));
const BASEPAIRS=['XAUUSD','NASDAQ','EURUSD'];
/* Pair dikenali dari kolom symbol (jurnal akun) atau nama strategi (jurnal strategi). Strategi "Lainnya GBPUSD" -> GBPUSD. */
const pairOf=t=>{const s=(String(t.symbol||'').trim()||String(t.strategy||'')).toUpperCase();
  if(/XAU|GOLD/.test(s))return'XAUUSD';if(/NAS|US100|USTEC/.test(s))return'NASDAQ';
  const m=s.match(/\b[A-Z]{6}\b/);if(m)return m[0];return s&&s!=='LAINNYA'?s:'LAINNYA'};
const cens=()=>!!($('cgCens')&&$('cgCens').checked);
const aName=(d,a)=>cens()?'Akun '+(d.accounts.indexOf(a)+1):(a.account_name||'-');
const aLbl=(d,a)=>(a.firm||'')+' · '+(cens()?'Akun '+(d.accounts.indexOf(a)+1):(a.account_name||''));
const sumPl=(d,id)=>d.trades.filter(t=>t.account_id===id).reduce((a,t)=>a+plOf(t),0);
const balOf=(d,a)=>d.bal?d.bal(a):(a.current_balance!=null&&a.current_balance!=='')?Number(a.current_balance):Number(a.account_size||0)+sumPl(d,a.id);
const PER={'':'semua waktu','7':'7 hari terakhir','30':'30 hari terakhir',mtd:'bulan ini',lm:'bulan lalu',ytd:'tahun ini'};
function range(per){const n=new Date(),y=n.getFullYear(),m=n.getMonth(),ago=k=>{const s=new Date(n);s.setDate(s.getDate()-k);return dk(s)};
  if(per==='7')return[ago(6),dk(n)];if(per==='30')return[ago(29),dk(n)];if(per==='mtd')return[dk(new Date(y,m,1)),dk(n)];
  if(per==='lm')return[dk(new Date(y,m-1,1)),dk(new Date(y,m,0))];if(per==='ytd')return[dk(new Date(y,0,1)),dk(n)];return['','9999-12-31']}
/* Ambil baris sesuai sumber (R/$), pair, akun, periode. Hasil urut lama -> baru. */
function pick(d,SRC,F){const[a,b]=range(F.per||''),src=SRC==='R'?d.ideas:d.trades;
  return src.filter(t=>{const k=dk(t.trade_date);return(!F.pair||pairOf(t)===F.pair)&&(SRC==='R'||!F.acc||String(t.account_id)===F.acc)&&k>=a&&k<=b}).sort((p,q)=>String(p.trade_date).localeCompare(String(q.trade_date)))}
function sts(rows,val){const v=rows.map(val),n=v.length,w=v.filter(z=>z>0).length,gp=v.filter(z=>z>0).reduce((s,z)=>s+z,0),gl=Math.abs(v.filter(z=>z<0).reduce((s,z)=>s+z,0));let eq=0,pk=0,dd=0;v.forEach(z=>{eq+=z;pk=Math.max(pk,eq);dd=Math.max(dd,pk-eq)});
  return{n,w,wr:n?w/n*100:0,gp,gl,net:eq,dd,pf:gl?gp/gl:(gp>0?Infinity:0)}}
const fpf=s=>s.gl?(s.gp/s.gl).toFixed(2):(s.gp>0?'∞':'-');
const tags=p=>['#inzakitrade','#trading','#forex','#propfirm','#jurnaltrading',p?'#'+String(p).toLowerCase():''].filter(Boolean).join(' ');
const capTxt=(lines,p)=>lines.filter(Boolean).join('\n')+'\n\nJurnal pribadi, bukan ajakan beli/jual.\n'+tags(p);
let shot=null,blob=null,url=null,tok=0,tm;
const pairLabel=()=>$('cgPair')&&$('cgPair').value||'semua pair';
const perLabel=()=>PER[$('cgPer')?$('cgPer').value:'']||'semua waktu';
const monthLabel=()=>{const v=($('cgMonth')&&$('cgMonth').value)||dk(new Date()).slice(0,7),p=v.split('-');return MON[(+p[1]||1)-1]+' '+p[0]};
function accSub(){const d=D(),a=d.accounts.find(x=>String(x.id)===($('cgAcc')?$('cgAcc').value:''));return a?aLbl(d,a)+' · $'+Number(a.account_size||0).toLocaleString('en-US')+' · '+d.canon(a.status):'Semua akun berjalan'}
const DEF={entry:['INZAKI ENTRY MODEL',e=>e?sym(e.strategy)+' · '+(e.session||'-')+' Session':'XAUUSD · London Session'],
  hasil:['HASIL TRADE',()=>''],
  hist:['HISTORY TRADE',()=>'Riwayat '+pairLabel()+' · '+perLabel()],
  strategi:['WINRATE STRATEGI',()=>'Statistik per strategi · '+(($('cgPair')&&$('cgPair').value)?pairLabel()+' · ':'')+perLabel()],
  kunci:['RINGKASAN KUNCI',()=>'Edge dan peluang lulus · '+perLabel()],
  funnel:['FUNNEL AKUN',()=>'Dari beli sampai payout'],
  progres:['PROGRES AKUN',()=>accSub()],
  equity:['KURVA EQUITY',()=>pairLabel()+' · '+perLabel()],
  pairs:['PERBANDINGAN PAIR',()=>'Performa per pair · '+perLabel()],
  kalender:['KALENDER TRADING',()=>monthLabel()],
  harian:['REKAP HARIAN',()=>fdate($('cgDate').value||new Date())],
  mingguan:['REKAP MINGGUAN',()=>'Performa 7 hari terakhir'],
  bulanan:['REKAP BULANAN',()=>monthLabel()],
  propfirm:['PERFORMA PROPFIRM',()=>'Ringkasan akun dan payout'],
  payout:['PAYOUT DITERIMA',()=>'Disiplin dan risk management'],
  statistik:['STATISTIK STRATEGI',e=>e?e.strategy:'Semua strategi'],
  probabilitas:['PROBABILITAS LULUS',()=>'Simulasi Monte Carlo dari riwayat R'],
  kutipan:['DISIPLIN ADALAH EDGE YANG BERTUMBUH',()=>'Konsisten setiap sesi.'],
  edukasi:['TIPS RISK MANAGEMENT',()=>'Tetapkan risiko tetap per trade | Letakkan stop di titik invalidasi | Hitung ukuran lot dari jarak stop']};
const LIVE_SUB=['kunci','hist','strategi','progres','equity','pairs','kalender','harian','bulanan'];
/* Kontrol yang relevan per template */
const SHOW={cgE:['entry','hasil','mingguan','statistik','probabilitas'],cgSrc:['hist','equity','pairs','kalender','mingguan','harian','bulanan'],cgPair:['hist','strategi','kunci','equity','kalender','mingguan','harian','bulanan'],cgAcc:['hist','progres','equity','pairs','kalender','mingguan','harian','bulanan'],cgPer:['hist','strategi','equity','pairs'],cgRows:['hist'],cgPhase:['progres'],cgMonth:['kalender','bulanan'],cgDate:['harian'],cgPay:['payout'],cgFile:['entry','hasil','payout']};
function sync(){const T=$('cgT').value;Object.keys(SHOW).forEach(id=>{const l=$(id).closest('label');if(l)l.classList.toggle('hidden',!SHOW[id].includes(T))})}
function ideaSel(){const s=$('cgE'),old=s.value;s.innerHTML='';D().ideas.slice().sort(byDate).slice(0,60).forEach(e=>{const o=document.createElement('option');o.value=e.id;o.textContent=sdate(e.trade_date)+' · '+e.strategy+' · '+fR(rOf(e));s.appendChild(o)});if(!s.options.length)s.innerHTML='<option value="">(belum ada trade)</option>';if(old&&[...s.options].some(o=>o.value===old))s.value=old}
function pairSel(){const s=$('cgPair'),old=s.value,d=D(),set=new Set(BASEPAIRS);d.ideas.forEach(t=>set.add(pairOf(t)));d.trades.forEach(t=>set.add(pairOf(t)));set.delete('-');set.delete('');
  s.innerHTML='<option value="">Semua pair</option>'+[...set].map(p=>'<option value="'+p+'">'+p+'</option>').join('');if(old&&set.has(old))s.value=old}
function accSel(){const s=$('cgAcc'),old=s.value,d=D();s.innerHTML='<option value="">Semua akun</option>';d.accounts.forEach(a=>{const o=document.createElement('option');o.value=a.id;o.textContent=(a.firm||'')+' · '+(a.account_name||'');s.appendChild(o)});if(old&&[...s.options].some(o=>o.value===old))s.value=old}
function paySel(){const s=$('cgPay'),old=s.value,d=D();s.innerHTML='';d.payouts.slice().sort((a,b)=>String(b.payout_date).localeCompare(String(a.payout_date))).forEach(p=>{const a=d.accounts.find(x=>x.id===p.account_id),o=document.createElement('option');o.value=p.id;o.textContent=sdate(p.payout_date)+' · '+(a?a.firm:'-')+' · '+money(p.amount||0)+' · '+p.status;s.appendChild(o)});if(!s.options.length)s.innerHTML='<option value="">(belum ada payout)</option>';if(old&&[...s.options].some(o=>o.value===old))s.value=old}
function defaults(){const e=D().ideas.find(x=>String(x.id)===$('cgE').value),d=DEF[$('cgT').value];$('cgTitle').value=d[0];$('cgSub').value=d[1](e)}
function subOnly(){const T=$('cgT').value;if(!LIVE_SUB.includes(T))return;const e=D().ideas.find(x=>String(x.id)===$('cgE').value);$('cgSub').value=DEF[T][1](e)}
function queue(){clearTimeout(tm);tm=setTimeout(draw,150)}
const rr=(x,a,b,w,h,r)=>{x.beginPath();x.roundRect(a,b,w,h,r)};
function cover(x,i,a,b,w,h){const k=Math.max(w/i.width,h/i.height),dw=i.width*k,dh=i.height*k;x.drawImage(i,a+(w-dw)/2,b+(h-dh)/2,dw,dh)}
function compose(c,sz){const p=sz.split('x'),W=+p[0],H=+p[1];if(W===1080&&H===1440)return c;
  const o=document.createElement('canvas');o.width=W;o.height=H;const x=o.getContext('2d');
  const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,'#0b1a15');g.addColorStop(.5,'#070c0a');g.addColorStop(1,'#050807');x.fillStyle=g;x.fillRect(0,0,W,H);
  const k=Math.min(W/1080,H/1440),w=1080*k,h=1440*k;x.drawImage(c,(W-w)/2,(H-h)/2,w,h);return o}
const toBlob=c=>new Promise(r=>c.toBlob(r,'image/png'));

/* Membangun satu gambar. UI=true: pakai judul/subjudul dari input. UI=false (carousel): pakai bawaan template. */
async function build(T,UI){
  await Promise.all(['800 70px','600 26px','400 26px','200 40px'].map(f=>document.fonts.load(f+' Outfit').catch(()=>0)));
  const lg=await logoP,SRC=$('cgSrc').value,d=D(),e=d.ideas.find(v=>String(v.id)===$('cgE').value);
  const F={pair:$('cgPair').value,acc:$('cgAcc').value,per:$('cgPer').value};
  let cap='';
  const c=document.createElement('canvas');c.width=1080;c.height=1440;const x=c.getContext('2d');
  let g=x.createLinearGradient(0,0,1080,1440);g.addColorStop(0,'#0b1a15');g.addColorStop(.5,'#070c0a');g.addColorStop(1,'#050807');x.fillStyle=g;x.fillRect(0,0,1080,1440);
  g=x.createRadialGradient(1080,0,0,1080,0,700);g.addColorStop(0,'rgba(22,217,154,.18)');g.addColorStop(1,'rgba(22,217,154,0)');x.fillStyle=g;x.fillRect(0,0,1080,1440);
  const mark=(a,b,w,h,al)=>{if(!lg)return;x.save();x.globalAlpha=al||1;x.globalCompositeOperation='lighten';x.drawImage(lg,a,b,w,h);x.restore()};
  mark(56,56,46,56);x.textBaseline='middle';x.fillStyle='#fff';x.font='800 26px Outfit';x.letterSpacing='6px';x.fillText('INZAKI',122,84);const iw=x.measureText('INZAKI').width+14;x.font='200 26px Outfit';x.fillText('TRADE',122+iw,84);x.letterSpacing='0px';
  x.textAlign='right';x.fillStyle=MU;x.font='400 26px Outfit';x.fillText('@inzaki.trade',1024,84);x.textAlign='left';
  let title,sub;if(UI){if(!$('cgTitle').value)defaults();title=$('cgTitle').value.trim();sub=$('cgSub').value}else{title=DEF[T][0];sub=DEF[T][1](e)}
  if(T!=='kutipan'){const w=title.split(/\s+/),f=w.shift()||'',rest=w.join(' ');let sz=76;const mw=()=>{x.font='800 '+sz+'px Outfit';return x.measureText(f+' '+rest).width};while(mw()>968&&sz>36)sz-=2;x.fillStyle='#fff';x.fillText(f+(rest?' ':''),56,182);const fw=x.measureText(f+(rest?' ':'')).width;x.fillStyle=G;x.fillText(rest,56+fw,182);if(sub&&T!=='edukasi'){x.fillStyle='#cfe8df';x.font='400 34px Outfit';x.fillText(sub,56,254,968)}}
  const frame=(y,h)=>{rr(x,56,y,968,h,40);x.save();x.clip();x.fillStyle='#000';x.fillRect(56,y,968,h)};
  const edge=(y,h)=>{x.restore();x.strokeStyle='#1c6b52';x.lineWidth=3;rr(x,56,y,968,h,40);x.stroke()};
  const foot=t=>{x.textAlign='center';x.fillStyle=MU;x.font='400 26px Outfit';x.fillText(t||'Jurnal pribadi, bukan ajakan beli/jual',540,1378);x.textAlign='left'};
  const tile=(a,b,px,py,w,h,col)=>{x.fillStyle='#0f1a16';rr(x,px,py,w,h,32);x.fill();x.fillStyle=MU;x.font='600 24px Outfit';x.textAlign='center';x.fillText(a,px+w/2,py+h*.3);x.fillStyle=col||'#fff';x.font='800 48px Outfit';x.fillText(b,px+w/2,py+h*.68,w-24);x.textAlign='left'};
  const tiles3=(y,h,arr)=>arr.forEach((a,k)=>tile(a[0],a[1],56+k*330,y,308,h,a[2]));
  const ph=t=>{x.fillStyle='#5f776d';x.font='400 28px Outfit';x.textAlign='center';x.fillText(t,540,800);x.textAlign='left'};
  const bar=(px,py,w,pct,col)=>{x.fillStyle='#141b18';rr(x,px,py,w,18,9);x.fill();if(pct>0){x.fillStyle=col;rr(x,px,py,Math.max(18,w*Math.min(1,pct/100)),18,9);x.fill()}};
  const val=SRC==='R'?rOf:plOf,fm=SRC==='R'?fR:fM;

  if(T==='entry'||T==='hasil'){const fy=T==='entry'?312:262,fh=T==='entry'?976:918;frame(fy,fh);
    if(shot)cover(x,shot,56,fy,968,fh);
    else if(T==='entry')ph('Unggah screenshot chart di atas');
    else if(e){x.fillStyle='#070b0a';x.fillRect(56,fy,968,fh);x.fillStyle=MU;x.font='400 30px Outfit';x.fillText('Hasil',100,400);const r=rOf(e);x.fillStyle=r>=0?G:NEG;x.font='800 96px Outfit';x.fillText(fR(r),100,490);
      [['Strategi',e.strategy||'-'],['Arah',e.side||'-'],['Sesi',e.session||'-'],['Timeframe',e.timeframe||'-'],['Tanggal',fdate(e.trade_date)]].forEach((a,k)=>{const cx=100+(k%2)*450,cy=640+Math.floor(k/2)*150;x.fillStyle=MU;x.font='400 26px Outfit';x.fillText(a[0],cx,cy);x.fillStyle='#fff';x.font='600 36px Outfit';x.fillText(String(a[1]),cx,cy+54,400)})}
    edge(fy,fh);
    if(T==='entry'){x.fillStyle='#fff';x.font='600 32px Outfit';x.fillText(e?fdate(e.trade_date):'',56,1352);x.strokeStyle='#1e8a68';x.lineWidth=2;rr(x,850,1320,174,64,32);x.stroke();x.fillStyle=G;x.font='600 28px Outfit';x.textAlign='center';x.fillText('Geser →',937,1353);x.textAlign='left';
      cap=capTxt(e?['Entry model '+pairOf(e)+' · '+(e.side||'')+' · '+(e.session||'')+' session','Tanggal '+fdate(e.trade_date)]:['Entry model'],e?pairOf(e):'')}
    else{const r=e?rOf(e):0;tiles3(1212,140,[['STATUS',e?stat(r):'-',G],['HASIL',e?fR(r):'-'],['SESI',e?(e.session||'-'):'-']]);foot();
      cap=capTxt(e?['Hasil trade '+pairOf(e)+': '+stat(r)+' '+fR(r),(e.side||'')+' · '+(e.session||'')+' · '+fdate(e.trade_date)]:['Hasil trade'],e?pairOf(e):'')}}

  if(T==='hist'){frame(312,976);x.fillStyle='#0a0f0d';x.fillRect(56,312,968,976);
    const N=Math.max(3,Math.min(14,parseInt($('cgRows').value)||9)),all=pick(d,SRC,F).reverse(),rows=all.slice(0,N),rh=Math.min(84,Math.floor(720/N));
    const cols=[['TANGGAL',84,'l'],[SRC==='R'?'STRATEGI':'PAIR',270,'l'],['ARAH',620,'l'],[SRC==='R'?'SESI':'AKUN',730,'l'],['HASIL',996,'r']];
    x.font='600 20px Outfit';x.fillStyle='#8fa69c';cols.forEach(q=>{x.textAlign=q[2]==='r'?'right':'left';x.fillText(q[0],q[1],360)});
    rows.forEach((t,k)=>{const y=402+rh*(k+.5);if(k%2===0){x.fillStyle='rgba(255,255,255,.03)';x.fillRect(70,y-rh/2+2,940,rh-4)}x.font='400 25px Outfit';x.fillStyle='#d5dbd8';x.textAlign='left';
      const acc=d.accounts.find(a=>a.id===t.account_id);
      [[sdate(t.trade_date),84,160],[SRC==='R'?t.strategy:pairOf(t),270,330],[t.side||'-',620,100],[SRC==='R'?(t.session||'-'):(acc?aName(d,acc):'-'),730,150]].forEach(q=>x.fillText(String(q[0]||'-'),q[1],y,q[2]));
      const v=val(t);x.textAlign='right';x.font='700 26px Outfit';x.fillStyle=v>=0?G:NEG;x.fillText(fm(v),996,y)});
    if(!rows.length)ph('Belum ada data'+(F.pair?' '+F.pair:'')+' pada filter ini');
    const S=sts(all,val);
    x.fillStyle='#0f1a16';rr(x,76,1190,928,80,24);x.fill();x.textAlign='left';x.fillStyle=MU;x.font='600 22px Outfit';x.fillText('TOTAL '+S.n+' TRADE · WIN RATE '+Math.round(S.wr)+'%',104,1230);x.textAlign='right';x.fillStyle=S.net>=0?G:NEG;x.font='800 32px Outfit';x.fillText(fm(S.net),980,1230);x.textAlign='left';edge(312,976);
    foot(all.length>N?'Menampilkan '+N+' trade terakhir dari '+all.length+'. Bukan ajakan beli/jual':'');
    cap=capTxt(['History trade '+pairLabel()+' ('+perLabel()+')','Total '+fm(S.net)+' dari '+S.n+' trade, win rate '+Math.round(S.wr)+'%'],F.pair)}

  if(T==='progres'){const PH=$('cgPhase').value,one=F.acc?d.accounts.find(a=>String(a.id)===F.acc):null,live=d.accounts.filter(a=>!['Fail','Closed'].includes(d.canon(a.status))&&(!PH||d.canon(a.status)===PH));
    if(one){const a=one,size=Number(a.account_size||0),bal=balOf(d,a),prof=bal-size,pc=size?prof/size*100:0,tgt=size*Number(a.target_pct||0)/100,prog=tgt>0?Math.max(0,Math.min(100,prof/tgt*100)):0,tk=dk(new Date()),lc=d.calc?d.calc(a):null,dayPL=lc?lc.dPL:d.trades.filter(t=>t.account_id===a.id&&dk(t.trade_date)===tk).reduce((s,t)=>s+plOf(t),0),base=(bal-dayPL)>0?bal-dayPL:size,dlLim=lc?lc.dlLim:base*Number(a.daily_loss_pct||0)/100,mdLim=lc?lc.mdLim:size*Number(a.max_dd_pct||0)/100,dlUsed=lc?lc.dlUsed:Math.max(0,-dayPL),mdUsed=lc?lc.mdUsed:Math.max(0,size-bal),tr=d.trades.filter(t=>t.account_id===a.id),wins=tr.filter(t=>plOf(t)>0).length,wr=tr.length?Math.round(wins/tr.length*100):0,st=d.canon(a.status);
      x.fillStyle='#0f1a16';rr(x,56,312,968,220,32);x.fill();x.fillStyle=MU;x.font='600 24px Outfit';x.fillText('BALANCE',92,362);x.fillStyle='#fff';x.font='800 84px Outfit';x.fillText(money(bal),92,448,880);x.fillStyle=prof>=0?G:NEG;x.font='600 30px Outfit';x.fillText(fM(prof)+' · '+(pc>=0?'+':'')+pc.toFixed(2)+'%',92,502);
      tiles3(560,150,[['FASE',st,G],['TRADE',String(tr.length)],['WIN RATE',wr+'%']]);
      const row=(y,t,r,s,pct,col)=>{x.fillStyle='#0f1a16';rr(x,56,y,968,150,28);x.fill();x.fillStyle='#fff';x.font='600 28px Outfit';x.fillText(t,92,y+40);x.textAlign='right';x.fillStyle=MU;x.font='400 24px Outfit';x.fillText(r,988,y+40);x.textAlign='left';x.fillStyle=MU;x.font='400 24px Outfit';x.fillText(s,92,y+84);bar(92,y+106,896,pct,col)};
      row(740,'Profit target ('+Number(a.target_pct||0)+'%)','Progress '+prog.toFixed(0)+'%','$'+Math.max(0,prof).toFixed(2)+' dari $'+tgt.toFixed(2),prog,G);
      row(910,'Max daily loss','Sisa $'+Math.max(0,dlLim-dlUsed).toFixed(2),'$'+dlUsed.toFixed(2)+' dari batas $'+dlLim.toFixed(2),dlLim>0?dlUsed/dlLim*100:0,(dlLim>0&&dlUsed>=dlLim)?RED:'#cfd8d3');
      row(1080,'Max loss','Sisa $'+Math.max(0,mdLim-mdUsed).toFixed(2),'$'+mdUsed.toFixed(2)+' dari batas $'+mdLim.toFixed(2),mdLim>0?mdUsed/mdLim*100:0,(mdLim>0&&mdUsed>=mdLim)?RED:'#cfd8d3');
      foot('Data dari portal. Bukan ajakan beli/jual');
      cap=capTxt(['Progres akun '+aLbl(d,a)+' ('+st+')','Balance '+money(bal)+' · P&L '+fM(prof)+' · target '+prog.toFixed(0)+'%'],'')}
    else{const L=live.slice(0,6);
      if(!L.length)ph('Belum ada akun berjalan'+(PH?' di '+PH:''));
      L.forEach((a,k)=>{const y=312+k*150,size=Number(a.account_size||0),bal=balOf(d,a),prof=bal-size,tgt=size*Number(a.target_pct||0)/100,prog=tgt>0?Math.max(0,Math.min(100,prof/tgt*100)):0;
        x.fillStyle='#0f1a16';rr(x,56,y,968,134,28);x.fill();x.fillStyle='#fff';x.font='600 28px Outfit';x.fillText(aLbl(d,a),92,y+38,560);x.fillStyle=MU;x.font='400 22px Outfit';x.fillText('$'+size.toLocaleString('en-US')+' · '+d.canon(a.status),92,y+72,560);
        x.textAlign='right';x.fillStyle=prof>=0?G:NEG;x.font='800 34px Outfit';x.fillText(fM(prof),988,y+40);x.fillStyle=MU;x.font='400 22px Outfit';x.fillText('Target '+prog.toFixed(0)+'%',988,y+72);x.textAlign='left';bar(92,y+96,896,prog,G)});
      foot(live.length>6?'6 dari '+live.length+' akun berjalan. Bukan ajakan beli/jual':'Data dari portal. Bukan ajakan beli/jual');
      cap=capTxt(['Progres '+live.length+' akun berjalan'+(PH?' ('+PH+')':'')],'')}}

  if(T==='equity'){const rows=pick(d,SRC,F),S=sts(rows,val);frame(312,700);x.fillStyle='#0a0f0d';x.fillRect(56,312,968,700);
    if(rows.length<2)ph('Butuh minimal 2 trade untuk kurva equity');
    else{const pts=[0];let eq=0;rows.forEach(t=>{eq+=val(t);pts.push(eq)});
      const X0=176,X1=988,Y0=360,Y1=950,mn=Math.min(...pts,0),mx=Math.max(...pts,0)===mn?mn+1:Math.max(...pts,0),n=pts.length,X=i=>X0+i/(n-1)*(X1-X0),Y=v=>Y1-(v-mn)/(mx-mn)*(Y1-Y0),col=eq>=0?G:RED;
      x.font='400 22px Outfit';x.textAlign='right';
      for(let i=0;i<=4;i++){const v=mx-(mx-mn)*i/4,yy=Y(v);x.strokeStyle='#18221d';x.lineWidth=2;x.beginPath();x.moveTo(X0,yy);x.lineTo(X1,yy);x.stroke();x.fillStyle=MU;x.fillText(SRC==='R'?v.toFixed(1)+'R':'$'+Math.round(v),X0-14,yy)}
      if(mn<0&&mx>0){x.setLineDash([8,8]);x.strokeStyle='#3a4640';x.beginPath();x.moveTo(X0,Y(0));x.lineTo(X1,Y(0));x.stroke();x.setLineDash([])}
      const gr=x.createLinearGradient(0,Y0,0,Y1);gr.addColorStop(0,col+'55');gr.addColorStop(1,col+'00');
      x.beginPath();pts.forEach((v,i)=>i?x.lineTo(X(i),Y(v)):x.moveTo(X(i),Y(v)));x.lineTo(X(n-1),Y(Math.max(mn,Math.min(0,mx))));x.lineTo(X(0),Y(Math.max(mn,Math.min(0,mx))));x.closePath();x.fillStyle=gr;x.fill();
      x.beginPath();pts.forEach((v,i)=>i?x.lineTo(X(i),Y(v)):x.moveTo(X(i),Y(v)));x.strokeStyle=col;x.lineWidth=5;x.lineJoin='round';x.stroke();
      x.fillStyle=col;x.beginPath();x.arc(X(n-1),Y(eq),11,0,7);x.fill();x.textAlign='left';x.font='800 44px Outfit';x.fillStyle=col;x.fillText(fm(eq),X0+18,Y0+8);
      x.font='400 22px Outfit';x.fillStyle=MU;x.textAlign='left';x.fillText(sdate(rows[0].trade_date),X0,984);x.textAlign='right';x.fillText(sdate(rows[rows.length-1].trade_date),X1,984);x.textAlign='left'}
    edge(312,700);tiles3(1060,150,[['NET',fm(S.net),S.net>0?G:'#fff'],['WIN RATE',S.wr.toFixed(0)+'%'],['MAX DD',fm(-S.dd)]]);foot();
    cap=capTxt(['Kurva equity '+pairLabel()+' ('+perLabel()+')','Net '+fm(S.net)+' · '+S.n+' trade · win rate '+Math.round(S.wr)+'% · max DD '+fm(-S.dd)],F.pair)}

  if(T==='pairs'){const rows=pick(d,SRC,{...F,pair:''}),m={};rows.forEach(t=>{const k=pairOf(t);(m[k]=m[k]||[]).push(t)});
    const all=Object.entries(m).sort((a,b)=>b[1].length-a[1].length),list=all.slice(0,5);
    if(!list.length)ph('Belum ada data pada filter ini');
    list.forEach(([k,r],i)=>{const S=sts(r,val),y=312+i*196;x.fillStyle='#0f1a16';rr(x,56,y,968,178,32);x.fill();
      x.fillStyle='#fff';x.font='800 44px Outfit';x.fillText(k,92,y+44);x.fillStyle=MU;x.font='400 24px Outfit';x.fillText(S.n+' trade',92,y+88);
      x.textAlign='right';x.fillStyle=S.net>=0?G:NEG;x.font='800 48px Outfit';x.fillText(fm(S.net),988,y+44);x.fillStyle=MU;x.font='400 24px Outfit';x.fillText('WR '+S.wr.toFixed(0)+'% · PF '+fpf(S),988,y+88);x.textAlign='left';bar(92,y+128,896,S.wr,G)});
    foot(all.length>5?'5 pair teratas dari '+all.length+'. Bukan ajakan beli/jual':'');
    cap=capTxt(['Perbandingan pair ('+perLabel()+')'].concat(list.map(([k,r])=>{const S=sts(r,val);return k+': '+fm(S.net)+' · WR '+Math.round(S.wr)+'% · '+S.n+' trade'})),'')}

  if(T==='kalender'){const mv=($('cgMonth').value||dk(new Date()).slice(0,7)).split('-'),yy=+mv[0],mm=+mv[1],key=yy+'-'+String(mm).padStart(2,'0'),src=pick(d,SRC,{...F,per:''}),pl={},cnt={};
    src.forEach(t=>{const k=dk(t.trade_date);if(k.slice(0,7)===key){pl[k]=(pl[k]||0)+val(t);cnt[k]=(cnt[k]||0)+1}});
    const first=new Date(yy,mm-1,1).getDay(),dim=new Date(yy,mm,0).getDate(),cw=131,ch=120,gap=8;
    x.font='600 20px Outfit';x.fillStyle='#8fa69c';x.textAlign='center';['MIN','SEN','SEL','RAB','KAM','JUM','SAB'].forEach((n,i)=>x.fillText(n,56+i*(cw+gap)+cw/2,366));
    for(let dd=1;dd<=dim;dd++){const idx=first+dd-1,col=idx%7,row=Math.floor(idx/7),cx=56+col*(cw+gap),cy=396+row*(ch+gap),k=key+'-'+String(dd).padStart(2,'0'),has=k in pl,v=pl[k]||0;
      x.fillStyle=!has?'#0b110f':v>0?'#0c2a22':v<0?'#2a1a1a':'#0f1a16';rr(x,cx,cy,cw,ch,22);x.fill();if(has){x.strokeStyle=v>0?'#1d5a47':v<0?'#5a2f2c':'#2d3531';x.lineWidth=2;rr(x,cx,cy,cw,ch,22);x.stroke()}
      x.textAlign='left';x.fillStyle=has?'#cfe8df':'#5f776d';x.font='400 22px Outfit';x.fillText(String(dd),cx+14,cy+24);
      if(has){x.textAlign='center';x.fillStyle=v>0?G:v<0?RED:'#fff';x.font='800 28px Outfit';x.fillText(SRC==='R'?(v>0?'+':'')+v.toFixed(1)+'R':(v>0?'+':v<0?'-':'')+Math.abs(Math.round(v)),cx+cw/2,cy+ch*.64,cw-12)}}
    x.textAlign='left';const days=Object.keys(pl),net=days.reduce((a,k)=>a+pl[k],0),up=days.filter(k=>pl[k]>0).length,nt=Object.values(cnt).reduce((a,b)=>a+b,0);
    tiles3(1214,130,[['NET BULAN',fm(net),net>0?G:'#fff'],['HARI PROFIT',up+' / '+days.length],['TRADE',String(nt)]]);foot();
    cap=capTxt(['Kalender trading '+MON[mm-1]+' '+yy+(F.pair?' · '+F.pair:''),'Net '+fm(net)+' · hari profit '+up+'/'+days.length+' · '+nt+' trade'],F.pair)}

  if(T==='mingguan'){const ref=e?dk(e.trade_date):dk(new Date()),days=[],src=pick(d,SRC,{pair:F.pair,acc:F.acc,per:''});
    for(let k=6;k>=0;k--){const q=new Date(ref+'T12:00:00');q.setDate(q.getDate()-k);const iso=dk(q);days.push({iso,l:['Min','Sen','Sel','Rab','Kam','Jum','Sab'][q.getDay()],p:src.filter(t=>dk(t.trade_date)===iso).reduce((a,t)=>a+val(t),0)})}
    const L=src.filter(t=>{const k=dk(t.trade_date);return k>=days[0].iso&&k<=ref}),S=sts(L,val);
    [['NET',fm(S.net)],['WIN RATE',Math.round(S.wr)+'%'],['TRADE',String(S.n)],['PROFIT FACTOR',S.gl?(S.gp/S.gl).toFixed(2):(S.gp>0?'∞':'-')]].forEach((a,k)=>tile(a[0],a[1],56+(k%2)*494,312+Math.floor(k/2)*210,474,190,k===0&&S.net>0?G:'#fff'));
    const mx=Math.max(.0001,...days.map(q=>Math.abs(q.p))),base=1030;x.fillStyle=MU;x.font='600 22px Outfit';x.fillText('HASIL HARIAN ('+(SRC==='R'?'R':'USD')+')'+(F.pair?' · '+F.pair:''),56,770);x.strokeStyle='#202522';x.lineWidth=2;x.beginPath();x.moveTo(56,base);x.lineTo(1024,base);x.stroke();
    days.forEach((q,k)=>{const bx=70+k*138,h=Math.abs(q.p)/mx*190;if(q.p>=0){x.fillStyle=G;x.fillRect(bx,base-h-1,70,Math.max(h,3))}else{x.fillStyle='#d5dbd8';x.fillRect(bx,base+1,70,Math.max(h,3))}x.fillStyle=MU;x.font='400 22px Outfit';x.textAlign='center';x.fillText(q.l,bx+35,1265);x.textAlign='left'});foot();
    cap=capTxt(['Rekap 7 hari'+(F.pair?' '+F.pair:''),'Net '+fm(S.net)+' · '+S.n+' trade · win rate '+Math.round(S.wr)+'%'],F.pair)}

  if(T==='harian'){const dv=$('cgDate').value||dk(new Date()),rows=pick(d,SRC,{pair:F.pair,acc:F.acc,per:''}).filter(t=>dk(t.trade_date)===dv),S=sts(rows,val),has=rows.length>0;
    x.fillStyle='#0f1a16';rr(x,56,312,968,220,32);x.fill();x.fillStyle=MU;x.font='600 24px Outfit';x.fillText('HASIL · '+fdate(dv).toUpperCase()+(F.pair?' · '+F.pair:''),92,362,880);
    x.fillStyle=!has?'#fff':S.net>=0?G:NEG;x.font='800 110px Outfit';x.fillText(has?fm(S.net):'-',92,450,880);
    tiles3(560,150,[['TRADE',String(S.n)],['WIN RATE',has?Math.round(S.wr)+'%':'-'],['PROFIT FACTOR',has?fpf(S):'-']]);
    if(!has)ph('Tidak ada trade pada tanggal ini');
    else{x.fillStyle='#0f1a16';rr(x,56,740,968,590,32);x.fill();x.font='600 20px Outfit';x.fillStyle='#8fa69c';
      [['JAM',84,'l'],['PAIR',170,'l'],['STRATEGI',350,'l'],['AKUN',620,'l'],['HASIL',996,'r']].forEach(q=>{x.textAlign=q[2]==='r'?'right':'left';x.fillText(q[0],q[1],786)});
      rows.slice(0,6).forEach((t,k)=>{const y=846+k*78;
        if(k){x.strokeStyle='#18221d';x.lineWidth=2;x.beginPath();x.moveTo(84,y-39);x.lineTo(996,y-39);x.stroke()}
        const an=SRC==='R'?d.trades.filter(z=>z.idea_id===t.id).map(z=>d.accounts.find(a=>a.id===z.account_id)).filter(Boolean).map(a=>aName(d,a)):[(d.accounts.find(a=>a.id===t.account_id)?aName(d,d.accounts.find(a=>a.id===t.account_id)):'')].filter(Boolean);
        x.textAlign='left';x.fillStyle=MU;x.font='400 24px Outfit';x.fillText(jam(t),84,y,80);
        x.fillStyle='#fff';x.font='700 28px Outfit';x.fillText(pairOf(t),170,y-12,170);x.fillStyle=MU;x.font='400 20px Outfit';x.fillText((t.side||'-')+(t.session?' · '+t.session:''),170,y+18,170);
        x.fillStyle='#d5dbd8';x.font='400 24px Outfit';x.fillText(t.strategy||'-',350,y,250);
        x.fillText(an.length?an.slice(0,2).join(', ')+(an.length>2?' +'+(an.length-2):''):'-',620,y,190);
        const v=val(t);x.textAlign='right';x.fillStyle=v>=0?G:NEG;x.font='800 28px Outfit';x.fillText(fm(v),996,y)});
      x.textAlign='left';if(rows.length>6){x.fillStyle=MU;x.font='400 22px Outfit';x.fillText('+ '+(rows.length-6)+' trade lainnya',84,1302)}}
    foot();
    cap=capTxt(has?['Rekap harian '+fdate(dv)+(F.pair?' · '+F.pair:''),'Net '+fm(S.net)+' dari '+S.n+' trade, win rate '+Math.round(S.wr)+'%']:['Rekap harian '+fdate(dv)+': tidak ada trade (disiplin menunggu setup)'],F.pair)}

  if(T==='bulanan'){const mv=($('cgMonth').value||dk(new Date()).slice(0,7)).split('-'),yy=+mv[0],mm=+mv[1],key=yy+'-'+String(mm).padStart(2,'0'),rows=pick(d,SRC,{pair:F.pair,acc:F.acc,per:''}).filter(t=>dk(t.trade_date).slice(0,7)===key),S=sts(rows,val),dim=new Date(yy,mm,0).getDate(),pl={},has=rows.length>0;
    rows.forEach(t=>{const k=dk(t.trade_date);pl[k]=(pl[k]||0)+val(t)});
    const days=Object.keys(pl),up=days.filter(k=>pl[k]>0).length,best=days.length?Math.max(...days.map(k=>pl[k])):0,worst=days.length?Math.min(...days.map(k=>pl[k])):0;
    x.fillStyle='#0f1a16';rr(x,56,312,968,210,32);x.fill();x.fillStyle=MU;x.font='600 24px Outfit';x.fillText('NET · '+MON[mm-1].toUpperCase()+' '+yy+(F.pair?' · '+F.pair:''),92,360,880);
    x.fillStyle=!has?'#fff':S.net>=0?G:NEG;x.font='800 100px Outfit';x.fillText(has?fm(S.net):'-',92,442,880);
    tiles3(550,140,[['TRADE',String(S.n)],['WIN RATE',has?Math.round(S.wr)+'%':'-'],['PROFIT FACTOR',has?fpf(S):'-']]);
    tiles3(706,140,[['HARI PROFIT',up+' / '+days.length],['HARI TERBAIK',days.length?fm(best):'-',G],['HARI TERBURUK',days.length?fm(worst):'-']]);
    if(!has)ph('Tidak ada trade pada bulan ini');
    else{const mx=Math.max(.0001,...days.map(k=>Math.abs(pl[k]))),base=1085,bw=968/dim;x.fillStyle=MU;x.font='600 22px Outfit';x.fillText('HASIL HARIAN ('+(SRC==='R'?'R':'USD')+')',56,890);
      for(let dd=1;dd<=dim;dd++){const v=pl[key+'-'+String(dd).padStart(2,'0')]||0,h=Math.abs(v)/mx*150,bx=56+(dd-1)*bw;if(v>0){x.fillStyle=G;x.fillRect(bx+2,base-h-1,bw-4,Math.max(h,3))}else if(v<0){x.fillStyle='#d5dbd8';x.fillRect(bx+2,base+1,bw-4,Math.max(h,3))}
        if([1,5,10,15,20,25,dim].includes(dd)){x.fillStyle=MU;x.font='400 20px Outfit';x.textAlign='center';x.fillText(String(dd),bx+bw/2,1262);x.textAlign='left'}}
      x.strokeStyle='#202522';x.lineWidth=2;x.beginPath();x.moveTo(56,base);x.lineTo(1024,base);x.stroke();
      const gm={};rows.forEach(t=>{const k=pairOf(t);gm[k]=(gm[k]||0)+val(t)});const pt=Object.entries(gm).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])).slice(0,3).map(([k,v])=>k+' '+fm(v)).join('  ·  ');
      x.textAlign='center';x.fillStyle='#cfe8df';x.font='600 26px Outfit';x.fillText(pt,540,1320,968);x.textAlign='left'}
    foot();
    cap=capTxt(has?['Rekap '+MON[mm-1]+' '+yy+(F.pair?' · '+F.pair:''),'Net '+fm(S.net)+' · '+S.n+' trade · win rate '+Math.round(S.wr)+'% · PF '+fpf(S),'Hari profit '+up+'/'+days.length+' · terbaik '+fm(best)+' · terburuk '+fm(worst)]:['Rekap '+MON[mm-1]+' '+yy+': belum ada trade'],F.pair)}

  if(T==='propfirm'){const A=d.accounts,fees=A.reduce((a,b)=>a+(Number(b.purchase_fee)||0),0),paid=d.payouts.filter(p=>/paid/i.test(p.status)).reduce((a,p)=>a+(Number(p.amount)||0),0),fund=A.filter(a=>d.canon(a.status)==='Funded').length,fail=A.filter(a=>d.canon(a.status)==='Fail').length,roi=fees?(paid-fees)/fees*100:0;
    [['AKUN DIBELI',String(A.length)],['FUNDED',String(fund),G],['FAIL',String(fail)],['TOTAL BIAYA','$'+fees.toFixed(2)],['TOTAL PAYOUT','$'+paid.toFixed(2),G],['ROI',roi.toFixed(0)+'%',roi>=0?G:NEG]].forEach((a,k)=>tile(a[0],a[1],56+(k%2)*494,312+Math.floor(k/2)*210,474,190,a[2]));
    x.fillStyle='#0f1a16';rr(x,56,960,968,220,32);x.fill();x.fillStyle=MU;x.font='600 24px Outfit';x.fillText('NET CASH',92,1030);x.fillStyle=paid-fees>=0?G:NEG;x.font='800 84px Outfit';x.fillText(fM(paid-fees),92,1114);foot('Data dari portal. Bukan ajakan beli/jual');
    cap=capTxt(['Performa propfirm: '+A.length+' akun, '+fund+' funded, '+fail+' fail','Payout $'+paid.toFixed(2)+' · biaya $'+fees.toFixed(2)+' · net '+fM(paid-fees)+' · ROI '+roi.toFixed(0)+'%'],'')}

  if(T==='payout'){const p=d.payouts.find(z=>String(z.id)===$('cgPay').value),a=p?d.accounts.find(z=>z.id===p.account_id):null,A=d.accounts,fees=A.reduce((s,b)=>s+(Number(b.purchase_fee)||0),0),paid=d.payouts.filter(z=>/paid/i.test(z.status)).reduce((s,z)=>s+(Number(z.amount)||0),0),roi=fees?(paid-fees)/fees*100:0;
    if(!p)ph('Belum ada payout. Tambahkan di halaman Performa Propfirm');
    else{x.fillStyle='#0f1a16';rr(x,56,312,968,270,36);x.fill();x.fillStyle=MU;x.font='600 24px Outfit';x.textAlign='center';x.letterSpacing='4px';x.fillText('JUMLAH PAYOUT',540,362);x.letterSpacing='0px';
      x.fillStyle=G;x.font='800 120px Outfit';x.fillText(money(p.amount||0),540,460,900);x.fillStyle='#cfe8df';x.font='400 28px Outfit';x.fillText((a?a.firm:'Prop firm')+(a?' · '+aName(d,a):'')+' · '+fdate(p.payout_date),540,540,900);x.textAlign='left';
      if(shot){frame(610,520);cover(x,shot,56,610,968,520);edge(610,520);tiles3(1170,150,[['TOTAL PAYOUT','$'+paid.toFixed(0),G],['NET CASH',fM(paid-fees)],['ROI',roi.toFixed(0)+'%']])}
      else{tiles3(612,150,[['STATUS',String(p.status||'-').toUpperCase(),G],['FIRM',a?a.firm:'-'],['TANGGAL',sdate(p.payout_date)]]);
        x.fillStyle='#0f1a16';rr(x,56,800,968,330,32);x.fill();x.fillStyle=MU;x.font='600 22px Outfit';x.letterSpacing='4px';x.fillText('AKUMULASI',92,850);x.letterSpacing='0px';
        [['Total payout','$'+paid.toFixed(2),G],['Total biaya akun','$'+fees.toFixed(2),'#fff'],['Net cash',fM(paid-fees),paid-fees>=0?G:NEG],['ROI',roi.toFixed(0)+'%',roi>=0?G:NEG]].forEach((r,k)=>{const y=920+k*60;x.fillStyle=MU;x.font='400 28px Outfit';x.textAlign='left';x.fillText(r[0],92,y);x.fillStyle=r[2];x.font='800 34px Outfit';x.textAlign='right';x.fillText(r[1],988,y);x.textAlign='left'})}}
    foot('Hasil masa lalu tidak menjamin masa depan');
    cap=capTxt(p?['Payout '+money(p.amount||0)+(a?' dari '+a.firm:'')+' ('+fdate(p.payout_date)+')','Total payout $'+paid.toFixed(2)+' · ROI '+roi.toFixed(0)+'%','Konsisten, disiplin, dan jaga risiko.']:['Payout'],'')}

  if(T==='kutipan'){x.fillStyle=G;x.fillRect(56,400,96,5);const ws=title.split(/\s+/),lines=[];let cur=[];x.font='800 92px Outfit';ws.forEach((w,i)=>{const tt=cur.concat([[w,i]]).map(a=>a[0]).join(' ');if(x.measureText(tt).width>968&&cur.length){lines.push(cur);cur=[[w,i]]}else cur.push([w,i])});if(cur.length)lines.push(cur);
    lines.forEach((ln,k)=>{let px=56;ln.forEach(a=>{x.fillStyle=a[1]>=ws.length-2?G:'#fff';x.font='800 92px Outfit';x.fillText(a[0]+' ',px,500+k*100);px+=x.measureText(a[0]+' ').width})});
    if(sub){x.fillStyle='#cfe8df';x.font='200 38px Outfit';x.fillText(sub,56,500+lines.length*100+40)}mark(560,860,480,580,.08);
    x.fillStyle=MU;x.font='600 24px Outfit';x.letterSpacing='6px';x.fillText('INZAKI TRADE · MINDSET',56,1378);x.letterSpacing='0px';
    cap=capTxt([title,sub],'')}

  if(T==='edukasi'){const st=sub.split('|').map(s=>s.trim()).filter(Boolean);st.slice(0,5).forEach((s,k)=>{const y=340+k*180;x.strokeStyle='#202522';x.lineWidth=2;x.beginPath();x.moveTo(56,y-40);x.lineTo(1024,y-40);x.stroke();x.fillStyle=G;x.font='200 84px Outfit';x.fillText(String(k+1).padStart(2,'0'),56,y+40);x.fillStyle='#fff';x.font='600 40px Outfit';let l='',o=[];s.split(' ').forEach(w=>{const n=l?l+' '+w:w;if(x.measureText(n).width>780&&l){o.push(l);l=w}else l=n});if(l)o.push(l);o.slice(0,3).forEach((q,j)=>x.fillText(q,220,y+10+j*52))});foot('Edukasi saja, bukan ajakan beli/jual');
    cap=capTxt([title].concat(st.map((s,k)=>(k+1)+'. '+s)),'')}

  if(T==='statistik'){const Qn=window.INZAKI_QUANT,rs=Qn?Qn.rows(e?e.strategy:'').map(t=>Number(t.r_result)||0):[],S=Qn?Qn.stats(rs):null;
    if(!S||!S.n)ph('Belum ada data trade strategi');else{
    [['EXPECTANCY',fR(S.exp),S.exp>0?G:'#fff'],['WIN RATE',(S.wr*100).toFixed(1)+'%'],['PROFIT FACTOR',Number.isFinite(S.pf)?S.pf.toFixed(2):'∞'],['SQN',S.sqn.toFixed(2)],['MAX DRAWDOWN',fR(-S.dd)],['SAMPEL',S.n+' trade']].forEach((a,k)=>tile(a[0],a[1],56+(k%2)*494,312+Math.floor(k/2)*210,474,190,a[2]));
    x.fillStyle='#0f1a16';rr(x,56,960,968,250,32);x.fill();x.fillStyle=MU;x.font='600 22px Outfit';x.fillText('INTERVAL KEPERCAYAAN 95%',92,1010);x.fillStyle='#fff';x.font='400 30px Outfit';
    x.fillText('Win rate: '+(S.ci[0]*100).toFixed(1)+'% – '+(S.ci[1]*100).toFixed(1)+'%',92,1066);x.fillText('Expectancy: '+fR(S.expCI[0])+' – '+fR(S.expCI[1]),92,1116);x.fillText('½ Kelly: '+(Math.max(0,S.kelly)*50).toFixed(1)+'% · Payoff '+S.b.toFixed(2),92,1166)}
    foot(S&&S.n&&S.n<30?'Sampel kecil, hasil belum signifikan. Bukan ajakan beli/jual':'Hasil masa lalu tidak menjamin masa depan');
    cap=capTxt(S&&S.n?['Statistik '+(e?e.strategy:'semua strategi'),'Expectancy '+fR(S.exp)+' · WR '+(S.wr*100).toFixed(1)+'% · PF '+(Number.isFinite(S.pf)?S.pf.toFixed(2):'∞')+' · '+S.n+' trade']:['Statistik strategi'],e?pairOf(e):'')}

  if(T==='probabilitas'){const Qn=window.INZAKI_QUANT,r=Qn?Qn.run(e?e.strategy:'',{},3000):null;
    if(!r||!r.n)ph('Belum ada data trade strategi');else{const m=r.sim,P=r.P;x.textAlign='center';x.fillStyle=MU;x.font='600 26px Outfit';x.letterSpacing='4px';x.fillText('PELUANG LULUS CHALLENGE',540,380);x.letterSpacing='0px';x.fillStyle=G;x.font='800 230px Outfit';x.fillText((m.total*100).toFixed(0)+'%',540,560);x.fillStyle='#cfe8df';x.font='400 28px Outfit';x.fillText(r.band?'Interval 90%: '+(r.band.lo*100).toFixed(0)+'% – '+(r.band.hi*100).toFixed(0)+'%':'',540,650);x.textAlign='left';
    tiles3(760,160,[['GAGAL · MAX DD',(m.ddFail*100).toFixed(0)+'%'],['GAGAL · HARIAN',(m.dayFail*100).toFixed(0)+'%'],['TIMEOUT',(m.timeout*100).toFixed(0)+'%']]);
    x.fillStyle='#0f1a16';rr(x,56,960,968,250,32);x.fill();x.fillStyle=MU;x.font='600 22px Outfit';x.fillText('PARAMETER SIMULASI',92,1010);x.fillStyle='#fff';x.font='400 30px Outfit';
    x.fillText('Risiko '+P.risk+'% per trade · Target '+P.target+'%',92,1066);x.fillText('Max DD '+P.dd+'% · Loss harian '+P.daily+'%',92,1116);x.fillText('Median lulus '+(m.med?m.med+' hari':'-')+' · '+P.days+' hari maks',92,1166)}
    foot('Resample per hari dari '+(r?r.n:0)+' trade. Estimasi, bukan jaminan');
    cap=capTxt(r&&r.n?['Peluang lulus challenge '+(r.sim.pass*100).toFixed(0)+'% (simulasi Monte Carlo dari '+r.n+' trade)']:['Probabilitas lulus'],e?pairOf(e):'')}

  const payInfo=()=>{const paid=d.payouts.filter(p=>String(p.status).toLowerCase()==='paid'),wp=new Set(paid.map(p=>p.account_id)).size,sum=paid.reduce((s,p)=>s+(Number(p.amount)||0),0);return{paid,wp,sum,avgPay:wp?sum/wp:0,fees:d.accounts.reduce((s,a)=>s+(Number(a.purchase_fee)||0),0),avgFee:d.accounts.length?d.accounts.reduce((s,a)=>s+(Number(a.purchase_fee)||0),0)/d.accounts.length:0}};
  const pc1=v=>(v*100).toFixed(1)+'%';
  if(T==='kunci'){const Qn=window.INZAKI_QUANT,rows=pick(d,'R',{pair:F.pair,per:F.per}),rs=rows.map(rOf);
    if(!Qn||!rs.length)ph('Belum ada data trade strategi');else{const S=Qn.stats(rs),dsh=Qn.dash(),roll=Qn.roll(rs,20),pf=isFinite(S.pf)?S.pf.toFixed(2):'∞',I=payInfo(),ev=I.avgPay>0?dsh.sim.total*I.avgPay-I.avgFee:null;let eq=0,pk=0;rs.forEach(v=>{eq+=v;pk=Math.max(pk,eq)});
      x.fillStyle='#0f1a16';rr(x,56,312,968,230,32);x.fill();x.fillStyle=MU;x.font='600 24px Outfit';x.fillText('EXPECTANCY / TRADE',92,362);x.fillStyle=S.exp>=0?G:RED;x.font='800 100px Outfit';x.fillText(fR(S.exp),92,455,560);
      x.textAlign='right';x.fillStyle='#cfe8df';x.font='400 26px Outfit';x.fillText('CI 95%',988,386);x.fillText(fR(S.expCI[0])+' … '+fR(S.expCI[1]),988,430);x.fillStyle=MU;x.fillText(S.n+' trade',988,474);x.textAlign='left';
      tiles3(566,150,[['WIN RATE',pc1(S.wr)],['PROFIT FACTOR',pf],['SQN',S.sqn.toFixed(2)]]);
      tiles3(736,150,[['MAX DD',fR(-S.dd),RED],['DD SEKARANG',fR(-(pk-eq)),pk-eq>0?RED:'#fff'],['20 TRADE',roll==null?'-':fR(roll),roll!=null&&roll<S.expCI[0]?RED:G]]);
      x.fillStyle='#0f1a16';rr(x,56,910,968,300,32);x.fill();x.fillStyle=MU;x.font='600 24px Outfit';x.fillText('PELUANG LULUS (MODEL)',92,960);x.fillStyle=G;x.font='800 130px Outfit';x.fillText((dsh.sim.total*100).toFixed(0)+'%',92,1090,420);
      x.textAlign='right';x.fillStyle='#cfe8df';x.font='400 28px Outfit';x.fillText(dsh.band?'Interval 90%: '+(dsh.band.lo*100).toFixed(0)+'–'+(dsh.band.hi*100).toFixed(0)+'%':'Sampel kecil',988,1010);x.fillText(ev==null?'EV: belum ada payout':'EV per akun '+fM(ev),988,1066);x.fillStyle=MU;x.font='400 24px Outfit';x.fillText(I.avgPay>0?'Lulus impas '+pc1(I.avgFee/I.avgPay):'',988,1116);x.fillText(dsh.days+' hari · risiko '+dsh.P.risk+'%',988,1166);x.textAlign='left'}
    foot('Estimasi dari riwayat R. Bukan jaminan');
    cap=capTxt(rs.length?['Ringkasan statistik '+pairLabel()+' ('+perLabel()+')','Expectancy '+fR(Qn.stats(rs).exp)+' · win rate '+pc1(Qn.stats(rs).wr)+' · '+rs.length+' trade','Peluang lulus model '+pc1(Qn.dash().sim.total)]:['Ringkasan statistik'],F.pair)}

  if(T==='funnel'){const A=d.accounts,I=payInfo(),cn=a=>d.canon(a.status),nf=A.filter(a=>cn(a)==='Funded').length,nx=A.filter(a=>cn(a)==='Fail').length,n2=A.filter(a=>cn(a)==='Fase 2'||cn(a)==='Funded'||I.paid.some(p=>p.account_id===a.id)).length,net=I.sum-I.fees,dn=nf+nx;
    const fun=[['Akun dibeli',A.length],['Fase 2+',n2],['Funded',nf],['Dapat payout',I.wp]];
    if(!A.length)ph('Belum ada akun');
    fun.forEach((f,k)=>{const y=312+k*130;x.fillStyle='#0f1a16';rr(x,56,y,968,114,28);x.fill();x.fillStyle='#fff';x.font='600 28px Outfit';x.fillText(f[0],92,y+38);x.textAlign='right';x.fillStyle=G;x.font='800 40px Outfit';x.fillText(String(f[1]),988,y+40);x.fillStyle=MU;x.font='400 22px Outfit';x.fillText(k?(fun[k-1][1]?(f[1]/fun[k-1][1]*100).toFixed(0)+'% dari tahap sebelumnya':'-'):'100%',988,y+80);x.textAlign='left';bar(92,y+80,560,A.length?f[1]/A.length*100:0,G)});
    tiles3(860,150,[['PASS RATE',dn?pc1(nf/dn):'-',G],['LULUS IMPAS',I.avgPay>0?pc1(I.avgFee/I.avgPay):'-'],['PAYOUT/AKUN',I.wp?money(I.avgPay):'-']]);
    tiles3(1030,150,[['TOTAL BIAYA',money(I.fees)],['TOTAL PAYOUT',money(I.sum),G],['NET CASH',fM(net),net>=0?G:RED]]);
    foot('Pass rate = Funded ÷ (Funded + Fail). Bukan ajakan beli/jual');
    cap=capTxt(['Funnel akun propfirm: '+A.length+' dibeli → '+n2+' Fase 2+ → '+nf+' funded → '+I.wp+' dapat payout','Pass rate '+(dn?pc1(nf/dn):'-')+' · net cash '+fM(net)],'')}

  if(T==='strategi'){const rows=pick(d,'R',{pair:F.pair,per:F.per}),S=sts(rows,rOf),has=rows.length>0,m={};
    rows.forEach(t=>{const k=String(t.strategy||'-').trim()||'-';(m[k]=m[k]||[]).push(t)});
    const all=Object.entries(m).sort((a,b)=>b[1].length-a[1].length),list=all.slice(0,4),tp=rows.filter(t=>rOf(t)>0).length,sl=rows.filter(t=>rOf(t)<0).length,be=rows.length-tp-sl,ex=has?S.net/S.n:0;
    x.fillStyle='#0f1a16';rr(x,56,312,968,210,32);x.fill();x.fillStyle=MU;x.font='600 24px Outfit';x.fillText('WIN RATE'+(F.pair?' · '+F.pair:''),92,362,560);
    x.fillStyle=has?G:'#fff';x.font='800 100px Outfit';x.fillText(has?S.wr.toFixed(1)+'%':'-',92,445,520);
    x.textAlign='right';x.fillStyle=MU;x.font='600 24px Outfit';x.fillText(S.n+' TRADE',988,362);x.fillStyle='#cfe8df';x.font='400 28px Outfit';x.fillText(has?tp+' TP · '+sl+' SL · '+be+' BE':'',988,445);x.textAlign='left';
    tiles3(550,140,[['EXPECTANCY',has?fR(ex):'-',has&&ex>0?G:'#fff'],['PROFIT FACTOR',has?fpf(S):'-'],['NET',has?fR(S.net):'-',has&&S.net>0?G:'#fff']]);
    if(!list.length)ph('Belum ada data strategi pada filter ini');
    list.forEach(([k,r],i)=>{const q=sts(r,rOf),y=716+i*152;x.fillStyle='#0f1a16';rr(x,56,y,968,140,28);x.fill();
      x.fillStyle='#fff';x.font='800 34px Outfit';x.fillText(k,92,y+36,520);x.fillStyle=MU;x.font='400 22px Outfit';x.fillText(q.n+' trade · PF '+fpf(q)+' · Exp '+fR(q.net/q.n),92,y+76,560);
      x.textAlign='right';x.fillStyle=q.wr>=50?G:NEG;x.font='800 44px Outfit';x.fillText(q.wr.toFixed(0)+'%',988,y+38);x.fillStyle=q.net>=0?G:NEG;x.font='600 24px Outfit';x.fillText('Net '+fR(q.net),988,y+76);x.textAlign='left';bar(92,y+106,896,q.wr,G)});
    foot(has&&S.n<30?'Sampel kecil ('+S.n+' trade), hasil belum signifikan. Bukan ajakan beli/jual':all.length>4?'4 strategi teratas dari '+all.length+'. Bukan ajakan beli/jual':'Hasil masa lalu tidak menjamin masa depan');
    cap=capTxt(has?['Winrate strategi ('+perLabel()+(F.pair?' · '+F.pair:'')+')','Gabungan: WR '+S.wr.toFixed(1)+'% · Expectancy '+fR(ex)+' · PF '+fpf(S)+' · '+S.n+' trade'].concat(list.map(([k,r])=>{const q=sts(r,rOf);return k+': WR '+Math.round(q.wr)+'% · '+fR(q.net)+' · '+q.n+' trade'})):['Winrate strategi: belum ada data'],F.pair)}

  const out=compose(c,$('cgSize').value);
  return{blob:await toBlob(out),cap,size:$('cgSize').value};
}

async function draw(){
  const my=++tok,T=$('cgT').value;
  const r=await build(T,true);
  if(my!==tok||!r.blob)return;
  blob=r.blob;if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(blob);
  const o=$('cgOut'),p=r.size.split('x');o.style.aspectRatio=p[0]+'/'+p[1];o.src=url;o.dataset.n='inzaki-'+T+'-'+dk(new Date());
  $('cgCap').value=r.cap||'';
}
const fileOf=(b,n)=>new File([b],n+'.png',{type:'image/png'});
function saveFile(f){const a=document.createElement('a'),u=URL.createObjectURL(f);a.href=u;a.download=f.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1500)}
async function carousel(){
  const T=[...document.querySelectorAll('.cgCk:checked')].map(i=>i.value);if(!T.length)return;
  const btn=$('cgCar'),old=btn.innerHTML;btn.disabled=true;const files=[];
  try{for(let i=0;i<T.length;i++){btn.textContent='Membuat '+(i+1)+'/'+T.length+'…';const r=await build(T[i],false);files.push(fileOf(r.blob,'inzaki-carousel-'+String(i+1).padStart(2,'0')+'-'+T[i]+'-'+dk(new Date())))}
    if(navigator.canShare&&navigator.canShare({files})){try{await navigator.share({files})}catch(e){}}
    else for(const f of files){saveFile(f);await new Promise(r=>setTimeout(r,450))}
  }finally{btn.disabled=false;btn.innerHTML=old;queue()}
}
function bind(){
  try{const sl=$('cgT');if(sl&&![...sl.options].some(o=>o.value==='strategi')){const o=document.createElement('option');o.value='strategi';o.textContent='Winrate Strategi';const ref=[...sl.options].find(z=>z.value==='statistik');if(ref&&ref.parentNode)ref.parentNode.insertBefore(o,ref);else sl.appendChild(o)}
    const cks=document.querySelectorAll('.cgCk');if(cks.length&&!document.querySelector('.cgCk[value="strategi"]')){const first=cks[0],last=cks[cks.length-1],lf=first.closest('label')||first.parentElement,ll=last.closest('label')||last.parentElement,nn=lf.cloneNode(true),ni=nn.querySelector('.cgCk');ni.value='strategi';ni.checked=false;
      const tx=[...nn.childNodes].filter(z=>z.nodeType===3&&z.textContent.trim());if(tx.length)tx[tx.length-1].textContent=' Winrate Strategi';else{const sp=nn.querySelector('span');if(sp)sp.textContent='Winrate Strategi'}ll.parentNode.insertBefore(nn,ll.nextSibling)}}catch(e){}
  ideaSel();pairSel();accSel();paySel();$('cgMonth').value=dk(new Date()).slice(0,7);$('cgDate').value=dk(new Date());sync();defaults();
  $('cgT').addEventListener('change',()=>{sync();defaults();queue()});$('cgE').addEventListener('change',()=>{defaults();queue()});
  ['cgSrc','cgPair','cgAcc','cgPer','cgRows','cgPhase','cgMonth','cgDate','cgPay','cgSize','cgCens'].forEach(i=>$(i).addEventListener('change',()=>{subOnly();queue()}));
  $('cgRows').addEventListener('input',queue);
  ['cgTitle','cgSub'].forEach(i=>$(i).addEventListener('input',queue));
  $('cgFile').addEventListener('change',ev=>{const f=ev.target.files[0];if(!f){shot=null;return queue()}const i=new Image();i.onload=()=>{shot=i;queue()};i.src=URL.createObjectURL(f)});
  $('cgDl').addEventListener('click',()=>{if(!url)return;const a=document.createElement('a');a.href=url;a.download=$('cgOut').dataset.n+'.png';document.body.appendChild(a);a.click();a.remove()});
  $('cgShare').addEventListener('click',async()=>{if(!blob)return;const f=fileOf(blob,$('cgOut').dataset.n);if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f]})}catch(e){}}else $('cgDl').click()});
  $('cgCar').addEventListener('click',carousel);
  $('cgCopy').addEventListener('click',async()=>{const t=$('cgCap').value,b=$('cgCopy'),o=b.textContent;try{await navigator.clipboard.writeText(t)}catch(e){$('cgCap').select();document.execCommand('copy')}b.textContent='Tersalin';setTimeout(()=>b.textContent=o,1200)});
}
window.INZAKI_CONTENT={render(){ideaSel();pairSel();accSel();paySel();sync();if(!$('cgSub').value)defaults();queue()}};
document.addEventListener('DOMContentLoaded',bind);
})();
