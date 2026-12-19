(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const money = n => `${Number(n||0)<0?'-':''}$${Math.abs(Number(n)||0).toFixed(2)}`;
  const esc = v => String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const pfT=s=>s.gl?pfT(s):(s.gp>0?'∞':'0.00');
  let user=null;
  const disp=k=>(user||String(k).length<=4)?k:'••••'+String(k).slice(-4);
  // Support BOTH styles of config.js: classic `const` globals and `window.*` globals.
  const getUrl = () => (typeof SUPABASE_URL !== 'undefined' ? SUPABASE_URL : (window.SUPABASE_URL || ''));
  const getPublishable = () => (typeof SUPABASE_PUBLISHABLE_KEY !== 'undefined' ? SUPABASE_PUBLISHABLE_KEY : (window.SUPABASE_PUBLISHABLE_KEY || ''));
  const getAnon = () => (typeof SUPABASE_ANON_KEY !== 'undefined' ? SUPABASE_ANON_KEY : (window.SUPABASE_ANON_KEY || ''));
  const key = () => getPublishable() || getAnon() || '';
  const cfg = () => getUrl() && key() && window.supabase;
  async function makeClient(url, k){ return window.supabase.createClient(url, k); }
  async function connectSupabase(){
    if(window.supabase && Array.isArray(window.INZAKI_SUPABASE_CANDIDATES)){
      for(const c of window.INZAKI_SUPABASE_CANDIDATES){
        try{
          const client=await makeClient(c.url,c.publishable);
          const probe=await client.from('portal_public_owner').select('owner_id').eq('id',true).maybeSingle();
          if(!probe.error){ window.__INZAKI_SUPABASE__={url:c.url,key:c.publishable}; return client; }
          const probe2=await client.from('trades').select('id',{count:'exact',head:true});
          if(!probe2.error){ window.__INZAKI_SUPABASE__={url:c.url,key:c.publishable}; return client; }
        }catch(e){console.warn('Kandidat Supabase gagal',c.url,e)}
      }
    }
    if(cfg()){ window.__INZAKI_SUPABASE__={url:getUrl(),key:key()}; return window.supabase.createClient(getUrl(),key()); }
    return null;
  }
  let sb=null, ownerId=null, trades=[], accounts=[], payouts=[], certificates=[], editingAccount=null;
  const CERT_BUCKET='certificates';
  function show(id,on=true){ const el=$(id); if(el) el.classList.toggle('hidden',!on); }
  function msg(id,text){ if($(id)) $(id).textContent=text||''; }
  function valueClass(id,val){const e=$(id);if(!e)return;e.classList.remove('positive','negative');if(Number(val)>0)e.classList.add('positive');if(Number(val)<0)e.classList.add('negative');}
  function setStatus(text){const b=$('statusBar');if(!b)return;if(text){b.textContent=text;b.classList.remove('hidden')}else b.classList.add('hidden');}
  function fail(text){console.error(text);setStatus(text);}

  async function init(){
    bindUI();
    sb=await connectSupabase();
    if(!sb){ fail('Supabase belum terhubung. Periksa config.js, koneksi internet, serta tabel/RLS di Supabase (lihat console).'); return; }
    try{
      const {data,error}=await sb.auth.getSession();
      if(error) throw error;
      await applySession(data.session);
      sb.auth.onAuthStateChange((_event,session)=>{ setTimeout(()=>applySession(session),0); });
    }catch(e){fail('Gagal membaca sesi Supabase: '+(e.message||e));}
  }

  let lastUid;
  async function applySession(session){
    const uid=session?.user?.id||null;
    if(lastUid!==undefined&&uid===lastUid){user=session?.user||null;return}
    lastUid=uid;
    user=session?.user||null;
    updateHeader();
    if(user){
      ownerId=user.id;
      setStatus('');
      await loadAll(true);
      openPage('global');
    }else{
      await resolvePublicOwner();
      await loadAll(false);
      openPage('global');
      setStatus(ownerId?'View Only — data publik aktif.':'View Only belum dikonfigurasi: portal_public_owner belum memiliki owner.');
    }
    updateAdminUI();
  }

  async function resolvePublicOwner(){
    ownerId=null;
    try{
      const {data,error}=await sb.from('portal_public_owner').select('owner_id').eq('id',true).maybeSingle();
      if(error) throw error;
      ownerId=data?.owner_id||null;
    }catch(e){ console.warn(e); }
  }

  async function loadAll(isAdmin){
    trades=[];accounts=[];payouts=[];certificates=[];
    if(!ownerId){renderAll();return;}
    await Promise.all([loadTrades(),loadAccounts(),loadPayouts(),loadCertificates()]);
    renderAll();
    if(isAdmin) await loadPropSilently();
  }
  async function loadCertificates(){
    const {data,error}=await sb.from('payout_certificates').select('*').eq('user_id',ownerId).order('cert_date',{ascending:false});
    if(error){console.warn('certificates',error);certificates=[];return} certificates=data||[];
  }
  async function loadTrades(){
    const {data,error}=await sb.from('trades').select('*').eq('user_id',ownerId).order('trade_date',{ascending:true});
    if(error){fail('Gagal membaca trades: '+error.message);return} trades=data||[];
  }
  async function loadAccounts(){
    const {data,error}=await sb.from('prop_accounts').select('*').eq('user_id',ownerId).order('created_at',{ascending:false});
    if(error){console.warn('accounts',error);return} accounts=data||[];
  }
  async function loadPayouts(){
    const {data,error}=await sb.from('payouts').select('*').eq('user_id',ownerId).order('payout_date',{ascending:false});
    if(error){console.warn('payouts',error);return} payouts=data||[];
  }
  async function loadPropSilently(){ /* optional legacy profiles data; no dashboard dependency */ }

  function updateHeader(){show('loginOpen',!user);show('logout',!!user)}
  function updateAdminUI(){document.querySelectorAll('.adminOnly').forEach(e=>e.classList.toggle('hidden',!user));}

  // --- Status akun propfirm: dikategorikan agar status lama (Phase 1/Funded/dll) & status baru (Aktif/Pass/Fail/Closed) tetap terhitung benar ---
  function accountCategory(status){
    const v=String(status||'').trim().toLowerCase();
    if(!v)return'active';
    if(v.includes('fail')||v.includes('gagal'))return'fail';
    if(v.includes('pass')||v.includes('lulus')||v.includes('funded')||v.includes('payout'))return'pass';
    if(v.includes('closed')||v.includes('tutup'))return'closed';
    return'active';
  }
  function canonicalStatus(status){const c=accountCategory(status);return c==='pass'?'Pass':c==='fail'?'Fail':c==='closed'?'Closed':'Aktif';}
  function findLinkedAccount(mt5){const k=String(mt5??'').trim();if(!k)return null;return accounts.find(x=>String(x.mt5_account||'').trim()===k)||null;}
  function propfirmStats(){
    let total=accounts.length,active=0,pass=0,fail=0,closed=0;
    accounts.forEach(a=>{const c=accountCategory(a.status);if(c==='pass')pass++;else if(c==='fail')fail++;else if(c==='closed')closed++;else active++;});
    return{total,active,pass,fail,closed};
  }
  function renderPropfirmStats(){
    const s=propfirmStats();
    setText('gpTotal',s.total);setText('gpActive',s.active);setText('gpPass',s.pass);setText('gpFail',s.fail);
    setText('paTotal',s.total);setText('paActive',s.active);setText('paPass',s.pass);setText('paFail',s.fail);
  }
  async function setAccountStatus(id,status){
    if(!user||!id)return;
    const {error}=await sb.from('prop_accounts').update({status}).eq('id',id).eq('user_id',user.id);
    if(error){alert(error.message);return}
    await loadAccounts();
    renderAll();
  }
  function registerEaAsAccount(mt5){
    editingAccount=null;$('accountForm').reset();
    $('aMt5').value=mt5||'';$('aStatus').value='Aktif';
    msg('accountMsg','');show('accountModal',true);
  }
  function stats(rows){
    const vals=rows.map(t=>Number(t.pl)||0), wins=vals.filter(v=>v>0), losses=vals.filter(v=>v<0), gp=wins.reduce((a,v)=>a+v,0), gl=Math.abs(losses.reduce((a,v)=>a+v,0));
    let eq=0,peak=0,dd=0;vals.forEach(v=>{eq+=v;peak=Math.max(peak,eq);dd=Math.max(dd,peak-eq)});
    return {n:vals.length,w:wins.length,l:losses.length,gp,gl,wr:vals.length?wins.length/vals.length*100:0,pf:gl?gp/gl:0,net:eq,dd,avgW:wins.length?gp/wins.length:0,avgL:losses.length?gl/losses.length:0,exp:vals.length?eq/vals.length:0};
  }
  function setText(id,v){if($(id))$(id).textContent=v}
  function drawChart(c,rows){if(!c)return;const dpr=devicePixelRatio||1,w=c.clientWidth||600,h=250;c.width=w*dpr;c.height=h*dpr;const x=c.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);if(!rows.length)return;let eq=0;const pts=[0];rows.forEach(t=>{eq+=Number(t.pl)||0;pts.push(eq)});let min=Math.min(...pts,0),max=Math.max(...pts,0);if(min===max){min-=1;max+=1}const X=i=>i/(pts.length-1)*w,Y=v=>h-12-(v-min)/(max-min)*(h-24);x.strokeStyle='#27313d';x.lineWidth=1;for(let i=1;i<4;i++){x.beginPath();x.moveTo(0,i*h/4);x.lineTo(w,i*h/4);x.stroke()}x.beginPath();pts.forEach((v,i)=>i?x.lineTo(X(i),Y(v)):x.moveTo(X(i),Y(v)));x.strokeStyle='#35d07f';x.lineWidth=2.5;x.stroke()}

  const pdfIconSvg='<svg width="40" height="40" viewBox="0 0 32 32" fill="none" aria-hidden="true"><rect x="6" y="3" width="20" height="26" rx="2" fill="#1a232d" stroke="#ff6f6f" stroke-width="1.4"/><path d="M18 3 L26 11 L18 11 Z" fill="#ff6f6f" opacity=".55"/><text x="16" y="21" text-anchor="middle" font-size="7" font-weight="800" fill="#ff8f8f" font-family="Inter,sans-serif">PDF</text></svg>';
  function renderCertificates(){
    if(!$('certGrid'))return;
    const total=certificates.reduce((s,c)=>s+Number(c.amount||0),0);
    const firms=new Set(certificates.map(c=>(c.firm||'').trim()).filter(Boolean));
    setText('certCount',certificates.length);setText('certTotal',money(total));setText('certFirms',firms.size);
    setText('certLatest',certificates[0]?.cert_date?new Date(certificates[0].cert_date).toLocaleDateString('id-ID'):'—');
    if(!certificates.length){
      $('certGrid').innerHTML=`<div class="emptyState"><svg width="46" height="46" viewBox="0 0 32 32" fill="none" aria-hidden="true"><circle cx="16" cy="12" r="7" stroke="currentColor" stroke-width="1.6" opacity=".5"/><path d="M11 18 L8 27 L16 23 L24 27 L21 18" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" opacity=".5"/></svg><div>Belum ada sertifikat payout${user?'. Klik “+ Upload Sertifikat” untuk menambahkan.':' yang diupload.'}</div></div>`;
      return;
    }
    $('certGrid').innerHTML=certificates.map((c,idx)=>{
      const a=accounts.find(x=>x.id===c.account_id);
      const isPdf=/pdf/i.test(c.file_type||'')||/\.pdf(\?|$)/i.test(c.file_url||'');
      return `<article class="certCard" style="animation-delay:${Math.min(idx,10)*.04}s">
        <div class="certThumb">${isPdf?pdfIconSvg:`<img src="${esc(c.file_url)}" alt="Sertifikat payout" loading="lazy">`}<span class="certBadge">✔ Verified</span></div>
        <div class="certBody">
          <div class="certTop"><b class="positive">${money(c.amount)}</b><span class="tag">${esc(c.firm||a?.firm||'—')}</span></div>
          <small>${esc(a?a.firm+' — '+a.account_name:'Tanpa akun')}</small>
          <small class="muted">${c.cert_date?new Date(c.cert_date).toLocaleDateString('id-ID'):'—'}${c.note?' · '+esc(c.note):''}</small>
          <div class="certActions"><a href="${esc(c.file_url)}" target="_blank" rel="noopener" class="secondary">Lihat</a>${user?`<button class="secondary" data-delete-cert="${c.id}">Hapus</button>`:''}</div>
        </div>
      </article>`;
    }).join('');
  }
  async function saveCertificate(e){
    e.preventDefault();
    if(!user)return msg('certMsg','Login admin diperlukan.');
    const file=$('cFile').files[0];
    if(!file)return msg('certMsg','Pilih file sertifikat (gambar atau PDF).');
    msg('certMsg','Mengupload sertifikat...');
    try{
      const ext=(file.name.split('.').pop()||'file').toLowerCase().replace(/[^a-z0-9]/g,'')||'file';
      const path=`${user.id}/${Date.now()}_${Math.random().toString(36).slice(2,8)}.${ext}`;
      const up=await sb.storage.from(CERT_BUCKET).upload(path,file,{contentType:file.type||'application/octet-stream',upsert:false});
      if(up.error)throw up.error;
      const pub=sb.storage.from(CERT_BUCKET).getPublicUrl(path);
      const fileUrl=pub?.data?.publicUrl;
      if(!fileUrl)throw new Error('Gagal mendapatkan URL publik sertifikat.');
      const row={user_id:user.id,account_id:$('cAccount').value||null,amount:num('cAmount'),cert_date:$('cDate').value,firm:$('cFirm').value.trim(),file_url:fileUrl,file_path:path,file_type:file.type||'',note:$('cNote').value.trim()};
      const {error}=await sb.from('payout_certificates').insert(row);
      if(error)throw error;
      $('certForm').reset();show('certModal',false);await loadAll(true);
    }catch(err){msg('certMsg',err.message||'Gagal upload sertifikat.')}
  }
  async function deleteCertificate(id){
    if(!user)return; if(!confirm('Hapus sertifikat ini?'))return;
    const c=certificates.find(x=>x.id===id);
    const {error}=await sb.from('payout_certificates').delete().eq('id',id).eq('user_id',user.id);
    if(error){alert(error.message);return}
    if(c?.file_path)await sb.storage.from(CERT_BUCKET).remove([c.file_path]).catch(()=>{});
    await loadAll(true);
  }
  function renderAccounts(){
    renderPropfirmStats();
    $('accountsList').innerHTML=accounts.map(a=>{
      const linkedEa=String(a.mt5_account||'').trim();
      const rows0=trades.filter(t=>t.account_id===a.id),st0=stats(rows0),pl=st0.net,tradeCount=st0.n,wr=st0.wr;
      const target=Number(a.account_size||0)*Number(a.target_pct||0)/100,progress=target?Math.max(0,Math.min(100,pl/target*100)):0;
      const cat=accountCategory(a.status),sel=canonicalStatus(a.status);const paidA=payouts.filter(p=>p.account_id===a.id&&String(p.status).toLowerCase()==='paid').reduce((x,p)=>x+Number(p.amount||0),0),netA=paidA-Number(a.purchase_fee||0);
      return `<article class="panel accountCard"><div class="accountTop"><div><h2>${esc(a.firm)}</h2><small>${esc(a.account_name)}</small></div><span class="status ${cat}">${esc(a.status||'—')}</span></div><div class="metricGrid"><div><small>Size</small><b>${money(a.account_size)}</b></div><div><small>Fee</small><b class="negative">${money(-Number(a.purchase_fee||0))}</b></div><div><small>Trading P/L${linkedEa?' (Live)':''}</small><b class="${pl>=0?'positive':'negative'}">${money(pl)}</b></div><div><small>Trade${linkedEa?' Live':''}</small><b>${tradeCount} · ${wr.toFixed(1)}% WR</b></div><div><small>Target</small><b>${Number(a.target_pct||0)}%</b></div><div><small>Max DD</small><b>${Number(a.max_dd_pct||0)}%</b></div><div><small>Payout Diterima</small><b class="positive">${money(paidA)}</b></div><div><small>Net Cash (Payout−Fee)</small><b class="${netA>=0?'positive':'negative'}">${money(netA)}</b></div><div><small>Consistency</small><b>${Number(a.consistency_pct||0)}%</b></div></div><div class="progress"><i style="width:${progress}%"></i></div><div class="accountActions adminOnly">${user?`<select class="miniSelect" data-status-select="${a.id}"><option value="Aktif" ${sel==='Aktif'?'selected':''}>Aktif</option><option value="Pass" ${sel==='Pass'?'selected':''}>Pass</option><option value="Fail" ${sel==='Fail'?'selected':''}>Fail</option><option value="Closed" ${sel==='Closed'?'selected':''}>Closed</option></select>`:''}<button class="secondary" data-edit-account="${a.id}">Edit</button><button class="secondary" data-delete-account="${a.id}">Hapus</button></div></article>`
    }).join('')||'<div class="panel"><b>Belum ada akun Prop Firm.</b><p class="muted">Login admin untuk menambahkan akun.</p></div>';
    updateAdminUI();
  }
  function renderPayouts(){$('payoutList').innerHTML=payouts.map(p=>{const a=accounts.find(x=>x.id===p.account_id);return `<div class="trade"><div><b>${money(p.amount)}</b><span class="tag">${esc(p.status)}</span></div><small>${esc(a?.firm||'')} — ${esc(a?.account_name||'')} · ${esc(p.payout_date||'')}</small><small>${esc(p.note||'')}</small></div>`}).join('')||'<p class="muted">Belum ada payout.</p>'}
  async function saveAccount(e){e.preventDefault();if(!user)return msg('accountMsg','Login admin diperlukan.');msg('accountMsg','Menyimpan...');const row={firm:$('aFirm').value.trim(),account_name:$('aName').value.trim(),mt5_account:$('aMt5').value.trim()||null,account_size:num('aSize'),purchase_fee:num('aFee'),status:$('aStatus').value,target_pct:num('aTarget'),max_dd_pct:num('aDD'),daily_loss_pct:num('aDaily'),consistency_pct:num('aCons'),start_date:$('aStart').value||null,notes:$('aNotes').value.trim()};let q=editingAccount?sb.from('prop_accounts').update(row).eq('id',editingAccount).eq('user_id',user.id):sb.from('prop_accounts').insert({...row,user_id:user.id});const {error}=await q;if(error){msg('accountMsg',error.message);return}editingAccount=null;$('accountForm').reset();show('accountModal',false);await loadAll(true)}
  async function savePayout(e){e.preventDefault();if(!user)return msg('payoutMsg','Login admin diperlukan.');msg('payoutMsg','Menyimpan...');const row={user_id:user.id,account_id:$('pAccount').value,amount:num('pAmount'),payout_date:$('pDate').value,status:$('pStatus').value,note:$('pNote').value.trim()};const {error}=await sb.from('payouts').insert(row);if(error){msg('payoutMsg',error.message);return}$('payoutForm').reset();show('payoutModal',false);await loadAll(true)}
  const num=id=>{const n=parseFloat($(id)?.value);return Number.isFinite(n)?n:0};

  async function deleteTrade(id){if(!user)return; if(!confirm('Hapus trade ini?'))return;const {error}=await sb.from('trades').delete().eq('id',id).eq('user_id',user.id);if(error)alert(error.message);else await loadAll(true)}
  async function editAccount(id){const a=accounts.find(x=>x.id===id);if(!a)return;editingAccount=id;$('aFirm').value=a.firm||'';$('aName').value=a.account_name||'';$('aMt5').value=a.mt5_account||'';$('aSize').value=a.account_size??'';$('aFee').value=a.purchase_fee??0;$('aStatus').value=canonicalStatus(a.status);$('aTarget').value=a.target_pct??6;$('aDD').value=a.max_dd_pct??4;$('aDaily').value=a.daily_loss_pct??2;$('aCons').value=a.consistency_pct??20;$('aStart').value=a.start_date||'';$('aNotes').value=a.notes||'';show('accountModal',true)}
  async function removeAccount(id){if(!confirm('Hapus akun ini? Data trade tidak ikut dihapus.'))return;const {error}=await sb.from('prop_accounts').delete().eq('id',id).eq('user_id',user.id);if(error)alert(error.message);else await loadAll(true)}

  function exportCSV(){const headers=['trade_date','symbol','side','entry','exit','risk','pl','strategy','timeframe','session','notes'];const rows=trades.map(t=>headers.map(h=>`"${String(t[h]??'').replaceAll('"','""')}"`).join(','));const blob=new Blob([[headers.join(','),...rows].join('\n')],{type:'text/csv'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='inzakitrade-journal.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500)}


  const STRATS=[{k:'BFVG XAUUSD',sym:'XAUUSD'},{k:'BFVG NASDAQ',sym:'NAS100'},{k:'Break Asian EURUSD',sym:'EURUSD'}];
  let curStrat=STRATS[0].k, editingTrade=null;
  const dayKey=t=>{const d=new Date(t);return isNaN(d)?null:`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
  const pn=x=>x>0?'positive':x<0?'negative':'';
  function fullStats(rows){
    const r=rows.slice().sort((a,b)=>new Date(a.trade_date)-new Date(b.trade_date)),s=stats(r),v=r.map(t=>Number(t.pl)||0);
    let cw=0,cl=0,mw=0,ml=0;v.forEach(x=>{if(x>0){cw++;cl=0}else if(x<0){cl++;cw=0}else{cw=0;cl=0}mw=Math.max(mw,cw);ml=Math.max(ml,cl)});
    const rs=r.filter(t=>Number(t.risk)>0).map(t=>Number(t.pl)/Number(t.risk)),sum=rs.reduce((a,b)=>a+b,0);
    const days=new Map();r.forEach(t=>{const k=dayKey(t.trade_date);if(k)days.set(k,(days.get(k)||0)+(Number(t.pl)||0))});const dv=[...days.values()];
    return {...s,rows:r,best:v.length?Math.max(...v):0,worst:v.length?Math.min(...v):0,mw,ml,totR:sum,avgR:rs.length?sum/rs.length:0,bestDay:dv.length?Math.max(...dv):0,worstDay:dv.length?Math.min(...dv):0,days:dv.length,be:v.filter(x=>x===0).length};
  }
  function statCards(s){
    const c=(l,v,cl)=>`<div class="card mini"><small>${l}</small><strong class="${cl||''}">${v}</strong></div>`;
    return `<div class="cards six">${c('Total Trade',s.n)}${c('Win Rate',s.wr.toFixed(1)+'%')}${c('Net P/L',money(s.net),pn(s.net))}${c('Profit Factor',pfT(s))}${c('Expectancy',money(s.exp),pn(s.exp))}${c('Max Drawdown',money(-s.dd),s.dd?'negative':'')}</div><div class="cards six">${c('Win / Loss / BE',`${s.w} / ${s.l} / ${s.be}`)}${c('Avg Win',money(s.avgW),'positive')}${c('Avg Loss',money(-s.avgL),'negative')}${c('Best Trade',money(s.best),'positive')}${c('Worst Trade',money(s.worst),'negative')}${c('Total R',s.totR.toFixed(2)+'R',pn(s.totR))}</div><div class="cards six">${c('Avg R',s.avgR.toFixed(2)+'R')}${c('Win Streak',s.mw)}${c('Loss Streak',s.ml)}${c('Hari Trading',s.days)}${c('Best Day',money(s.bestDay),'positive')}${c('Worst Day',money(s.worstDay),'negative')}</div>`;
  }
  const tradeRows=l=>l.map(t=>{const R=Number(t.risk)>0?` · ${(Number(t.pl)/Number(t.risk)).toFixed(2)}R`:'';return `<div class="trade"><div><b>${esc(t.symbol)}</b> <span class="tag">${esc(t.side)}</span> <span class="tag">${esc(t.strategy||'—')}</span><small>${new Date(t.trade_date).toLocaleDateString('id-ID')}</small></div><div><b class="${Number(t.pl)>=0?'positive':'negative'}">${money(t.pl)}</b></div><small>${esc(t.timeframe||'')} · ${esc(t.session||'')}${R}</small>${t.notes?`<small class="muted">📝 ${esc(t.notes)}</small>`:''}${user?`<div class="tradeAct"><button class="secondary" data-edit-trade="${esc(t.id)}">Edit</button><button class="secondary" data-delete-trade="${esc(t.id)}">Hapus</button></div>`:''}</div>`}).join('')||'<p class="muted">Belum ada trade.</p>';
  function groupBox(id,rows,fn){const m={};rows.forEach(t=>{const k=fn(t),v=Number(t.pl)||0;(m[k]=m[k]||{n:0,w:0,pl:0});m[k].n++;m[k].pl+=v;if(v>0)m[k].w++});$(id).innerHTML=Object.entries(m).sort((a,b)=>b[1].pl-a[1].pl).map(([k,v])=>`<div class="trade"><div><b>${esc(k)}</b></div><small>${v.n} trade · ${(v.w/v.n*100).toFixed(0)}% WR · <b class="${pn(v.pl)}">${money(v.pl)}</b></small></div>`).join('')||'<p class="muted">Belum ada data.</p>'}
  function fillAccountSelects(){const o=accounts.map(a=>`<option value="${esc(a.id)}">${esc(a.firm)} — ${esc(a.account_name)}</option>`).join('');['tAccount','pAccount','cAccount'].forEach(id=>{const s=$(id);if(!s)return;const old=s.value;s.innerHTML='<option value="">Pilih akun</option>'+o;if([...s.options].some(x=>x.value===old))s.value=old})}

  function renderGlobal(){
    const f=fullStats(trades);
    $('gStats').innerHTML=statCards(f);drawChart($('equity'),f.rows);setText('equityLabel',money(f.net));valueClass('equityLabel',f.net);
    const names=STRATS.map(s=>s.k);
    $('stratTable').innerHTML=[...names,'Lainnya'].map(k=>{const r=trades.filter(t=>k==='Lainnya'?!names.includes(t.strategy):t.strategy===k);if(k==='Lainnya'&&!r.length)return'';const s=fullStats(r);return `<tr class="${k==='Lainnya'?'':'clickRow'}" ${k==='Lainnya'?'':`data-strat="${esc(k)}"`}><td><b>${esc(k)}</b></td><td>${s.n}</td><td>${s.wr.toFixed(1)}%</td><td class="${pn(s.net)}">${money(s.net)}</td><td>${pfT(s)}</td><td>${money(s.exp)}</td><td class="negative">${money(-s.dd)}</td><td>${s.totR.toFixed(1)}R</td></tr>`}).join('');
    const fees=accounts.reduce((a,x)=>a+Number(x.purchase_fee||0),0),paidOf=id=>payouts.filter(p=>p.account_id===id&&String(p.status).toLowerCase()==='paid').reduce((x,p)=>x+Number(p.amount||0),0),pay=payouts.filter(x=>String(x.status).toLowerCase()==='paid').reduce((a,x)=>a+Number(x.amount||0),0),pend=payouts.filter(x=>String(x.status).toLowerCase()==='pending').reduce((a,x)=>a+Number(x.amount||0),0),sz=accounts.reduce((a,x)=>a+Number(x.account_size||0),0),ps=propfirmStats();
    setText('gFees',money(-fees));setText('gPayout',money(pay));setText('gNet',money(pay-fees));setText('gAccounts',accounts.length);valueClass('gNet',pay-fees);
    setText('gSize',money(sz));setText('gPassRate',(ps.pass+ps.fail?ps.pass/(ps.pass+ps.fail)*100:0).toFixed(1)+'%');setText('gROI',(fees?(pay-fees)/fees*100:0).toFixed(1)+'%');valueClass('gROI',pay-fees);setText('gPending',money(pend));renderPropfirmStats();
    $('accountOverview').innerHTML=accounts.map(a=>{const fee=Number(a.purchase_fee||0),net=paidOf(a.id)-fee;return `<div class="overviewRow"><div><b>${esc(a.firm||'')}</b><small class="muted">${esc(a.account_name||'')} · ${money(a.account_size)}</small></div><div><b class="${pn(net)}">${money(net)}</b><span class="status ${accountCategory(a.status)}">${esc(a.status||'—')}</span><small class="muted">Fee ${money(-fee)} · Payout ${money(paidOf(a.id))}</small></div></div>`}).join('')||'<p class="muted">Belum ada akun.</p>';
  }
  function renderStrategies(){
    $('stratTabs').innerHTML=STRATS.map(s=>`<button class="navBtn ${s.k===curStrat?'active':''}" data-strat-tab="${esc(s.k)}">${esc(s.k)}</button>`).join('');
    const f=fullStats(trades.filter(t=>t.strategy===curStrat));
    setText('stratTitle',curStrat);$('stratStats').innerHTML=statCards(f);drawChart($('stratChart'),f.rows);setText('stratEq',money(f.net));valueClass('stratEq',f.net);
    groupBox('bySession',f.rows,t=>t.session||'Tanpa session');groupBox('byDay',f.rows,t=>['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'][new Date(t.trade_date).getDay()]);groupBox('bySide',f.rows,t=>t.side||'—');
    $('stratTrades').innerHTML=tradeRows(f.rows.slice().reverse().slice(0,30));
  }
  function renderJournal(){
    const q=($('search')?.value||'').toLowerCase(),sf=$('jStrat')?.value||'';
    const rows=trades.slice().reverse().filter(t=>(!sf||t.strategy===sf)&&`${t.symbol||''} ${t.strategy||''} ${t.session||''} ${t.notes||''}`.toLowerCase().includes(q));
    setText('jCount',`${rows.length} trade`);$('journalList').innerHTML=tradeRows(rows);
  }
  function renderCalendar(){
    const cur=window.__cal||(window.__cal=new Date()),y=cur.getFullYear(),m=cur.getMonth(),first=new Date(y,m,1).getDay(),days=new Date(y,m+1,0).getDate(),pl={};
    trades.forEach(t=>{const k=dayKey(t.trade_date);if(k)pl[k]=(pl[k]||0)+Number(t.pl||0)});
    setText('monthTitle',new Date(y,m,1).toLocaleDateString('id-ID',{month:'long',year:'numeric'}));
    let h=['Min','Sen','Sel','Rab','Kam','Jum','Sab'].map(x=>`<div class="calHead">${x}</div>`).join(''),tot=0;
    for(let i=0;i<first;i++)h+='<div></div>';
    for(let d=1;d<=days;d++){const k=`${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`,v=pl[k]||0;tot+=v;h+=`<div class="calDay ${v>0?'calWin':v<0?'calLoss':''} ${k===dayKey(new Date())?'calToday':''}"><b>${d}</b><small>${v?money(v):'—'}</small></div>`}
    $('calendarGrid').innerHTML=h;setText('monthSum',money(tot));valueClass('monthSum',tot);
  }
  function renderAll(){renderGlobal();renderStrategies();renderJournal();renderAccounts();renderPayouts();renderCertificates();renderCalendar();fillAccountSelects();}
  function openPage(id){
    document.querySelectorAll('.page').forEach(p=>p.classList.add('hidden'));
    document.querySelectorAll('#nav .navBtn').forEach(b=>b.classList.toggle('active',b.dataset.page===id));
    $(id)?.classList.remove('hidden');
    ({global:renderGlobal,strategies:renderStrategies,journal:renderJournal,accounts:renderAccounts,payouts:renderPayouts,certificates:renderCertificates,calendar:renderCalendar})[id]?.();
    window.scrollTo({top:0,behavior:'smooth'});
  }
  function openTrade(id,strat){
    editingTrade=id||null;$('tradeForm').reset();fillAccountSelects();const t=id?trades.find(x=>x.id===id):null,sel=$('tStrategy');
    setText('tradeTitle',t?'Edit Trade':'Tambah Trade');
    if(t){if(t.strategy&&![...sel.options].some(o=>o.value===t.strategy))sel.add(new Option(t.strategy,t.strategy));
      $('tAccount').value=t.account_id||'';$('tDate').value=dayKey(t.trade_date)||'';sel.value=t.strategy||'Lainnya';$('tSymbol').value=t.symbol||'';$('tSide').value=t.side||'BUY';$('tEntry').value=t.entry??'';$('tExit').value=t.exit??'';$('tRisk').value=t.risk??'';$('tPL').value=t.pl??'';$('tTF').value=t.timeframe||'';$('tSession').value=t.session||'';$('tNotes').value=t.notes||'';}
    else{$('tDate').value=dayKey(new Date());sel.value=strat||STRATS[0].k;$('tSymbol').value=(STRATS.find(x=>x.k===sel.value)||{}).sym||'';}
    msg('tradeMsg','');show('tradeModal',true);
  }
  async function saveTrade(e){
    e.preventDefault();if(!user)return msg('tradeMsg','Login admin diperlukan.');msg('tradeMsg','Menyimpan...');
    const old=editingTrade?trades.find(x=>x.id===editingTrade):null,dv=$('tDate').value;
    const row={account_id:$('tAccount').value||null,trade_date:dv?new Date(dv+'T12:00:00').toISOString():(old?.trade_date||new Date().toISOString()),symbol:$('tSymbol').value.trim().toUpperCase(),side:$('tSide').value,entry:num('tEntry'),exit:num('tExit'),risk:num('tRisk'),pl:num('tPL'),strategy:$('tStrategy').value,timeframe:$('tTF').value.trim(),session:$('tSession').value.trim(),notes:$('tNotes').value.trim()};
    const q=editingTrade?sb.from('trades').update(row).eq('id',editingTrade).eq('user_id',user.id):sb.from('trades').insert({...row,user_id:user.id});
    const {error}=await q;if(error){msg('tradeMsg',error.message);return}
    editingTrade=null;$('tradeForm').reset();show('tradeModal',false);await loadAll(true);
  }

  function bindUI(){
    $('loginOpen')?.addEventListener('click',()=>{show('loginModal',true);$('email')?.focus()});$('logout')?.addEventListener('click',()=>sb.auth.signOut());
    $('loginForm')?.addEventListener('submit',async e=>{e.preventDefault();msg('loginMsg','Login...');const {error}=await sb.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});if(error)msg('loginMsg',error.message);else show('loginModal',false)});
    document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>show(b.dataset.close,false)));
    document.querySelectorAll('#nav .navBtn').forEach(b=>b.addEventListener('click',()=>openPage(b.dataset.page)));
    $('search')?.addEventListener('input',renderJournal);$('jStrat')?.addEventListener('change',renderJournal);$('export')?.addEventListener('click',exportCSV);
    ['quickTrade','journalAdd','stratAdd'].forEach(id=>$(id)?.addEventListener('click',()=>openTrade(null,id==='stratAdd'?curStrat:null)));
    $('tStrategy')?.addEventListener('change',()=>{const s=STRATS.find(x=>x.k===$('tStrategy').value);if(s)$('tSymbol').value=s.sym});
    $('tradeForm')?.addEventListener('submit',saveTrade);$('addAccount')?.addEventListener('click',()=>{editingAccount=null;$('accountForm').reset();show('accountModal',true)});$('accountForm')?.addEventListener('submit',saveAccount);$('addPayout')?.addEventListener('click',()=>{fillAccountSelects();show('payoutModal',true)});$('payoutForm')?.addEventListener('submit',savePayout);
    document.querySelectorAll('.addCertBtn').forEach(b=>b.addEventListener('click',()=>{fillAccountSelects();$('certForm')?.reset();msg('certMsg','');show('certModal',true)}));$('certForm')?.addEventListener('submit',saveCertificate);
    const mv=n=>{const c=window.__cal||(window.__cal=new Date());c.setMonth(c.getMonth()+n);renderCalendar()};
    $('prevMonth')?.addEventListener('click',()=>mv(-1));$('nextMonth')?.addEventListener('click',()=>mv(1));$('todayMonth')?.addEventListener('click',()=>{window.__cal=new Date();renderCalendar()});
    document.addEventListener('click',e=>{const g=s=>e.target.closest(s);let x;
      if(x=g('[data-delete-trade]'))deleteTrade(x.dataset.deleteTrade);if(x=g('[data-edit-trade]'))openTrade(x.dataset.editTrade);
      if(x=g('[data-edit-account]'))editAccount(x.dataset.editAccount);if(x=g('[data-delete-account]'))removeAccount(x.dataset.deleteAccount);if(x=g('[data-delete-cert]'))deleteCertificate(x.dataset.deleteCert);
      if(x=g('[data-strat-tab]')){curStrat=x.dataset.stratTab;renderStrategies()}
      if(x=g('[data-strat]')){curStrat=x.dataset.strat;openPage('strategies')}});
    document.addEventListener('change',e=>{const s=e.target.closest('[data-status-select]');if(s)setAccountStatus(s.dataset.statusSelect,s.value)});
  }
  document.addEventListener('DOMContentLoaded',init);
})();
