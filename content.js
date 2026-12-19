/* INZAKI TRADE - Generator Konten (V20). Membaca data portal lewat window.INZAKI_DATA() dan menggambar PNG 1080x1440. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const MON=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const G='#16D99A',MU='#9fb5ac';
const logoP=new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src='logo.png'});
const D=()=>window.INZAKI_DATA?window.INZAKI_DATA():{ideas:[],trades:[],accounts:[],payouts:[],canon:s=>s};
const dk=t=>{const d=new Date(t);return isNaN(d)?'':d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const fdate=t=>{const d=new Date(t);return isNaN(d)?'-':String(d.getDate()).padStart(2,'0')+' '+MON[d.getMonth()]+' '+d.getFullYear()};
const sdate=t=>{const d=new Date(t);return isNaN(d)?'-':d.getDate()+' '+MON[d.getMonth()].slice(0,3)};
const fR=v=>(v>0?'+':'')+v.toFixed(2)+'R',fM=v=>(v<0?'-':v>0?'+':'')+'$'+Math.abs(v).toFixed(2);
const stat=r=>r>0?'TP':r<0?'SL':'BE';
const sym=s=>/XAU/i.test(s||'')?'XAUUSD':/NAS/i.test(s||'')?'NASDAQ':/EURUSD/i.test(s||'')?'EURUSD':(s||'-');
const rOf=t=>Number(t.r_result)||0,plOf=t=>Number(t.pl)||0;
const BASEPAIRS=['XAUUSD','NASDAQ','EURUSD'];
const pairOf=t=>sym((t.symbol&&String(t.symbol).trim())?String(t.symbol).trim().toUpperCase():(t.strategy||'')).toUpperCase();
const sumPl=(d,id)=>d.trades.filter(t=>t.account_id===id).reduce((a,t)=>a+plOf(t),0);
const balOf=(d,a)=>(a.current_balance!=null&&a.current_balance!=='')?Number(a.current_balance):Number(a.account_size||0)+sumPl(d,a.id);
const paidOf=(d,id)=>d.payouts.filter(p=>p.account_id===id&&/paid/i.test(p.status)).reduce((a,p)=>a+(Number(p.amount)||0),0);
const accLbl=a=>(a.firm||'')+' · '+(a.account_name||'');
const byDate=(a,b)=>String(b.trade_date).localeCompare(String(a.trade_date));
let shot=null,blob=null,url=null,tok=0,tm;
const pairLabel=()=>{const v=$('cgPair')?$('cgPair').value:'';return v||'semua pair'};
function accSub(){const d=D(),a=d.accounts.find(x=>String(x.id)===($('cgAcc')?$('cgAcc').value:''));return a?accLbl(a)+' · $'+Number(a.account_size||0).toLocaleString('en-US')+' · '+d.canon(a.status):'Semua akun berjalan'}
function pairSel(){const s=$('cgPair'),old=s.value,d=D(),set=new Set(BASEPAIRS);d.ideas.forEach(t=>set.add(pairOf(t)));d.trades.forEach(t=>set.add(pairOf(t)));set.delete('-');set.delete('');
  s.innerHTML='<option value="">Semua pair</option>'+[...set].map(p=>'<option value="'+p+'">'+p+'</option>').join('');if(old&&set.has(old))s.value=old}
function accSel(){const s=$('cgAcc'),old=s.value,d=D();
  s.innerHTML='<option value="">Semua akun</option>'+d.accounts.map(a=>'<option value="'+String(a.id).replace(/"/g,'&quot;')+'">'+accLbl(a).replace(/[<>&]/g,'')+'</option>').join('');if(old&&[...s.options].some(o=>o.value===old))s.value=old}
const DEF={entry:['INZAKI ENTRY MODEL',e=>e?sym(e.strategy)+' · '+(e.session||'-')+' Session':'XAUUSD · London Session'],hasil:['HASIL TRADE',()=>''],hist:['HISTORY TRADE',()=>'Riwayat '+pairLabel()+' terakhir'],progres:['PROGRES AKUN',()=>accSub()],mingguan:['REKAP MINGGUAN',()=>'Performa 7 hari terakhir'],propfirm:['PERFORMA PROPFIRM',()=>'Ringkasan akun dan payout'],statistik:['STATISTIK STRATEGI',e=>e?e.strategy:'Semua strategi'],probabilitas:['PROBABILITAS LULUS',()=>'Simulasi Monte Carlo dari riwayat R'],kutipan:['DISIPLIN ADALAH EDGE YANG BERTUMBUH',()=>'Konsisten setiap sesi.'],edukasi:['TIPS RISK MANAGEMENT',()=>'Tetapkan risiko tetap per trade | Letakkan stop di titik invalidasi | Hitung ukuran lot dari jarak stop']};
function ideaSel(){const s=$('cgE'),old=s.value;s.innerHTML='';D().ideas.slice().sort(byDate).slice(0,60).forEach(e=>{const o=document.createElement('option');o.value=e.id;o.textContent=sdate(e.trade_date)+' · '+e.strategy+' · '+fR(rOf(e));s.appendChild(o)});if(!s.options.length)s.innerHTML='<option value="">(belum ada trade)</option>';if(old&&[...s.options].some(o=>o.value===old))s.value=old}
function defaults(){const e=D().ideas.find(x=>String(x.id)===$('cgE').value),d=DEF[$('cgT').value];$('cgTitle').value=d[0];$('cgSub').value=d[1](e)}
function queue(){clearTimeout(tm);tm=setTimeout(draw,150)}
const rr=(x,a,b,w,h,r)=>{x.beginPath();x.roundRect(a,b,w,h,r)};
function cover(x,i,a,b,w,h){const k=Math.max(w/i.width,h/i.height),dw=i.width*k,dh=i.height*k;x.drawImage(i,a+(w-dw)/2,b+(h-dh)/2,dw,dh)}
async function draw(){
  const my=++tok;if(!$('cgTitle').value)defaults();
  await Promise.all(['800 70px','600 26px','400 26px','200 40px'].map(f=>document.fonts.load(f+' Outfit').catch(()=>0)));
  const lg=await logoP,T=$('cgT').value,SRC=$('cgSrc').value,d=D(),e=d.ideas.find(v=>String(v.id)===$('cgE').value);
  const c=document.createElement('canvas');c.width=1080;c.height=1440;const x=c.getContext('2d');
  let g=x.createLinearGradient(0,0,1080,1440);g.addColorStop(0,'#0b1a15');g.addColorStop(.5,'#070c0a');g.addColorStop(1,'#050807');x.fillStyle=g;x.fillRect(0,0,1080,1440);
  g=x.createRadialGradient(1080,0,0,1080,0,700);g.addColorStop(0,'rgba(22,217,154,.18)');g.addColorStop(1,'rgba(22,217,154,0)');x.fillStyle=g;x.fillRect(0,0,1080,1440);
  const mark=(a,b,w,h,al)=>{if(!lg)return;x.save();x.globalAlpha=al||1;x.globalCompositeOperation='lighten';x.drawImage(lg,a,b,w,h);x.restore()};
  mark(56,56,46,56);x.textBaseline='middle';x.fillStyle='#fff';x.font='800 26px Outfit';x.letterSpacing='6px';x.fillText('INZAKI',122,84);const iw=x.measureText('INZAKI').width+14;x.font='200 26px Outfit';x.fillText('TRADE',122+iw,84);x.letterSpacing='0px';
  x.textAlign='right';x.fillStyle=MU;x.font='400 26px Outfit';x.fillText('@inzaki.trade',1024,84);x.textAlign='left';
  const title=$('cgTitle').value.trim(),sub=$('cgSub').value;
  if(T!=='kutipan'){const w=title.split(/\s+/),f=w.shift()||'',rest=w.join(' ');let sz=76;const mw=()=>{x.font='800 '+sz+'px Outfit';return x.measureText(f+' '+rest).width};while(mw()>968&&sz>36)sz-=2;x.fillStyle='#fff';x.fillText(f+(rest?' ':''),56,182);const fw=x.measureText(f+(rest?' ':'')).width;x.fillStyle=G;x.fillText(rest,56+fw,182);if(sub&&T!=='edukasi'){x.fillStyle='#cfe8df';x.font='400 34px Outfit';x.fillText(sub,56,254)}}
  const frame=(y,h)=>{rr(x,56,y,968,h,40);x.save();x.clip();x.fillStyle='#000';x.fillRect(56,y,968,h)};
  const edge=(y,h)=>{x.restore();x.strokeStyle='#1c6b52';x.lineWidth=3;rr(x,56,y,968,h,40);x.stroke()};
  const foot=t=>{x.textAlign='center';x.fillStyle=MU;x.font='400 26px Outfit';x.fillText(t||'Jurnal pribadi, bukan ajakan beli/jual',540,1378);x.textAlign='left'};
  const tile=(a,b,px,py,w,h,col)=>{x.fillStyle='#0f1a16';rr(x,px,py,w,h,32);x.fill();x.fillStyle=MU;x.font='600 24px Outfit';x.textAlign='center';x.fillText(a,px+w/2,py+h*.3);x.fillStyle=col||'#fff';x.font='800 48px Outfit';x.fillText(b,px+w/2,py+h*.68);x.textAlign='left'};
  const tiles3=(y,h,arr)=>arr.forEach((a,k)=>tile(a[0],a[1],56+k*330,y,308,h,a[2]));
  const ph=t=>{x.fillStyle='#5f776d';x.font='400 28px Outfit';x.textAlign='center';x.fillText(t,540,800);x.textAlign='left'};
  if(T==='entry'||T==='hasil'){const fy=T==='entry'?312:262,fh=T==='entry'?976:918;frame(fy,fh);
    if(shot)cover(x,shot,56,fy,968,fh);
    else if(T==='entry')ph('Unggah screenshot chart di atas');
    else if(e){x.fillStyle='#070b0a';x.fillRect(56,fy,968,fh);x.fillStyle=MU;x.font='400 30px Outfit';x.fillText('Hasil',100,400);const r=rOf(e);x.fillStyle=r>=0?G:'#e8eeea';x.font='800 96px Outfit';x.fillText(fR(r),100,490);
      [['Strategi',e.strategy||'-'],['Arah',e.side||'-'],['Sesi',e.session||'-'],['Timeframe',e.timeframe||'-'],['Tanggal',fdate(e.trade_date)]].forEach((a,k)=>{const cx=100+(k%2)*450,cy=640+Math.floor(k/2)*150;x.fillStyle=MU;x.font='400 26px Outfit';x.fillText(a[0],cx,cy);x.fillStyle='#fff';x.font='600 36px Outfit';x.fillText(String(a[1]),cx,cy+54,400)})}
    edge(fy,fh);
    if(T==='entry'){x.fillStyle='#fff';x.font='600 32px Outfit';x.fillText(e?fdate(e.trade_date):'',56,1352);x.strokeStyle='#1e8a68';x.lineWidth=2;rr(x,850,1320,174,64,32);x.stroke();x.fillStyle=G;x.font='600 28px Outfit';x.textAlign='center';x.fillText('Geser →',937,1353);x.textAlign='left'}
    else{const r=e?rOf(e):0;tiles3(1212,140,[['STATUS',e?stat(r):'-',G],['HASIL',e?fR(r):'-'],['SESI',e?(e.session||'-'):'-']]);foot()}}
  if(T==='hist'){frame(312,976);x.fillStyle='#0a0f0d';x.fillRect(56,312,968,976);
    const PR=$('cgPair').value,AC=$('cgAcc').value,pf=t=>!PR||pairOf(t)===PR,af=t=>!AC||String(t.account_id)===AC,rows=SRC==='R'?d.ideas.filter(pf).sort(byDate).slice(0,9):d.trades.filter(t=>pf(t)&&af(t)).sort(byDate).slice(0,9),val=SRC==='R'?rOf:plOf,fm=SRC==='R'?fR:fM;
    const cols=[['TANGGAL',84,'l'],[SRC==='R'?'STRATEGI':'SIMBOL',270,'l'],['ARAH',620,'l'],[SRC==='R'?'SESI':'AKUN',730,'l'],['HASIL',996,'r']];
    x.font='600 20px Outfit';x.fillStyle='#8fa69c';cols.forEach(q=>{x.textAlign=q[2]==='r'?'right':'left';x.fillText(q[0],q[1],360)});
    rows.forEach((t,k)=>{const y=440+k*84;if(k%2===0){x.fillStyle='rgba(255,255,255,.03)';x.fillRect(70,y-40,940,80)}x.font='400 25px Outfit';x.fillStyle='#d5dbd8';x.textAlign='left';
      const acc=d.accounts.find(a=>a.id===t.account_id);
      [[sdate(t.trade_date),84,160],[SRC==='R'?t.strategy:(t.symbol||t.strategy),270,330],[t.side||'-',620,100],[SRC==='R'?(t.session||'-'):(acc?acc.account_name:'-'),730,150]].forEach(q=>x.fillText(String(q[0]||'-'),q[1],y,q[2]));
      const v=val(t);x.textAlign='right';x.font='700 26px Outfit';x.fillStyle=v>=0?G:'#e8eeea';x.fillText(fm(v),996,y)});
    if(!rows.length)ph('Belum ada data'+(PR?' '+PR:'')+' di jurnal');
    const tot=rows.reduce((a,t)=>a+val(t),0),wr=rows.length?Math.round(rows.filter(t=>val(t)>0).length/rows.length*100):0;
    x.fillStyle='#0f1a16';rr(x,76,1190,928,80,24);x.fill();x.textAlign='left';x.fillStyle=MU;x.font='600 22px Outfit';x.fillText('TOTAL '+rows.length+' TRADE · WIN RATE '+wr+'%',104,1230);x.textAlign='right';x.fillStyle=tot>=0?G:'#e8eeea';x.font='800 32px Outfit';x.fillText(fm(tot),980,1230);x.textAlign='left';edge(312,976);foot()}
  if(T==='mingguan'){const ref=e?dk(e.trade_date):dk(new Date()),days=[],val=SRC==='R'?rOf:plOf,fm=SRC==='R'?fR:fM,PR=$('cgPair').value,AC=$('cgAcc').value,src=(SRC==='R'?d.ideas:d.trades).filter(t=>(!PR||pairOf(t)===PR)&&(SRC==='R'||!AC||String(t.account_id)===AC));
    for(let k=6;k>=0;k--){const q=new Date(ref+'T12:00:00');q.setDate(q.getDate()-k);const iso=dk(q);days.push({iso,l:['Min','Sen','Sel','Rab','Kam','Jum','Sab'][q.getDay()],p:src.filter(t=>dk(t.trade_date)===iso).reduce((a,t)=>a+val(t),0)})}
    const L=src.filter(t=>{const k=dk(t.trade_date);return k>=days[0].iso&&k<=ref}),vs=L.map(val),net=vs.reduce((a,b)=>a+b,0),gp=vs.filter(v=>v>0).reduce((a,b)=>a+b,0),gl=Math.abs(vs.filter(v=>v<0).reduce((a,b)=>a+b,0)),wr=L.length?Math.round(vs.filter(v=>v>0).length/L.length*100):0;
    [['NET',fm(net)],['WIN RATE',wr+'%'],['TRADE',String(L.length)],['PROFIT FACTOR',gl?(gp/gl).toFixed(2):(gp>0?'∞':'-')]].forEach((a,k)=>tile(a[0],a[1],56+(k%2)*494,312+Math.floor(k/2)*210,474,190,k===0&&net>0?G:'#fff'));
    const mx=Math.max(.0001,...days.map(q=>Math.abs(q.p))),base=1030;x.fillStyle=MU;x.font='600 22px Outfit';x.fillText('HASIL HARIAN ('+(SRC==='R'?'R':'USD')+')',56,770);x.strokeStyle='#202522';x.lineWidth=2;x.beginPath();x.moveTo(56,base);x.lineTo(1024,base);x.stroke();
    days.forEach((q,k)=>{const bx=70+k*138,h=Math.abs(q.p)/mx*190;if(q.p>=0){x.fillStyle=G;x.fillRect(bx,base-h-1,70,Math.max(h,3))}else{x.fillStyle='#d5dbd8';x.fillRect(bx,base+1,70,Math.max(h,3))}x.fillStyle=MU;x.font='400 22px Outfit';x.textAlign='center';x.fillText(q.l,bx+35,1265);x.textAlign='left'});foot()}
  if(T==='propfirm'){const A=d.accounts,fees=A.reduce((a,b)=>a+(Number(b.purchase_fee)||0),0),paid=d.payouts.filter(p=>/paid/i.test(p.status)).reduce((a,p)=>a+(Number(p.amount)||0),0),fund=A.filter(a=>d.canon(a.status)==='Funded').length,fail=A.filter(a=>d.canon(a.status)==='Fail').length,roi=fees?(paid-fees)/fees*100:0;
    [['AKUN DIBELI',String(A.length)],['FUNDED',String(fund),G],['FAIL',String(fail)],['TOTAL BIAYA','$'+fees.toFixed(2)],['TOTAL PAYOUT','$'+paid.toFixed(2),G],['ROI',roi.toFixed(0)+'%',roi>=0?G:'#e8eeea']].forEach((a,k)=>tile(a[0],a[1],56+(k%2)*494,312+Math.floor(k/2)*210,474,190,a[2]));
    x.fillStyle='#0f1a16';rr(x,56,960,968,220,32);x.fill();x.fillStyle=MU;x.font='600 24px Outfit';x.fillText('NET CASH',92,1030);x.fillStyle=paid-fees>=0?G:'#e8eeea';x.font='800 84px Outfit';x.fillText(fM(paid-fees),92,1114);foot('Data dari portal. Bukan ajakan beli/jual')}
  if(T==='progres'){const AC=$('cgAcc').value,live=d.accounts.filter(a=>!['Fail','Closed'].includes(d.canon(a.status))),one=AC?d.accounts.find(a=>String(a.id)===AC):null;
    const bar=(px,py,w,pct,col)=>{x.fillStyle='#141b18';rr(x,px,py,w,18,9);x.fill();if(pct>0){x.fillStyle=col;rr(x,px,py,Math.max(18,w*Math.min(1,pct/100)),18,9);x.fill()}};
    if(one){const a=one,size=Number(a.account_size||0),bal=balOf(d,a),prof=bal-size,pc=size?prof/size*100:0,tgt=size*Number(a.target_pct||0)/100,prog=tgt>0?Math.max(0,Math.min(100,prof/tgt*100)):0,tk=dk(new Date()),dayPL=d.trades.filter(t=>t.account_id===a.id&&dk(t.trade_date)===tk).reduce((s,t)=>s+plOf(t),0),base=(bal-dayPL)>0?bal-dayPL:size,dlLim=base*Number(a.daily_loss_pct||0)/100,mdLim=size*Number(a.max_dd_pct||0)/100,dlUsed=Math.max(0,-dayPL),mdUsed=Math.max(0,size-bal),tr=d.trades.filter(t=>t.account_id===a.id),wins=tr.filter(t=>plOf(t)>0).length,wr=tr.length?Math.round(wins/tr.length*100):0,st=d.canon(a.status);
      x.fillStyle='#0f1a16';rr(x,56,312,968,220,32);x.fill();x.fillStyle=MU;x.font='600 24px Outfit';x.fillText('BALANCE',92,362);x.fillStyle='#fff';x.font='800 84px Outfit';x.fillText('$'+bal.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}),92,448);x.fillStyle=prof>=0?G:'#e8eeea';x.font='600 30px Outfit';x.fillText(fM(prof)+' · '+(pc>=0?'+':'')+pc.toFixed(2)+'%',92,502);
      tiles3(560,150,[['FASE',st,G],['TRADE',String(tr.length)],['WIN RATE',wr+'%']]);
      const row=(y,t,r,s,pct,col)=>{x.fillStyle='#0f1a16';rr(x,56,y,968,150,28);x.fill();x.fillStyle='#fff';x.font='600 28px Outfit';x.fillText(t,92,y+40);x.textAlign='right';x.fillStyle=MU;x.font='400 24px Outfit';x.fillText(r,988,y+40);x.textAlign='left';x.fillStyle=MU;x.font='400 24px Outfit';x.fillText(s,92,y+84);bar(92,y+106,896,pct,col)};
      row(740,'Profit target ('+Number(a.target_pct||0)+'%)','Progress '+prog.toFixed(0)+'%','$'+Math.max(0,prof).toFixed(2)+' dari $'+tgt.toFixed(2),prog,G);
      row(910,'Max daily loss','Sisa $'+Math.max(0,dlLim-dlUsed).toFixed(2),'$'+dlUsed.toFixed(2)+' dari batas $'+dlLim.toFixed(2),dlLim>0?dlUsed/dlLim*100:0,(dlLim>0&&dlUsed>=dlLim)?'#f0766b':'#cfd8d3');
      row(1080,'Max loss','Sisa $'+Math.max(0,mdLim-mdUsed).toFixed(2),'$'+mdUsed.toFixed(2)+' dari batas $'+mdLim.toFixed(2),mdLim>0?mdUsed/mdLim*100:0,(mdLim>0&&mdUsed>=mdLim)?'#f0766b':'#cfd8d3');
      foot('Data dari portal. Bukan ajakan beli/jual')}
    else{const L=live.slice(0,6);
      if(!L.length)ph('Belum ada akun berjalan');
      L.forEach((a,k)=>{const y=312+k*150,size=Number(a.account_size||0),bal=balOf(d,a),prof=bal-size,tgt=size*Number(a.target_pct||0)/100,prog=tgt>0?Math.max(0,Math.min(100,prof/tgt*100)):0;
        x.fillStyle='#0f1a16';rr(x,56,y,968,134,28);x.fill();x.fillStyle='#fff';x.font='600 28px Outfit';x.fillText(accLbl(a),92,y+38,560);x.fillStyle=MU;x.font='400 22px Outfit';x.fillText('$'+size.toLocaleString('en-US')+' · '+d.canon(a.status),92,y+72,560);
        x.textAlign='right';x.fillStyle=prof>=0?G:'#e8eeea';x.font='800 34px Outfit';x.fillText(fM(prof),988,y+40);x.fillStyle=MU;x.font='400 22px Outfit';x.fillText('Target '+prog.toFixed(0)+'%',988,y+72);x.textAlign='left';bar(92,y+96,896,prog,G)});
      foot(live.length>6?'6 dari '+live.length+' akun berjalan. Bukan ajakan beli/jual':'Data dari portal. Bukan ajakan beli/jual')}}
  if(T==='kutipan'){x.fillStyle=G;x.fillRect(56,400,96,5);const ws=title.split(/\s+/),lines=[];let cur=[];x.font='800 92px Outfit';ws.forEach((w,i)=>{const tt=cur.concat([[w,i]]).map(a=>a[0]).join(' ');if(x.measureText(tt).width>968&&cur.length){lines.push(cur);cur=[[w,i]]}else cur.push([w,i])});if(cur.length)lines.push(cur);
    lines.forEach((ln,k)=>{let px=56;ln.forEach(a=>{x.fillStyle=a[1]>=ws.length-2?G:'#fff';x.font='800 92px Outfit';x.fillText(a[0]+' ',px,500+k*100);px+=x.measureText(a[0]+' ').width})});
    if(sub){x.fillStyle='#cfe8df';x.font='200 38px Outfit';x.fillText(sub,56,500+lines.length*100+40)}mark(560,860,480,580,.08);
    x.fillStyle=MU;x.font='600 24px Outfit';x.letterSpacing='6px';x.fillText('INZAKI TRADE · MINDSET',56,1378);x.letterSpacing='0px'}
  if(T==='edukasi'){sub.split('|').map(s=>s.trim()).filter(Boolean).slice(0,5).forEach((s,k)=>{const y=340+k*180;x.strokeStyle='#202522';x.lineWidth=2;x.beginPath();x.moveTo(56,y-40);x.lineTo(1024,y-40);x.stroke();x.fillStyle=G;x.font='200 84px Outfit';x.fillText(String(k+1).padStart(2,'0'),56,y+40);x.fillStyle='#fff';x.font='600 40px Outfit';let l='',o=[];s.split(' ').forEach(w=>{const n=l?l+' '+w:w;if(x.measureText(n).width>780&&l){o.push(l);l=w}else l=n});if(l)o.push(l);o.slice(0,3).forEach((q,j)=>x.fillText(q,220,y+10+j*52))});foot('Edukasi saja, bukan ajakan beli/jual')}
  if(T==='statistik'){const Qn=window.INZAKI_QUANT,rs=Qn?Qn.rows(e?e.strategy:'').map(t=>Number(t.r_result)||0):[],S=Qn?Qn.stats(rs):null;
    if(!S||!S.n)ph('Belum ada data trade strategi');else{
    [['EXPECTANCY',fR(S.exp),S.exp>0?G:'#fff'],['WIN RATE',(S.wr*100).toFixed(1)+'%'],['PROFIT FACTOR',Number.isFinite(S.pf)?S.pf.toFixed(2):'∞'],['SQN',S.sqn.toFixed(2)],['MAX DRAWDOWN',fR(-S.dd)],['SAMPEL',S.n+' trade']].forEach((a,k)=>tile(a[0],a[1],56+(k%2)*494,312+Math.floor(k/2)*210,474,190,a[2]));
    x.fillStyle='#0f1a16';rr(x,56,960,968,250,32);x.fill();x.fillStyle=MU;x.font='600 22px Outfit';x.fillText('INTERVAL KEPERCAYAAN 95%',92,1010);x.fillStyle='#fff';x.font='400 30px Outfit';
    x.fillText('Win rate: '+(S.ci[0]*100).toFixed(1)+'% – '+(S.ci[1]*100).toFixed(1)+'%',92,1066);x.fillText('Expectancy: '+fR(S.expCI[0])+' – '+fR(S.expCI[1]),92,1116);x.fillText('½ Kelly: '+(Math.max(0,S.kelly)*50).toFixed(1)+'% · Payoff '+S.b.toFixed(2),92,1166)}
    foot(S&&S.n&&S.n<30?'Sampel kecil, hasil belum signifikan. Bukan ajakan beli/jual':'Hasil masa lalu tidak menjamin masa depan')}
  if(T==='probabilitas'){const Qn=window.INZAKI_QUANT,r=Qn?Qn.run(e?e.strategy:'',{},3000):null;
    if(!r||!r.n)ph('Belum ada data trade strategi');else{const m=r.sim,P=r.P;x.textAlign='center';x.fillStyle=MU;x.font='600 26px Outfit';x.letterSpacing='4px';x.fillText('PELUANG LULUS CHALLENGE',540,380);x.letterSpacing='0px';x.fillStyle=G;x.font='800 230px Outfit';x.fillText((m.pass*100).toFixed(0)+'%',540,560);x.textAlign='left';
    tiles3(760,160,[['GAGAL · MAX DD',(m.ddFail*100).toFixed(0)+'%'],['GAGAL · HARIAN',(m.dayFail*100).toFixed(0)+'%'],['TIMEOUT',(m.timeout*100).toFixed(0)+'%']]);
    x.fillStyle='#0f1a16';rr(x,56,960,968,250,32);x.fill();x.fillStyle=MU;x.font='600 22px Outfit';x.fillText('PARAMETER SIMULASI',92,1010);x.fillStyle='#fff';x.font='400 30px Outfit';
    x.fillText('Risiko '+P.risk+'% per trade · Target '+P.target+'%',92,1066);x.fillText('Max DD '+P.dd+'% · Loss harian '+P.daily+'%',92,1116);x.fillText('Median lulus '+(m.med?m.med+' hari':'-')+' · '+P.days+' hari maks',92,1166)}
    foot('Bootstrap 3.000× dari '+(r?r.n:0)+' trade. Estimasi, bukan jaminan')}
  if(my!==tok)return;
  c.toBlob(b=>{if(!b||my!==tok)return;blob=b;if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(b);$('cgOut').src=url;$('cgOut').dataset.n='inzaki-'+T+'-'+dk(new Date())})
}
function bind(){
  ideaSel();pairSel();accSel();defaults();
  $('cgT').addEventListener('change',()=>{defaults();queue()});$('cgE').addEventListener('change',()=>{defaults();queue()});$('cgSrc').addEventListener('change',queue);['cgPair','cgAcc'].forEach(i=>$(i).addEventListener('change',()=>{const t=$('cgT').value;if(t==='hist'||t==='progres')defaults();queue()}));
  ['cgTitle','cgSub'].forEach(i=>$(i).addEventListener('input',queue));
  $('cgFile').addEventListener('change',ev=>{const f=ev.target.files[0];if(!f){shot=null;return queue()}const i=new Image();i.onload=()=>{shot=i;queue()};i.src=URL.createObjectURL(f)});
  $('cgDl').addEventListener('click',()=>{if(!url)return;const a=document.createElement('a');a.href=url;a.download=$('cgOut').dataset.n+'.png';document.body.appendChild(a);a.click();a.remove()});
  $('cgShare').addEventListener('click',async()=>{if(!blob)return;const f=new File([blob],$('cgOut').dataset.n+'.png',{type:'image/png'});if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f]})}catch(e){}}else $('cgDl').click()});
}
window.INZAKI_CONTENT={render(){ideaSel();pairSel();accSel();if(!$('cgSub').value)defaults();queue()}};
document.addEventListener('DOMContentLoaded',bind);
})();
