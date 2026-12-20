(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const money = n => `${Number(n||0)<0?'-':''}$${Math.abs(Number(n)||0).toFixed(2)}`;
  const esc = v => String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  // Profit Factor: gross profit / gross loss. Avoid recursive self-calls.
  const pfT=s=>s.gl>0?(s.gp/s.gl).toFixed(2):(s.gp>0?'∞':'0.00');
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
  let sb=null, ownerId=null, ideas=[], trades=[], accounts=[], payouts=[], certificates=[], editingAccount=null, publicOwnerErr=null, loadErrs=[];
  const CERT_BUCKET='certificates';
  function show(id,on=true){ const el=$(id); if(el) el.classList.toggle('hidden',!on); }
  function msg(id,text){ if($(id)) $(id).textContent=text||''; }
  function valueClass(id,val){const e=$(id);if(!e)return;e.classList.remove('positive','negative');if(Number(val)>0)e.classList.add('positive');if(Number(val)<0)e.classList.add('negative');}
  function setStatus(text){const b=$('statusBar');if(!b)return;if(text){b.textContent=text;b.classList.remove('hidden')}else b.classList.add('hidden');}
  function fail(text){console.error(text);show('loader',false);setStatus(text);}

  async function init(){
    bindUI();
    sb=await connectSupabase();
    if(!sb){ console.error('Supabase belum terhubung. Periksa config.js, koneksi internet, serta tabel/RLS di Supabase.');fail('Portal belum terhubung ke database. Coba muat ulang halaman.'); return; }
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
      const empty=!ideas.length&&!trades.length&&!accounts.length&&!payouts.length;
      if(!ownerId)console.error('View Only: portal_public_owner',publicOwnerErr||'tidak ada baris owner');
      setStatus(!ownerId?'View Only belum aktif: owner publik belum diatur atau belum bisa dibaca (lihat console).':loadErrs.length?'Sebagian data publik tidak bisa dimuat ('+[...new Set(loadErrs)].join(', ')+'). Periksa policy SELECT untuk anon.':empty?'View Only aktif, tetapi data kosong. Periksa policy SELECT untuk anon atau isi jurnal.':'View Only — data publik aktif.');
    }
    updateAdminUI();
  }

  async function resolvePublicOwner(){
    ownerId=null;publicOwnerErr=null;
    try{
      const {data,error}=await sb.from('portal_public_owner').select('owner_id').eq('id',true).maybeSingle();
      if(error) throw error;
      ownerId=data?.owner_id||null;
    }catch(e){ publicOwnerErr=e; console.warn(e); }
    if(!ownerId&&window.INZAKI_PUBLIC_OWNER_ID)ownerId=String(window.INZAKI_PUBLIC_OWNER_ID);
  }

  async function loadAll(isAdmin){
    ideas=[];trades=[];accounts=[];payouts=[];certificates=[];loadErrs=[];
    show('loader',true);
    try{
      if(!ownerId){renderAll();return;}
      await Promise.all([loadTrades(),loadAccounts(),loadPayouts(),loadCertificates(),loadIdeas(),loadEaTrades()]);
      renderAll();
    }finally{show('loader',false)}
  }
  async function loadCertificates(){
    const {data,error}=await sb.from('payout_certificates').select('*').eq('user_id',ownerId).order('cert_date',{ascending:false});
    if(error){loadErrs.push('payout_certificates');console.warn('certificates',error);certificates=[];if(user)setStatus('Gagal memuat sertifikat: '+error.message);return} certificates=data||[];
  }
  async function loadTrades(){
    const {data,error}=await sb.from('trades').select('*').eq('user_id',ownerId).order('trade_date',{ascending:true});
    if(error){loadErrs.push('trades');console.error('trades',error);fail(user?'Gagal membaca trades: '+error.message:'Data portal belum bisa dimuat. Coba muat ulang halaman.');return} trades=data||[];
  }
  async function loadAccounts(){
    const {data,error}=await sb.from('prop_accounts').select('*').eq('user_id',ownerId).order('created_at',{ascending:false});
    if(error){loadErrs.push('prop_accounts');console.warn('accounts',error);return} accounts=data||[];
  }
  async function loadPayouts(){
    const {data,error}=await sb.from('payouts').select('*').eq('user_id',ownerId).order('payout_date',{ascending:false});
    if(error){loadErrs.push('payouts');console.warn('payouts',error);return} payouts=data||[];
  }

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
  function canonicalStatus(status){const v=String(status||'').toLowerCase();if(v.includes('fail')||v.includes('gagal'))return'Fail';if(v.includes('closed')||v.includes('tutup'))return'Closed';if(v.includes('funded')||v.includes('payout')||v.includes('pass')||v.includes('lulus')||v.includes('live'))return'Funded';if(/(fase|phase|step|stage|challenge)\s*2/.test(v))return'Fase 2';return'Fase 1';}
  function findLinkedAccount(mt5){const k=String(mt5??'').trim();if(!k)return null;return accounts.find(x=>String(x.mt5_account||'').trim()===k)||null;}
  function propfirmStats(){
    let total=accounts.length,active=0,pass=0,fail=0,closed=0;
    accounts.forEach(a=>{const c=accountCategory(a.status);if(c==='pass')pass++;else if(c==='fail')fail++;else if(c==='closed')closed++;else active++;});
    return{total,active,pass,fail,closed};
  }
  function renderPropfirmStats(){
    const s=propfirmStats();
    setText('gpTotal',s.total);setText('gpLive',accounts.filter(x=>!isArch(x)).length);setText('gpPass',s.pass);setText('gpFail',s.fail);
  }
  async function setAccountStatus(id,status){
    if(!user||!id)return;
    const {error}=await sb.from('prop_accounts').update({status}).eq('id',id).eq('user_id',user.id);
    if(error){alert(error.message);return}
    await loadAccounts();
    renderAll();
  }
  function stats(rows){
    const vals=rows.map(t=>Number(t.pl)||0), wins=vals.filter(v=>v>0), losses=vals.filter(v=>v<0), gp=wins.reduce((a,v)=>a+v,0), gl=Math.abs(losses.reduce((a,v)=>a+v,0));
    let eq=0,peak=0,dd=0;vals.forEach(v=>{eq+=v;peak=Math.max(peak,eq);dd=Math.max(dd,peak-eq)});
    return {n:vals.length,w:wins.length,l:losses.length,gp,gl,wr:vals.length?wins.length/vals.length*100:0,pf:gl?gp/gl:0,net:eq,dd,avgW:wins.length?gp/wins.length:0,avgL:losses.length?gl/losses.length:0,exp:vals.length?eq/vals.length:0};
  }
  function setText(id,v){if($(id))$(id).textContent=v}
  const fmtShort=v=>{const a=Math.abs(v);return a>=1000?(v/1000).toFixed(1)+'k':a<10?v.toFixed(1):v.toFixed(0)};
  function drawChart(c,rows,fmt,hi){
    if(!c)return;fmt=fmt||(v=>v.toFixed(2));
    const dpr=devicePixelRatio||1,w=c.clientWidth||600,h=c.clientHeight||250;
    if(c.width!==Math.round(w*dpr)||c.height!==Math.round(h*dpr)){c.width=w*dpr;c.height=h*dpr}
    const x=c.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);
    c._st={rows,fmt};
    if(!c._bound){c._bound=1;
      const mv=e=>{const st=c._st,g=c._geo;if(!st||!g)return;const r=c.getBoundingClientRect();const i=Math.max(0,Math.min(g.n-1,Math.round((e.clientX-r.left-g.padL)/g.pw*(g.n-1))));drawChart(c,st.rows,st.fmt,i)};
      c.addEventListener('pointermove',mv);c.addEventListener('pointerdown',mv);
      c.addEventListener('pointerleave',()=>{const st=c._st;if(st)drawChart(c,st.rows,st.fmt)});
    }
    if(!rows.length){c._geo=null;x.fillStyle='#93a29a';x.font='13px Inter,system-ui,sans-serif';x.textAlign='center';x.fillText('Belum ada data trade',w/2,h/2);return}
    let eq=0;const pts=[0];rows.forEach(t=>{eq+=Number(t.pl)||0;pts.push(eq)});
    let min=Math.min(...pts,0),max=Math.max(...pts,0);if(min===max){min-=1;max+=1}
    const padL=42,padR=10,padT=12,padB=12,pw=w-padL-padR,ph=h-padT-padB,n=pts.length;
    c._geo={padL,pw,n};
    const X=i=>padL+(n>1?i/(n-1):0)*pw,Y=v=>padT+ph-(v-min)/(max-min)*ph;
    x.lineWidth=1;x.font='10px Inter,system-ui,sans-serif';x.textAlign='right';
    for(let i=0;i<=3;i++){const v=max-(max-min)*i/3,y=Y(v);x.strokeStyle='#141b18';x.beginPath();x.moveTo(padL,y);x.lineTo(w-padR,y);x.stroke();x.fillStyle='#6f7a89';x.fillText(fmtShort(v),padL-6,y+3)}
    const col=eq>=0?'#16D99A':'#f0766b',y0=Y(0);
    if(min<0&&max>0){x.setLineDash([4,4]);x.strokeStyle='#2d3531';x.beginPath();x.moveTo(padL,y0);x.lineTo(w-padR,y0);x.stroke();x.setLineDash([])}
    const gr=x.createLinearGradient(0,padT,0,padT+ph);gr.addColorStop(0,col+'33');gr.addColorStop(1,col+'00');
    x.beginPath();pts.forEach((v,i)=>i?x.lineTo(X(i),Y(v)):x.moveTo(X(i),Y(v)));x.lineTo(X(n-1),y0);x.lineTo(X(0),y0);x.closePath();x.fillStyle=gr;x.fill();
    x.beginPath();pts.forEach((v,i)=>i?x.lineTo(X(i),Y(v)):x.moveTo(X(i),Y(v)));x.strokeStyle=col;x.lineWidth=2.2;x.lineJoin='round';x.stroke();
    if(hi!=null&&hi<n){const px=X(hi),py=Y(pts[hi]);x.strokeStyle='#3f4a45';x.lineWidth=1;x.beginPath();x.moveTo(px,padT);x.lineTo(px,padT+ph);x.stroke();x.fillStyle=col;x.beginPath();x.arc(px,py,4,0,7);x.fill();
      const txt=(hi?'Trade '+hi:'Awal')+'  '+fmt(pts[hi]);x.font='12px Inter,system-ui,sans-serif';const tw=x.measureText(txt).width+16;const bx=Math.max(padL,Math.min(w-padR-tw,px-tw/2));
      x.fillStyle='#080d0b';x.strokeStyle='#2d3531';x.beginPath();if(x.roundRect)x.roundRect(bx,padT,tw,24,6);else x.rect(bx,padT,tw,24);x.fill();x.stroke();x.fillStyle='#e6e9ee';x.textAlign='left';x.fillText(txt,bx+8,padT+16)}
  }

  const pdfIconSvg='<svg width="40" height="40" viewBox="0 0 32 32" fill="none" aria-hidden="true"><rect x="6" y="3" width="20" height="26" rx="2" fill="#141b18" stroke="#ff6f6f" stroke-width="1.4"/><path d="M18 3 L26 11 L18 11 Z" fill="#ff6f6f" opacity=".55"/><text x="16" y="21" text-anchor="middle" font-size="7" font-weight="800" fill="#ff8f8f" font-family="Inter,sans-serif">PDF</text></svg>';
  function renderCertificates(){
    if(!$('certGrid'))return;
    const total=certificates.reduce((s,c)=>s+Number(c.amount||0),0);
    const firms=new Set(certificates.map(c=>(c.firm||'').trim()).filter(Boolean));
    setText('certCount',certificates.length);setText('certTotal',money(total));setText('certFirms',firms.size);
    setText('certLatest',certificates[0]?.cert_date?new Date(certificates[0].cert_date).toLocaleDateString('id-ID'):'—');
    if(!certificates.length){
      $('certGrid').innerHTML=`<div class="emptyState"><svg width="46" height="46" viewBox="0 0 32 32" fill="none" aria-hidden="true"><circle cx="16" cy="12" r="7" stroke="currentColor" stroke-width="1.6" opacity=".5"/><path d="M11 18 L8 27 L16 23 L24 27 L21 18" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" opacity=".5"/></svg><div>Belum ada sertifikat payout${user?'. Klik “+ Sertifikat” untuk menambahkan.':' yang diupload.'}</div></div>`;
      return;
    }
    $('certGrid').innerHTML=certificates.map((c,idx)=>certCardHTML(c,idx)).join('');
  }
  function certCardHTML(c,idx,noDel){
      const a=accounts.find(x=>x.id===c.account_id);
      const isPdf=/pdf/i.test(c.file_type||'')||/\.pdf(\?|$)/i.test(c.file_url||'');
      return `<article class="certCard" style="animation-delay:${Math.min(idx,10)*.04}s">
        <div class="certThumb">${isPdf?pdfIconSvg:`<img src="${esc(c.file_url)}" alt="Sertifikat payout" loading="lazy">`}<span class="certBadge"> Verified</span></div>
        <div class="certBody">
          <div class="certTop"><b class="positive">${money(c.amount)}</b><span class="tag">${esc(c.firm||a?.firm||'—')}</span></div>
          <small>${esc(a?a.firm+' — '+a.account_name:'Tanpa akun')}</small>
          <small class="muted">${c.cert_date?new Date(c.cert_date).toLocaleDateString('id-ID'):'—'}${c.note?' · '+esc(c.note):''}</small>
          <div class="certActions"><a href="${esc(c.file_url)}" target="_blank" rel="noopener" class="secondary">Lihat</a>${user&&!noDel?`<button class="secondary" data-delete-cert="${c.id}">Hapus</button>`:''}</div>
        </div>
      </article>`;
  }
  function certErrText(err){
    const m=String(err?.message||err||'');
    if(/bucket not found/i.test(m))return 'Bucket Storage "certificates" belum dibuat di Supabase. Jalankan SQL setup sertifikat di Supabase SQL Editor.';
    if(/row-level security|violates row|not authorized|permission denied|unauthorized/i.test(m))return 'Ditolak Supabase (policy/RLS). Pastikan sudah login admin dan SQL policy sertifikat sudah dijalankan. Detail: '+m;
    if(/payload too large|exceeded the maximum|too large/i.test(m))return 'Ukuran file terlalu besar. Gunakan file maksimal 10 MB.';
    if(/payout_certificates|schema cache|column|relation/i.test(m))return 'Tabel payout_certificates belum lengkap di Supabase. Jalankan SQL setup sertifikat. Detail: '+m;
    if(/failed to fetch|networkerror|load failed/i.test(m))return 'Koneksi ke Supabase gagal. Periksa internet lalu coba lagi.';
    return m||'Gagal upload sertifikat.';
  }
  async function compressImage(file){
    if(!/^image\/(jpeg|png|webp)$/i.test(file.type))return file;
    try{
      const bmp=await createImageBitmap(file),max=1920,sc=Math.min(1,max/Math.max(bmp.width,bmp.height));
      if(sc===1&&file.size<800*1024&&/jpeg/i.test(file.type)){bmp.close&&bmp.close();return file}
      const cv=document.createElement('canvas');cv.width=Math.round(bmp.width*sc);cv.height=Math.round(bmp.height*sc);
      const cx=cv.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,cv.width,cv.height);cx.drawImage(bmp,0,0,cv.width,cv.height);bmp.close&&bmp.close();
      const blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',.85));
      if(!blob||blob.size>=file.size)return file;
      return new File([blob],file.name.replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg'});
    }catch(_){return file}
  }
  async function saveCertificate(e){
    e.preventDefault();
    const btn=$('certForm')?.querySelector('button[type=submit]');
    let file=$('cFile').files[0];
    if(!file)return msg('certMsg','Pilih file sertifikat (gambar atau PDF).');
    const okType=/^image\//i.test(file.type)||/pdf/i.test(file.type)||/\.(png|jpe?g|webp|gif|heic|pdf)$/i.test(file.name);
    if(!okType)return msg('certMsg','Format file harus gambar (JPG/PNG/WEBP) atau PDF.');
    if(btn)btn.disabled=true;
    msg('certMsg','Memproses gambar...');
    file=await compressImage(file);
    if(file.size>10*1024*1024){if(btn)btn.disabled=false;return msg('certMsg','Ukuran file maksimal 10 MB.')}
    msg('certMsg','Mengupload sertifikat...');
    let path=null;
    try{
      const {data:sess}=await sb.auth.getSession();
      const uid=sess?.session?.user?.id||user?.id;
      if(!uid)throw new Error('Sesi login habis. Login admin ulang, lalu coba lagi.');
      const ext=(file.name.split('.').pop()||'file').toLowerCase().replace(/[^a-z0-9]/g,'')||'file';
      path=`${uid}/${Date.now()}_${Math.random().toString(36).slice(2,8)}.${ext}`;
      const ct=file.type||(ext==='pdf'?'application/pdf':'application/octet-stream');
      const up=await sb.storage.from(CERT_BUCKET).upload(path,file,{contentType:ct,upsert:false});
      if(up.error)throw up.error;
      const fileUrl=sb.storage.from(CERT_BUCKET).getPublicUrl(path)?.data?.publicUrl;
      if(!fileUrl)throw new Error('Gagal mendapatkan URL publik sertifikat.');
      const acc=accounts.find(x=>x.id===$('cAccount').value);
      const row={user_id:uid,account_id:$('cAccount').value||null,amount:num('cAmount'),cert_date:$('cDate').value||dayKey(new Date()),firm:$('cFirm').value.trim()||acc?.firm||'',file_url:fileUrl,file_path:path,file_type:ct,note:$('cNote').value.trim()};
      const {error}=await sb.from('payout_certificates').insert(row);
      if(error){await sb.storage.from(CERT_BUCKET).remove([path]).catch(()=>{});throw error}
      $('certForm').reset();show('certModal',false);msg('certMsg','');await loadAll(true);
    }catch(err){
      console.error('saveCertificate',err);
      msg('certMsg',certErrText(err));
      $('certMsg')?.scrollIntoView({block:'nearest'});
    }finally{if(btn)btn.disabled=false}
  }
  async function deleteCertificate(id){
    if(!user)return; if(!confirm('Hapus sertifikat ini?'))return;
    const c=certificates.find(x=>x.id===id);
    const {error}=await sb.from('payout_certificates').delete().eq('id',id).eq('user_id',user.id);
    if(error){alert(error.message);return}
    if(c?.file_path)await sb.storage.from(CERT_BUCKET).remove([c.file_path]).catch(()=>{});
    await loadAll(true);
  }
  const PHASES=['Fase 1','Fase 2','Funded'];
  let accView='live';
  const tradesPL=id=>trades.filter(t=>t.account_id===id).reduce((s,t)=>s+Number(t.pl||0),0);
  const hasBal=()=>accounts.some(a=>'current_balance' in a);
  const hasLive=a=>a.live_balance!=null&&a.live_balance!==''&&a.live_equity!=null;
  const liveAge=a=>a.live_updated_at?(Date.now()-new Date(a.live_updated_at).getTime())/1000:Infinity;
  const liveFresh=a=>hasLive(a)&&liveAge(a)<=90;
  const ageText=sec=>sec<60?Math.max(0,Math.round(sec))+' dtk lalu':sec<3600?Math.round(sec/60)+' mnt lalu':sec<86400?Math.round(sec/3600)+' jam lalu':Math.round(sec/86400)+' hari lalu';
  const balOf=a=>hasLive(a)?Number(a.live_balance):(a.current_balance!=null&&a.current_balance!=='')?Number(a.current_balance):Number(a.account_size||0)+tradesPL(a.id);
  const isArch=a=>['Fail','Closed'].includes(canonicalStatus(a.status));
  const paidAcc=id=>payouts.filter(p=>p.account_id===id&&String(p.status).toLowerCase()==='paid').reduce((x,p)=>x+Number(p.amount||0),0);
  function accCard(a){
    const st=canonicalStatus(a.status),size=Number(a.account_size||0),bal=balOf(a),prof=bal-size,fee=Number(a.purchase_fee||0),paid=paidAcc(a.id),net=paid-fee,tgt=size*Number(a.target_pct||0)/100,prog=tgt>0?Math.max(0,Math.min(100,prof/tgt*100)):0,s=stats(trades.filter(t=>t.account_id===a.id)),i=PHASES.indexOf(st),id=esc(a.id),manual=a.current_balance!=null&&a.current_balance!=='';
    const stepper=`<div class="phases">${i>=0?PHASES.map((p,j)=>`<span class="phase ${j===i?'on':j<i?'done':''}">${p}</span>`).join(''):`<span class="phase on">${st}</span>`}</div>`;
    const acts=i>=0?`${st==='Funded'?`<button class="primary" data-pay-acc="${id}"> Payout</button><button class="secondary" data-cert-acc="${id}"> Sertifikat</button>`:`<button class="primary" data-adv="${id}"> Lulus → ${PHASES[i+1]}</button>`}<button class="secondary" data-fail="${id}"> Fail</button><button class="secondary" data-bal="${id}"> Balance</button>`:`<button class="primary" data-react="${id}"> Aktifkan lagi</button>`;
    const tk=dayKey(new Date()),dayPL=trades.filter(t=>t.account_id===a.id&&dayKey(t.trade_date)===tk).reduce((x,t)=>x+Number(t.pl||0),0);
    const lv=hasLive(a),eq=lv?Number(a.live_equity):bal,fl=lv?eq-bal:0,dsE=(lv&&a.live_day_start_equity!=null)?Number(a.live_day_start_equity):null,dPL=dsE!=null?eq-dsE:dayPL;
    const startEq=dsE!=null?dsE:bal-dayPL,base=startEq>0?startEq:size,dlLim=base*Number(a.daily_loss_pct||0)/100,mdLim=size*Number(a.max_dd_pct||0)/100,dlUsed=Math.max(0,-dPL),mdUsed=Math.max(0,size-(lv?Math.min(eq,bal):bal)),pct=size>0?prof/size*100:0;
    const fr=liveFresh(a),liveBadge=lv?`<span class="liveBadge ${fr?'on':'off'}" title="Update terakhir: ${esc(new Date(a.live_updated_at).toLocaleString('id-ID'))}"><i></i>${fr?'LIVE':'OFFLINE'} · ${ageText(liveAge(a))}</span>`:'';
    const liveStrip=lv?`<div class="liveStrip"><div><small>Equity</small><b>${money(eq)}</b></div><div><small>Floating</small><b class="${pn(fl)}">${money(fl)}</b></div><div><small>P/L hari ini</small><b class="${pn(dPL)}">${money(dPL)}</b></div><div><small>Posisi terbuka</small><b>${Number(a.live_positions||0)}</b></div></div>`:'';
    const obj=(t,used,lim,col,ex)=>`<div class="obj"><div class="row"><b>${t}</b><span class="muted">Sisa ${money(Math.max(0,lim-used))}</span></div><div class="muted">${money(used)} dari batas ${money(lim)}${ex||''}</div><div class="bar"><i style="width:${lim>0?Math.min(100,used/lim*100):0}%;background:${used>=lim&&lim>0?'#f0766b':col}"></i></div></div>`;
    return `<article class="panel accountCard"><div class="accountTop"><div><h2>${esc(a.firm)} <span class="muted">#${esc(a.account_name)}</span></h2><small>${money(size)} · ${esc(st)}${a.mt5_account?' · '+esc(disp(a.mt5_account)):''}</small>${liveBadge}</div><span class="status ${accountCategory(a.status)}">${esc(st)}</span></div><div class="kv2"><div><small>Balance${lv?'':manual?' (manual)':''}</small><b>${money(bal)}</b></div><div><small>Profit target (${Number(a.target_pct||0)}%)</small><b>${prog.toFixed(0)}%</b></div><div><small>P&amp;L</small><b class="${pn(prof)}">${money(prof)}</b></div><div><small>Profit %</small><b class="${pn(pct)}">${pct.toFixed(1)}%</b></div></div>${liveStrip}${stepper}<div class="objs">${obj('Max daily loss',dlUsed,dlLim,'#cfd8d3',` · equity awal hari ${money(base)}`)}${obj('Max loss',mdUsed,mdLim,'#cfd8d3')}<div class="obj"><div class="row"><b>Profit target</b><span class="muted">Progress ${prog.toFixed(0)}%</span></div><div class="muted">${money(Math.max(0,prof))} dari ${money(tgt)}</div><div class="bar"><i style="width:${prog}%;background:#16D99A"></i></div></div></div><details class="more" data-did="${id}"><summary>Detail keuangan</summary><div class="metricGrid"><div><small>Size</small><b>${money(size)}</b></div><div><small>Fee</small><b class="negative">${money(-fee)}</b></div><div><small>Payout</small><b class="positive">${money(paid)}</b></div><div><small>Net Cash</small><b class="${pn(net)}">${money(net)}</b></div><div><small>Trade</small><b>${s.n} · ${s.wr.toFixed(0)}% WR</b></div><div><small>Max DD</small><b>${Number(a.max_dd_pct||0)}%</b></div></div></details><div class="tradeAct" style="justify-content:flex-start"><button class="secondary" data-jacc="${id}">Jurnal akun</button></div><div class="accountActions adminOnly">${user?`${acts}<button class="secondary" data-edit-account="${id}">Edit</button><button class="secondary" data-delete-account="${id}">Hapus</button>`:''}</div></article>`;
  }
  function renderAccounts(){
    renderPropfirmStats();
    const arch=accounts.filter(isArch),live=accounts.filter(a=>!isArch(a));
    setText('accTabLive',`Berjalan (${live.length})`);setText('accTabArch',`Arsip Fail/Closed (${arch.length})`);
    $('accTabLive').classList.toggle('active',accView==='live');$('accTabArch').classList.toggle('active',accView==='arch');
    const fs=$('accFirm');if(fs){const old=fs.value,firms=[...new Set(accounts.map(a=>a.firm).filter(Boolean))].sort();fs.innerHTML='<option value="">Semua firm</option>'+firms.map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join('');if(firms.includes(old))fs.value=old}
    let list=(accView==='live'?live:arch).slice();
    if($('accFirm')?.value)list=list.filter(a=>a.firm===$('accFirm').value);
    if($('accPhase')?.value)list=list.filter(a=>canonicalStatus(a.status)===$('accPhase').value);
    const so=$('accSort')?.value||'new';
    if(so==='bal')list.sort((a,b)=>balOf(b)-balOf(a));else if(so==='pl')list.sort((a,b)=>(balOf(b)-Number(b.account_size||0))-(balOf(a)-Number(a.account_size||0)));else list.sort((a,b)=>new Date(b.start_date||b.created_at||0)-new Date(a.start_date||a.created_at||0));
    $('accountsList').innerHTML=list.map(accCard).join('')||`<div class="panel"><b>${accView==='live'?'Belum ada akun berjalan.':'Arsip kosong.'}</b><p class="muted">${accView==='live'?'Login admin untuk menambahkan akun.':'Akun Fail/Closed tersimpan di sini.'}</p></div>`;
    updateAdminUI();
  }
  async function advanceAccount(id){const a=accounts.find(x=>x.id===id);if(!a)return;const i=PHASES.indexOf(canonicalStatus(a.status));if(i<0||i>=PHASES.length-1)return;if(!confirm(`Tandai ${a.account_name} LULUS ke ${PHASES[i+1]}?`))return;await setAccountStatus(id,PHASES[i+1])}
  async function failAccount(id){const a=accounts.find(x=>x.id===id);if(!a)return;if(!confirm(`Tandai ${a.account_name} FAIL? Akun dipindah ke Arsip (data & biaya tetap tercatat).`))return;await setAccountStatus(id,'Fail')}
  async function reactivateAccount(id){if(!confirm('Aktifkan lagi akun ini sebagai Fase 1? (Bisa diubah lewat Edit)'))return;await setAccountStatus(id,'Fase 1')}
  async function setBalance(id){
    const a=accounts.find(x=>x.id===id);if(!a||!user)return;
    if(!hasBal())return alert('Kolom current_balance belum ada. Jalankan di Supabase SQL Editor:\nalter table prop_accounts add column if not exists current_balance numeric;');
    const v=prompt('Balance saat ini ($).\nKosongkan = otomatis (size + P/L trade akun ini):',a.current_balance??'');if(v===null)return;
    const val=v.trim()===''?null:Number(v);if(val!==null&&!Number.isFinite(val))return alert('Angka tidak valid');
    const {error}=await sb.from('prop_accounts').update({current_balance:val}).eq('id',id).eq('user_id',user.id);if(error){alert(error.message);return}
    await loadAccounts();renderAll();
  }
  function renderPayouts(){$('payoutList').innerHTML=payouts.map(p=>{const a=accounts.find(x=>x.id===p.account_id);return `<div class="trade"><div><b>${money(p.amount)}</b><span class="tag">${esc(p.status)}</span></div><small>${esc(a?.firm||'')} — ${esc(a?.account_name||'')} · ${esc(p.payout_date||'')}</small><small>${esc(p.note||'')}</small></div>`}).join('')||'<p class="muted">Belum ada payout.</p>'}
  async function saveAccount(e){e.preventDefault();if(!user)return msg('accountMsg','Login admin diperlukan.');msg('accountMsg','Menyimpan...');const row={firm:$('aFirm').value.trim(),account_name:$('aName').value.trim(),mt5_account:$('aMt5').value.trim()||null,account_size:num('aSize'),purchase_fee:num('aFee'),status:$('aStatus').value,target_pct:num('aTarget'),max_dd_pct:num('aDD'),daily_loss_pct:num('aDaily'),consistency_pct:num('aCons'),start_date:$('aStart').value||null,notes:$('aNotes').value.trim()};if(hasBal())row.current_balance=$('aBal').value===''?null:num('aBal');let q=editingAccount?sb.from('prop_accounts').update(row).eq('id',editingAccount).eq('user_id',user.id):sb.from('prop_accounts').insert({...row,user_id:user.id});const {error}=await q;if(error){msg('accountMsg',error.message);return}editingAccount=null;$('accountForm').reset();show('accountModal',false);await loadAll(true)}
  async function savePayout(e){e.preventDefault();if(!user)return msg('payoutMsg','Login admin diperlukan.');msg('payoutMsg','Menyimpan...');const row={user_id:user.id,account_id:$('pAccount').value,amount:num('pAmount'),payout_date:$('pDate').value,status:$('pStatus').value,note:$('pNote').value.trim()};const {error}=await sb.from('payouts').insert(row);if(error){msg('payoutMsg',error.message);return}$('payoutForm').reset();show('payoutModal',false);await loadAll(true)}
  const num=id=>{const n=parseFloat($(id)?.value);return Number.isFinite(n)?n:0};

  async function deleteTrade(id){if(!user)return; if(!confirm('Hapus trade ini?'))return;const {error}=await sb.from('trades').delete().eq('id',id).eq('user_id',user.id);if(error)alert(error.message);else await loadAll(true)}
  async function editAccount(id){const a=accounts.find(x=>x.id===id);if(!a)return;editingAccount=id;$('aFirm').value=a.firm||'';$('aName').value=a.account_name||'';$('aMt5').value=a.mt5_account||'';$('aSize').value=a.account_size??'';$('aFee').value=a.purchase_fee??0;$('aStatus').value=canonicalStatus(a.status);$('aBal').value=a.current_balance??'';$('aTarget').value=a.target_pct??6;$('aDD').value=a.max_dd_pct??4;$('aDaily').value=a.daily_loss_pct??2;$('aCons').value=a.consistency_pct??20;$('aStart').value=a.start_date||'';$('aNotes').value=a.notes||'';show('accountModal',true)}
  async function removeAccount(id){if(!confirm('Hapus akun ini? Data trade tidak ikut dihapus.'))return;const {error}=await sb.from('prop_accounts').delete().eq('id',id).eq('user_id',user.id);if(error)alert(error.message);else await loadAll(true)}

  function exportCSV(){const headers=['trade_date','symbol','side','entry','exit','risk','pl','strategy','timeframe','session','notes'];const numCols=['entry','exit','risk','pl'],cell=(h,v)=>{let s=String(v??'');if(!numCols.includes(h)&&/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};const rows=trades.map(t=>headers.map(h=>cell(h,t[h])).join(','));const blob=new Blob(['\ufeff'+[headers.join(','),...rows].join('\n')],{type:'text/csv;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='inzakitrade-journal.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500)}


  const STRATS=[{k:'BFVG XAUUSD',sym:'XAUUSD'},{k:'BFVG NASDAQ',sym:'NAS100'},{k:'Break Asian EURUSD',sym:'EURUSD'}];
  let curStrat=STRATS[0].k,tMode='new',tEditId=null,pendJacc;
  const pairIn=()=>String($('tPair')?.value||'').trim().toUpperCase().replace(/[^A-Z0-9]/g,'');
  const togglePair=()=>$('tPair')?.classList.toggle('hidden',$('tStrategy').value!=='Lainnya');
  const stratName=()=>{const v=$('tStrategy').value,p=pairIn();return v==='Lainnya'&&p?'Lainnya '+p:v};
  const dayKey=t=>{const d=new Date(t);return isNaN(d)?null:`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
  const pn=x=>x>0?'positive':x<0?'negative':'';
  const fmtR=x=>`${x>0?'+':''}${(Number(x)||0).toFixed(2)}R`;
  const rOf=t=>Number(t.r_result)||0,plOf=t=>Number(t.pl)||0;
  async function loadIdeas(){
    const {data,error}=await sb.from('strategy_trades').select('*').eq('user_id',ownerId).order('trade_date',{ascending:true});
    if(error){ideas=[];loadErrs.push('strategy_trades');console.warn(error);setStatus(user?'Jurnal strategi belum siap: jalankan supabase_setup.sql di Supabase. ('+error.message+')':'Jurnal strategi belum tersedia.');return}
    ideas=data||[];
  }
  function fullStats(rows,get){
    const r=rows.slice().sort((a,b)=>new Date(a.trade_date)-new Date(b.trade_date)),v=r.map(get),ser=v.map(x=>({pl:x})),s=stats(ser);
    let cw=0,cl=0,mw=0,ml=0;v.forEach(x=>{if(x>0){cw++;cl=0}else if(x<0){cl++;cw=0}else{cw=0;cl=0}mw=Math.max(mw,cw);ml=Math.max(ml,cl)});
    const days=new Map();r.forEach((t,i)=>{const k=dayKey(t.trade_date);if(k)days.set(k,(days.get(k)||0)+v[i])});const dv=[...days.values()];
    return {...s,rows:r,ser,best:v.length?Math.max(...v):0,worst:v.length?Math.min(...v):0,mw,ml,bestDay:dv.length?Math.max(...dv):0,worstDay:dv.length?Math.min(...dv):0,days:dv.length,be:v.filter(x=>x===0).length};
  }
  function gauge(title,pct,cTop,cVal,cCls,l1,l2,l3){
    const has=pct!=null,p=has?Math.max(0,Math.min(100,pct)):0;
    return `<div class="panel gauge"><b class="gTitle">${title}</b><svg viewBox="0 0 160 96" role="img" aria-label="${title}"><path d="M20 84 A60 60 0 0 1 140 84" fill="none" stroke="${has?'#f0766b':'#202522'}" stroke-width="12" pathLength="100"/>${p>0?`<path class="gArc" d="M20 84 A60 60 0 0 1 140 84" fill="none" stroke="#16D99A" stroke-width="12" pathLength="100" style="--p:${p.toFixed(1)}"/>`:''}<text x="80" y="58" text-anchor="middle" class="gSub">${cTop}</text></svg><div class="gVal ${cCls||''}">${cVal}</div><div class="gFoot"><span>${l1}</span><span>${l2}</span><span>${l3}</span></div></div>`;
  }
  function statCards(s,f){
    const c=(l,v,cl,ic)=>`<div class="card mini"><small>${ic?`<i class="ti ti-${ic}" aria-hidden="true"></i> `:''}${l}</small><strong class="${cl||''}">${v}</strong></div>`;
    const has=s.n>0;
    const sideS=re=>{const p=[];(s.rows||[]).forEach((t,i)=>{if(re.test(String(t.side||'')))p.push({pl:s.ser[i].pl})});return stats(p)};
    const lg=sideS(/buy|long/i),sh=sideS(/sell|short/i);
    const g=`<div class="gaugeGrid">${gauge('Long',lg.n?lg.wr:null,'Profit',f(lg.net),pn(lg.net),`Win ${lg.w}`,`WR ${lg.wr.toFixed(0)}%`,`Loss ${lg.l}`)}${gauge('Profitabilitas',has?s.wr:null,'Total trade',s.n,'',`Win ${has?s.wr.toFixed(1):'0.0'}%`,`PF ${pfT(s)}`,`Loss ${has?(100-s.wr).toFixed(1):'0.0'}%`)}${gauge('Short',sh.n?sh.wr:null,'Profit',f(sh.net),pn(sh.net),`Win ${sh.w}`,`WR ${sh.wr.toFixed(0)}%`,`Loss ${sh.l}`)}</div>`;
    const key=`<div class="cards four">${c('Average win',f(s.avgW),'positive','trending-up')}${c('Win ratio',s.wr.toFixed(1)+'%','','target')}${c('Average loss',f(-s.avgL),'negative','trending-down')}${c('Profit factor',pfT(s),'','chart-bar')}</div>`;
    const more=`<details class="more"><summary>Statistik lengkap</summary><div class="cards six">${c('Total Trade',s.n)}${c('Win Rate',s.wr.toFixed(1)+'%')}${c('Net',f(s.net),pn(s.net))}${c('Profit Factor',pfT(s))}${c('Expectancy',f(s.exp),pn(s.exp))}${c('Max Drawdown',f(-s.dd),s.dd?'negative':'')}</div><div class="cards six">${c('Win / Loss / BE',`${s.w} / ${s.l} / ${s.be}`)}${c('Avg Win',f(s.avgW),'positive')}${c('Avg Loss',f(-s.avgL),'negative')}${c('Best',f(s.best),'positive')}${c('Worst',f(s.worst),'negative')}${c('Hari Trading',s.days)}</div><div class="cards four">${c('Win Streak',s.mw)}${c('Loss Streak',s.ml)}${c('Best Day',f(s.bestDay),'positive')}${c('Worst Day',f(s.worstDay),'negative')}</div></details>`;
    return g+key+more;
  }
  const actBtns=(ed,del)=>user?`<div class="tradeAct"><button class="secondary" data-${ed}>Edit</button><button class="secondary" data-${del}>Hapus</button></div>`:'';
  const ideaRows=l=>l.map(t=>{const n=trades.filter(x=>x.idea_id===t.id).length;return `<div class="trade"><div><span class="tag">${esc(t.side||'—')}</span> <span class="tag">${esc(t.strategy)}</span><small>${new Date(t.trade_date).toLocaleDateString('id-ID')} · ${esc(t.session||'')} ${esc(t.timeframe||'')}${n?` · ${n} akun`:''}</small></div><div><b class="${pn(rOf(t))}">${fmtR(rOf(t))}</b></div>${t.notes?`<small class="muted"> ${esc(t.notes)}</small>`:''}${actBtns('edit-idea="'+esc(t.id)+'"','delete-idea="'+esc(t.id)+'"')}${user?`<select class="moveSel" data-move-idea="${esc(t.id)}" aria-label="Pindah strategi"><option value="">Pindah ke strategi…</option>${STRATS.filter(s=>s.k!==t.strategy).map(s=>`<option>${esc(s.k)}</option>`).join('')}</select>`:''}</div>`}).join('')||'<p class="muted">Belum ada ide trade.</p>';
  const tradeRows=l=>l.map(t=>{const a=accounts.find(x=>x.id===t.account_id);return `<div class="trade"><div><b>${esc(a?a.firm+' — '+a.account_name:'Tanpa akun')}</b> <span class="tag">${esc(t.side||'—')}</span> <span class="tag">${esc(t.strategy||'—')}</span><small>${new Date(t.trade_date).toLocaleDateString('id-ID')} · ${esc(t.session||'')}${Number(t.risk)>0?` · risk ${money(t.risk)} (${(plOf(t)/Number(t.risk)).toFixed(2)}R)`:''}</small></div><div><b class="${pn(plOf(t))}">${money(t.pl)}</b></div>${t.notes?`<small class="muted"> ${esc(t.notes)}</small>`:''}${actBtns('edit-acc="'+esc(t.id)+'"','delete-trade="'+esc(t.id)+'"')}</div>`}).join('')||'<p class="muted">Belum ada entri.</p>';
  function groupBox(id,rows,fn,get,f){const m={};rows.forEach(t=>{const k=fn(t),v=get(t);(m[k]=m[k]||{n:0,w:0,s:0});m[k].n++;m[k].s+=v;if(v>0)m[k].w++});$(id).innerHTML=Object.entries(m).sort((a,b)=>b[1].s-a[1].s).map(([k,v])=>`<div class="trade"><div><b>${esc(k)}</b></div><small>${v.n} trade · ${(v.w/v.n*100).toFixed(0)}% WR · <b class="${pn(v.s)}">${f(v.s)}</b></small></div>`).join('')||'<p class="muted">Belum ada data.</p>'}
  function fillAccountSelects(){const o=accounts.map(a=>`<option value="${esc(a.id)}">${esc(a.firm)} — ${esc(a.account_name)}</option>`).join('');['pAccount','cAccount'].forEach(id=>{const s=$(id);if(!s)return;const old=s.value;s.innerHTML='<option value="">Pilih akun</option>'+o;if([...s.options].some(x=>x.value===old))s.value=old})}

  let period='all';
  const inP=r=>period==='all'?r:r.filter(t=>Date.now()-new Date(t.trade_date).getTime()<=Number(period)*864e5);
  function renderGlobal(){
    const I=inP(ideas),T=inP(trades),fs=fullStats(I,rOf),fa=fullStats(T,plOf),names=STRATS.map(s=>s.k),DAYS=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
    document.querySelectorAll('[data-period]').forEach(b=>b.classList.toggle('active',b.dataset.period===period));
    $('gStatsS').innerHTML=statCards(fs,fmtR);drawChart($('equity'),fs.ser,fmtR);setText('equityLabel',fmtR(fs.net));valueClass('equityLabel',fs.net);
    $('stratTable').innerHTML=[...names,'Strategi Lain'].map(k=>{const o=k==='Strategi Lain',r=I.filter(t=>o?!names.includes(t.strategy):t.strategy===k);if(o&&!r.length)return'';const s=fullStats(r,rOf);return `<tr class="clickRow" data-strat="${o?OTHER:esc(k)}"><td><b>${esc(k)}</b>${s.n<10?' <span class="tag">sampel kecil</span>':''}</td><td>${s.n}</td><td>${s.wr.toFixed(1)}%</td><td class="${pn(s.net)}">${fmtR(s.net)}</td><td>${pfT(s)}</td><td>${fmtR(s.exp)}</td><td class="negative">${fmtR(-s.dd)}</td></tr>`}).join('')+`<tr class="clickRow" data-strat="${GLOBAL}"><td><b>Total Global</b></td><td>${fs.n}</td><td>${fs.wr.toFixed(1)}%</td><td class="${pn(fs.net)}">${fmtR(fs.net)}</td><td>${pfT(fs)}</td><td>${fmtR(fs.exp)}</td><td class="negative">${fmtR(-fs.dd)}</td></tr>`;
    $('gStatsA').innerHTML=statCards(fa,money);drawChart($('equityAcc'),fa.ser,money);setText('equityAccLabel',money(fa.net));valueClass('equityAccLabel',fa.net);
    groupBox('gBySession',fs.rows,t=>t.session||'Tanpa session',rOf,fmtR);groupBox('gByDay',fs.rows,t=>DAYS[new Date(t.trade_date).getDay()],rOf,fmtR);groupBox('gByHour',fs.rows,t=>String(new Date(t.trade_date).getHours()).padStart(2,'0')+':00',rOf,fmtR);
    renderHome(fs);renderKey(fs);
  }
  function renderKey(fs){
    const Q=window.INZAKI_QUANT;if(!Q||!$('gKeyKpi'))return;
    const rs=fs.ser.map(x=>x.pl),S=Q.stats(rs),has=S.n>0,d=Q.dash(),pc=v=>(v*100).toFixed(1)+'%',pf=isFinite(S.pf)?S.pf.toFixed(2):'∞';
    let eq=0,pk=0;rs.forEach(v=>{eq+=v;pk=Math.max(pk,eq)});const curDD=pk-eq,roll=Q.roll(rs,20);
    const paid=payouts.filter(p=>String(p.status).toLowerCase()==='paid'),paidSum=paid.reduce((s,p)=>s+Number(p.amount||0),0),withPay=accounts.filter(a=>paidAcc(a.id)>0).length,avgPay=withPay?paidSum/withPay:0,avgFee=accounts.length?accounts.reduce((s,x)=>s+Number(x.purchase_fee||0),0)/accounts.length:0;
    const ps=propfirmStats(),dn=ps.pass+ps.fail,actual=dn?ps.pass/dn:null,be=avgPay>0?avgFee/avgPay:null,pP=d.sim.total,ev=avgPay>0?pP*avgPay-avgFee:null;
    const n2=accounts.filter(a=>['Fase 2','Funded'].includes(canonicalStatus(a.status))||paidAcc(a.id)>0).length;
    const c=(l,v,sub,cl)=>`<div class="card mini"><small>${l}</small><strong class="${cl||''}">${v}</strong><small class="muted">${sub||''}</small></div>`;
    const weak=roll!=null&&has&&roll<S.expCI[0];
    $('gKeyKpi').innerHTML=[
      c('Expectancy / trade',has?fmtR(S.exp):'-',has?`CI95 ${fmtR(S.expCI[0])} … ${fmtR(S.expCI[1])}`:'',has?(S.expCI[0]>0?'positive':S.exp<0?'negative':''):''),
      c('Win rate',has?pc(S.wr):'-',has?`CI95 ${pc(S.ci[0])}–${pc(S.ci[1])} · n=${S.n}`:''),
      c('Profit factor',has?pf:'-',has?`SQN ${S.sqn.toFixed(2)} · payoff ${S.b.toFixed(2)}x`:''),
      c('Peluang lulus (model)',has?pc(pP):'-',d.band?`90%: ${pc(d.band.lo)}–${pc(d.band.hi)} · ${Q.defaults.risk}% risiko`:'butuh lebih banyak hari','positive'),
      c('EV per akun (model)',ev==null?'-':money(ev),be!=null?`impas ${pc(be)} · aktual ${actual==null?'-':pc(actual)}`:'belum ada payout',ev==null?'':pn(ev)),
      c('Drawdown R',has?fmtR(-curDD):'-',has?`maks ${fmtR(-S.dd)}`:'',curDD>0?'negative':''),
      c('Edge 20 trade terakhir',roll==null?'-':fmtR(roll),roll==null?'butuh 20 trade':weak?'di bawah CI: edge melemah':`seluruh: ${fmtR(S.exp)}`,roll==null?'':weak?'negative':pn(roll)),
      c('Funnel akun',`${accounts.length} → ${n2} → ${ps.pass} → ${withPay}`,'dibeli → Fase 2+ → Funded → Payout')
    ].join('');
    setText('gKeyNote',has?`${S.n} trade strategi${S.n<30?' · sampel kecil, baca dengan hati-hati':''}`:'Belum ada trade strategi');
    const fl=[];if(has&&S.n<30)fl.push('Sampel < 30 trade');
    if(paid.length!==certificates.length)fl.push(`${paid.length} payout paid vs ${certificates.length} sertifikat`);
    const orphan=trades.filter(t=>!t.idea_id).length;if(orphan)fl.push(`${orphan} entri akun tanpa ide strategi`);
    $('gKeyFlags').innerHTML=fl.map(x=>`<span class="tag">${esc(x)}</span>`).join('');
  }
  function renderHome(fs){
    const fees=accounts.reduce((s,x)=>s+Number(x.purchase_fee||0),0),paid=payouts.filter(p=>String(p.status).toLowerCase()==='paid').reduce((s,p)=>s+Number(p.amount||0),0),net=paid-fees,ps=propfirmStats(),dn=ps.pass+ps.fail;
    setText('gpPaid',money(paid));setText('gpNet',money(net));valueClass('gpNet',net);setText('gpROI',(fees?net/fees*100:0).toFixed(0)+'%');valueClass('gpROI',net);
    setText('gpPassRate',(dn?ps.pass/dn*100:0).toFixed(0)+'%');setText('gpPassSub',ps.pass+' funded · '+ps.fail+' fail');
    const has=fs.n>0,pend=payouts.filter(p=>String(p.status).toLowerCase()==='pending').reduce((s,p)=>s+Number(p.amount||0),0);
    setText('gpBE',net>=0?'✓ Modal sudah kembali':'Sisa '+money(-net)+' lagi');setText('gpPend','Pending '+money(pend));
    const cur=(()=>{let k=0,sg=0;for(let q=fs.ser.length-1;q>=0;q--){const v=fs.ser[q].pl,s=v>0?1:v<0?-1:0;if(!s)break;if(!sg)sg=s;if(s!==sg)break;k++}return k?k+(sg>0?' menang':' kalah')+' beruntun':''})();
    setText('gStratNote',has?fs.n+' trade · '+fs.days+' hari trading'+(fs.n<30?' · sampel masih kecil':'')+(cur?' · '+cur:''):'Belum ada trade strategi');
    $('gStratKpi').innerHTML=[['Win Rate',has?fs.wr.toFixed(1)+'%':'-',''],['Profit Factor',has?pfT(fs):'-',''],['Expectancy',has?fmtR(fs.exp):'-',pn(fs.exp)],['Net',has?fmtR(fs.net):'-',pn(fs.net)],['Avg Win',has?fmtR(fs.avgW):'-','positive'],['Avg Loss',has?fmtR(-fs.avgL):'-','negative'],['Payoff',has&&fs.avgL?(fs.avgW/fs.avgL).toFixed(2)+'x':'-',''],['Max DD',has?fmtR(-fs.dd):'-',fs.dd?'negative':'']].map(([l,v,c])=>`<div class="card mini"><small>${l}</small><strong class="${c}">${v}</strong></div>`).join('');
    const cs=certificates.slice(0,3);
    if(cs.length){$('gPayouts').innerHTML=cs.map((c,i)=>certCardHTML(c,i,true)).join('');show('gPayoutPanel',true)}else show('gPayoutPanel',false);
    const live=accounts.filter(a=>!isArch(a)).sort((x,y)=>(balOf(y)-Number(y.account_size||0))-(balOf(x)-Number(x.account_size||0))).slice(0,6);
    $('gLive').innerHTML=live.map(a=>{const as=stats(trades.filter(t=>t.account_id===a.id).map(t=>({pl:plOf(t)}))),st=canonicalStatus(a.status),size=Number(a.account_size||0),bal=balOf(a),prof=bal-size,tgt=size*Number(a.target_pct||0)/100,prog=tgt>0?Math.max(0,Math.min(100,prof/tgt*100)):0;
      return `<div class="liveCard"><div class="row"><b>${esc(a.firm)} <span class="muted">#${esc(a.account_name)}</span></b><span class="status ${accountCategory(a.status)}">${esc(st)}</span></div><div class="row"><span class="muted">${money(size)}</span><b class="${pn(prof)}">${money(prof)}</b></div><small class="muted">${as.n} trade · WR ${as.wr.toFixed(0)}% · DD ${money(as.dd)}${hasLive(a)?' · '+(liveFresh(a)?'LIVE':'OFFLINE'):''}</small><div class="bar"><i style="width:${prog}%;background:#16D99A"></i></div><small class="muted">Target ${prog.toFixed(0)}%</small></div>`}).join('')||'<p class="muted">Belum ada akun berjalan.</p>';
  }
  const OTHER='__other',GLOBAL='__global',isMain=k=>STRATS.some(s=>s.k===k);
  const ideasOf=k=>k===GLOBAL?ideas:k===OTHER?ideas.filter(t=>!isMain(t.strategy)):ideas.filter(t=>t.strategy===k);
  function renderGlobalAcc(){
    const fa=fullStats(trades,plOf);
    $('stratAccStats').innerHTML=statCards(fa,money);drawChart($('stratAccChart'),fa.ser,money);setText('stratAccNet',money(fa.net));valueClass('stratAccNet',fa.net);
    $('stratAccTable').innerHTML=accounts.map(x=>({x,s:fullStats(trades.filter(t=>t.account_id===x.id),plOf)})).filter(o=>o.s.n).sort((p,q)=>q.s.net-p.s.net).map(({x,s})=>`<tr><td><b>${esc(x.firm)}</b> <span class="muted">#${esc(x.account_name)}</span></td><td>${s.n}</td><td>${s.wr.toFixed(1)}%</td><td class="${pn(s.net)}">${money(s.net)}</td><td>${pfT(s)}</td><td class="negative">${money(-s.dd)}</td></tr>`).join('')||'<tr><td colspan="6" class="muted center">Belum ada entri akun.</td></tr>';
    groupBox('accByStrat',trades,t=>t.strategy||'Tanpa strategi',plOf,money);
  }
  function renderStrategies(){
    const nO=ideas.filter(t=>!isMain(t.strategy)).length;
    $('stratTabs').innerHTML=[...STRATS.map(s=>[s.k,s.k]),[OTHER,'Lainnya'+(nO?` (${nO})`:'')],[GLOBAL,'Global']].map(([k,l])=>`<button class="navBtn ${k===curStrat?'active':''}" data-strat-tab="${esc(k)}">${esc(l)}</button>`).join('');
    const f=fullStats(ideasOf(curStrat),rOf),multi=curStrat===OTHER||curStrat===GLOBAL;
    show('byStratPanel',multi);show('stratAccPanel',curStrat===GLOBAL);if(multi)groupBox('byStrat',f.rows,t=>t.strategy||'—',rOf,fmtR);if(curStrat===GLOBAL)renderGlobalAcc();
    setText('stratTitle',curStrat===GLOBAL?'Global (semua strategi)':curStrat===OTHER?'Strategi Lainnya':curStrat);$('stratStats').innerHTML=statCards(f,fmtR);drawChart($('stratChart'),f.ser,fmtR);setText('stratEq',fmtR(f.net));valueClass('stratEq',f.net);
    groupBox('bySession',f.rows,t=>t.session||'Tanpa session',rOf,fmtR);groupBox('byDay',f.rows,t=>['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'][new Date(t.trade_date).getDay()],rOf,fmtR);groupBox('bySide',f.rows,t=>t.side||'—',rOf,fmtR);
    $('stratTrades').innerHTML=ideaRows(f.rows.slice().reverse().slice(0,30));renderStratCal();
  }
  function renderJournal(){
    const s=$('jAcc');if(s){const old=pendJacc!==undefined?pendJacc:s.value;s.innerHTML='<option value="">Semua akun</option>'+accounts.map(a=>`<option value="${esc(a.id)}">${esc(a.firm)} — ${esc(a.account_name)}</option>`).join('');s.value=[...s.options].some(o=>o.value===old)?old:'';pendJacc=undefined}
    const q=($('search')?.value||'').toLowerCase(),af=s?.value||'';
    const rows=trades.filter(t=>(!af||t.account_id===af)&&`${t.symbol||''} ${t.strategy||''} ${t.session||''} ${t.notes||''}`.toLowerCase().includes(q)),f=fullStats(rows,plOf);
    $('jStats').innerHTML=statCards(f,money);setText('jCount',`${rows.length} entri`);$('journalList').innerHTML=tradeRows(f.rows.slice().reverse().slice(0,200));
  }
  function renderPropfirm(){
    const fees=accounts.reduce((a,x)=>a+Number(x.purchase_fee||0),0),paidAll=payouts.filter(x=>String(x.status).toLowerCase()==='paid'),pay=paidAll.reduce((a,x)=>a+Number(x.amount||0),0),pend=payouts.filter(x=>String(x.status).toLowerCase()==='pending').reduce((a,x)=>a+Number(x.amount||0),0),ps=propfirmStats(),net=pay-fees;
    setText('pfBought',accounts.length);setText('pfFees',money(-fees));setText('pfPaid',money(pay));setText('pfPending',money(pend));setText('pfNet',money(net));valueClass('pfNet',net);setText('pfROI',(fees?net/fees*100:0).toFixed(1)+'%');valueClass('pfROI',net);setText('pfFunded',ps.pass);setText('pfFail',ps.fail);
    setText('pfLive',accounts.filter(x=>!isArch(x)).length);setText('pfPassRate',(ps.pass+ps.fail?ps.pass/(ps.pass+ps.fail)*100:0).toFixed(1)+'%');setText('pfAvgPay',money(paidAll.length?pay/paidAll.length:0));setText('pfWithPay',accounts.filter(a=>paidAcc(a.id)>0).length);
    const fm={};accounts.forEach(a=>{const k=(a.firm||'—').trim()||'—',o=fm[k]=fm[k]||{n:0,fee:0,pay:0,pass:0,fail:0},c=accountCategory(a.status);o.n++;o.fee+=Number(a.purchase_fee||0);o.pay+=paidAcc(a.id);if(c==='pass')o.pass++;if(c==='fail')o.fail++});
    $('pfFirms').innerHTML=Object.entries(fm).sort((a,b)=>(b[1].pay-b[1].fee)-(a[1].pay-a[1].fee)).map(([k,o])=>{const n=o.pay-o.fee;return `<tr><td><b>${esc(k)}</b></td><td>${o.n}</td><td>${money(-o.fee)}</td><td>${money(o.pay)}</td><td class="${pn(n)}">${money(n)}</td><td>${(o.fee?n/o.fee*100:0).toFixed(0)}%</td><td>${o.pass} / ${o.fail}</td></tr>`}).join('')||'<tr><td colspan="7" class="muted center">Belum ada akun.</td></tr>';
    const mon={},add=(d,k,v)=>{const key=dayKey(d)?.slice(0,7);if(!key)return;(mon[key]=mon[key]||{fee:0,pay:0})[k]+=v};
    accounts.forEach(a=>add(a.start_date||a.created_at,'fee',Number(a.purchase_fee||0)));paidAll.forEach(p=>add(p.payout_date,'pay',Number(p.amount||0)));
    $('pfMonthly').innerHTML=Object.entries(mon).sort((a,b)=>b[0].localeCompare(a[0])).slice(0,12).map(([k,o])=>`<tr><td>${k}</td><td>${money(-o.fee)}</td><td>${money(o.pay)}</td><td class="${pn(o.pay-o.fee)}">${money(o.pay-o.fee)}</td></tr>`).join('')||'<tr><td colspan="4" class="muted center">Belum ada data.</td></tr>';
    renderPayouts();renderCertificates();
  }
  const cals={cal:new Date(),strat:new Date()};
  function buildCal(gridId,titleId,sumId,cur,rows,get,f){
    const y=cur.getFullYear(),m=cur.getMonth(),first=new Date(y,m,1).getDay(),days=new Date(y,m+1,0).getDate(),pl={};
    rows.forEach(t=>{const k=dayKey(t.trade_date);if(k)pl[k]=(pl[k]||0)+get(t)});
    setText(titleId,new Date(y,m,1).toLocaleDateString('id-ID',{month:'long',year:'numeric'}));
    let h=['Min','Sen','Sel','Rab','Kam','Jum','Sab'].map(x=>`<div class="calHead">${x}</div>`).join(''),tot=0;
    for(let i=0;i<first;i++)h+='<div></div>';
    for(let d=1;d<=days;d++){const k=`${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`,v=pl[k]||0;tot+=v;h+=`<div style="--i:${d}" class="calDay ${v>0?'calWin':v<0?'calLoss':''} ${k===dayKey(new Date())?'calToday':''}"><b>${d}</b><small>${v?f(v):'—'}</small></div>`}
    $(gridId).innerHTML=h;setText(sumId,f(tot));valueClass(sumId,tot);
  }
  function renderCalendar(){
    const s=$('calSel');const old=s.value;s.innerHTML='<option value="a:">Semua akun ($)</option><optgroup label="Per akun ($)">'+accounts.map(a=>`<option value="a:${esc(a.id)}">${esc(a.firm)} — ${esc(a.account_name)}</option>`).join('')+'</optgroup><optgroup label="Per strategi (R)">'+STRATS.map(x=>`<option value="s:${esc(x.k)}">${esc(x.k)}</option>`).join('')+'</optgroup>';if([...s.options].some(o=>o.value===old))s.value=old;
    const v=s.value||'a:',id=v.slice(2);
    if(v.startsWith('s:'))buildCal('calendarGrid','monthTitle','monthSum',cals.cal,ideas.filter(t=>t.strategy===id),rOf,fmtR);
    else buildCal('calendarGrid','monthTitle','monthSum',cals.cal,id?trades.filter(t=>t.account_id===id):trades,plOf,money);
  }
  function renderStratCal(){buildCal('stratCal','scTitle','scSum',cals.strat,ideasOf(curStrat),rOf,fmtR)}
  function renderAll(){renderGlobal();renderStrategies();renderJournal();renderAccounts();renderMonitor();renderPropfirm();renderCalendar();fillAccountSelects();}
  function openPage(id){
    document.querySelectorAll('.page').forEach(p=>p.classList.add('hidden'));
    document.querySelectorAll('#nav .navBtn').forEach(b=>b.classList.toggle('active',b.dataset.page===id));
    $(id)?.classList.remove('hidden');
    ({global:renderGlobal,strategies:renderStrategies,journal:renderJournal,accounts:renderAccounts,monitor:renderMonitor,propfirm:renderPropfirm,calendar:renderCalendar,analytics:()=>window.INZAKI_ANALYTICS&&window.INZAKI_ANALYTICS.render(),content:()=>window.INZAKI_CONTENT&&window.INZAKI_CONTENT.render()})[id]?.();
    window.scrollTo({top:0,behavior:'smooth'});
  }
  const accRowsHTML=l=>l.map(a=>`<label class="accRow"><input type="checkbox" data-acc="${esc(a.id)}"><span>${esc(a.firm)} — ${esc(a.account_name)}</span><input type="number" step="any" data-risk placeholder="Risk $"><input type="number" step="any" data-pl placeholder="P/L $ (auto R×risk)"></label>`).join('')||'<p class="muted">Belum ada akun berjalan. Catat ke jurnal strategi saja, atau tambah akun dulu.</p>';
  function openTrade(strat){
    tMode='new';tEditId=null;$('tradeForm').reset();setText('tradeTitle','Catat Trade');$('tAccList').innerHTML=accRowsHTML(accounts.filter(a=>!isArch(a)));
    ['tIdeaBox','tAccBox','tMakeLbl'].forEach(i=>show(i,true));$('tDate').value=dayKey(new Date());{const n=new Date();$('tTime').value=String(n.getHours()).padStart(2,'0')+':'+String(n.getMinutes()).padStart(2,'0')}$('tStrategy').value=strat||STRATS[0].k;$('tPair').value='';togglePair();msg('tradeMsg','');show('tradeModal',true);
  }
  function editIdea(id){
    const t=ideas.find(x=>x.id===id);if(!t)return;tMode='idea';tEditId=id;$('tradeForm').reset();setText('tradeTitle','Edit Jurnal Strategi');
    show('tIdeaBox',true);show('tAccBox',false);show('tMakeLbl',false);const sel=$('tStrategy'),lm=String(t.strategy||'').match(/^Lainnya\s+(.+)$/);if(lm){sel.value='Lainnya';$('tPair').value=lm[1]}else{if(![...sel.options].some(o=>o.value===t.strategy))sel.add(new Option(t.strategy,t.strategy));
    sel.value=t.strategy;$('tPair').value=''}togglePair();$('tDate').value=dayKey(t.trade_date)||'';{const n=new Date(t.trade_date);$('tTime').value=isNaN(n)?'':String(n.getHours()).padStart(2,'0')+':'+String(n.getMinutes()).padStart(2,'0')}$('tSide').value=t.side||'BUY';$('tSession').value=t.session||'';$('tTF').value=t.timeframe||'';$('tR').value=t.r_result??'';$('tNotes').value=t.notes||'';msg('tradeMsg','');show('tradeModal',true);
  }
  async function saveTrade(e){
    e.preventDefault();if(!user)return msg('tradeMsg','Login admin diperlukan.');
    const dv=$('tDate').value,old=tMode==='idea'?ideas.find(x=>x.id===tEditId):null,r=parseFloat($('tR').value);
    const base={trade_date:dv?new Date(dv+'T'+($('tTime').value||'12:00')+':00').toISOString():(old?.trade_date||new Date().toISOString()),strategy:stratName(),side:$('tSide').value,session:$('tSession').value.trim(),timeframe:$('tTF').value.trim(),notes:$('tNotes').value.trim()};
    if(tMode==='idea'){if(!Number.isFinite(r))return msg('tradeMsg','Isi hasil dalam R.');msg('tradeMsg','Menyimpan...');const {error}=await sb.from('strategy_trades').update({...base,r_result:r}).eq('id',tEditId).eq('user_id',user.id);if(error)return msg('tradeMsg',error.message);await sb.from('trades').update({strategy:base.strategy}).eq('idea_id',tEditId).eq('user_id',user.id);show('tradeModal',false);await loadAll(true);return}
    const makeIdea=$('tMakeIdea').checked;
    const picks=[...document.querySelectorAll('#tAccList .accRow')].filter(l=>l.querySelector('[data-acc]').checked).map(l=>{const risk=parseFloat(l.querySelector('[data-risk]').value),pl=parseFloat(l.querySelector('[data-pl]').value);return {id:l.querySelector('[data-acc]').dataset.acc,risk:Number.isFinite(risk)?risk:0,pl:Number.isFinite(pl)?pl:(Number.isFinite(risk)&&Number.isFinite(r)?+(risk*r).toFixed(2):NaN)}});
    if(makeIdea&&!Number.isFinite(r))return msg('tradeMsg','Isi hasil trade dalam R (mis. 2.5 atau -1).');
    if(!makeIdea&&!picks.length)return msg('tradeMsg','Aktifkan jurnal strategi atau centang minimal satu akun.');
    if(picks.some(p=>!Number.isFinite(p.pl)))return msg('tradeMsg','Isi P/L $ (atau Risk $ + hasil R) untuk tiap akun yang dicentang.');
    msg('tradeMsg','Menyimpan...');let ideaId=null;
    if(makeIdea){const {data,error}=await sb.from('strategy_trades').insert({...base,user_id:user.id,r_result:r}).select('id').single();if(error)return msg('tradeMsg',error.message);ideaId=data.id}
    if(picks.length){const sym=(STRATS.find(x=>x.k===base.strategy)||{}).sym||pairIn();const {error}=await sb.from('trades').insert(picks.map(p=>({user_id:user.id,account_id:p.id,trade_date:base.trade_date,symbol:sym,side:base.side,entry:0,exit:0,risk:p.risk,pl:p.pl,strategy:base.strategy,timeframe:base.timeframe,session:base.session,notes:base.notes,idea_id:ideaId})));if(error){if(ideaId)await sb.from('strategy_trades').delete().eq('id',ideaId).eq('user_id',user.id);return msg('tradeMsg',error.message+' — ide strategi dibatalkan, tidak ada yang tersimpan. Pastikan supabase_setup.sql sudah dijalankan.')}}
    $('tradeForm').reset();show('tradeModal',false);await loadAll(true);
  }
  async function editAcc(id){const t=trades.find(x=>x.id===id);if(!t||!user)return;const v=prompt('Ubah P/L $ entri ini:',t.pl);if(v===null)return;const n=Number(v);if(v.trim()===''||!Number.isFinite(n))return alert('Angka tidak valid');const {error}=await sb.from('trades').update({pl:n}).eq('id',id).eq('user_id',user.id);if(error)alert(error.message);else await loadAll(true)}
  async function moveIdea(id,to){
    const t=ideas.find(x=>x.id===id);if(!user||!t||!to||t.strategy===to)return;
    if(!confirm(`Pindahkan ide trade dari "${t.strategy}" ke "${to}"? Entri akun terkait ikut dipindah.`))return;
    const r1=await sb.from('strategy_trades').update({strategy:to}).eq('id',id).eq('user_id',user.id);if(r1.error)return alert(r1.error.message);
    const r2=await sb.from('trades').update({strategy:to}).eq('idea_id',id).eq('user_id',user.id);if(r2.error)alert('Ide sudah dipindah, tapi entri akun gagal diperbarui: '+r2.error.message);
    await loadAll(true);
  }
  async function deleteIdea(id){if(!user||!confirm('Hapus ide trade dari jurnal strategi? (entri akun terkait tetap ada)'))return;const {error}=await sb.from('strategy_trades').delete().eq('id',id).eq('user_id',user.id);if(error)alert(error.message);else await loadAll(true)}

  window.INZAKI_DATA=()=>({ideas,trades,accounts,payouts,canon:canonicalStatus,bal:balOf,calc:liveCalc});
  function bindUI(){
    $('loginOpen')?.addEventListener('click',()=>{show('loginModal',true);$('email')?.focus()});$('logout')?.addEventListener('click',()=>sb.auth.signOut());
    $('loginForm')?.addEventListener('submit',async e=>{e.preventDefault();msg('loginMsg','Login...');const {error}=await sb.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});if(error)msg('loginMsg',error.message);else show('loginModal',false)});
    document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>show(b.dataset.close,false)));
    document.querySelectorAll('#nav .navBtn').forEach(b=>b.addEventListener('click',()=>openPage(b.dataset.page)));
    $('lightbox')?.addEventListener('click',()=>show('lightbox',false));$('gDetail')?.addEventListener('toggle',()=>{if($('gDetail').open)renderGlobal()});
    document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.modal:not(.hidden)').forEach(m=>m.classList.add('hidden'))});
    let rz;window.addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{const cur=document.querySelector('.page:not(.hidden)')?.id;({global:renderGlobal,strategies:renderStrategies})[cur]?.()},250)});
    $('search')?.addEventListener('input',renderJournal);$('jAcc')?.addEventListener('change',renderJournal);$('export')?.addEventListener('click',exportCSV);
    ['quickTrade','journalAdd','stratAdd'].forEach(id=>$(id)?.addEventListener('click',()=>openTrade(id==='stratAdd'&&isMain(curStrat)?curStrat:null)));
    $('tradeForm')?.addEventListener('submit',saveTrade);$('eaImportForm')?.addEventListener('submit',saveEaImport);$('eaToggle')?.addEventListener('click',()=>{eaShowAll=!eaShowAll;renderEaTrades()});$('eiStrat')?.addEventListener('change',()=>$('eiPair').classList.toggle('hidden',$('eiStrat').value!=='Lainnya'));$('tStrategy')?.addEventListener('change',togglePair);
    ['accFirm','accPhase','accSort'].forEach(id=>$(id)?.addEventListener('change',renderAccounts));
    $('addAccount')?.addEventListener('click',()=>{editingAccount=null;$('accountForm').reset();$('aStart').value=dayKey(new Date());show('accountModal',true)});$('accountForm')?.addEventListener('submit',saveAccount);
    $('addPayout')?.addEventListener('click',()=>{fillAccountSelects();$('payoutForm').reset();show('payoutModal',true)});$('payoutForm')?.addEventListener('submit',savePayout);
    document.querySelectorAll('.addCertBtn').forEach(b=>b.addEventListener('click',()=>{fillAccountSelects();$('certForm')?.reset();$('cDate').value=dayKey(new Date());msg('certMsg','');show('certModal',true)}));$('certForm')?.addEventListener('submit',saveCertificate);
    const mv=(k,n,fn)=>{cals[k]=new Date(cals[k].getFullYear(),cals[k].getMonth()+n,1);fn()};
    [['prevMonth','cal',-1,renderCalendar],['nextMonth','cal',1,renderCalendar],['scPrev','strat',-1,renderStratCal],['scNext','strat',1,renderStratCal]].forEach(([id,k,n,fn])=>$(id)?.addEventListener('click',()=>mv(k,n,fn)));
    $('todayMonth')?.addEventListener('click',()=>{cals.cal=new Date();renderCalendar()});$('scToday')?.addEventListener('click',()=>{cals.strat=new Date();renderStratCal()});$('calSel')?.addEventListener('change',renderCalendar);
    document.addEventListener('change',e=>{const x=e.target.closest('[data-move-idea]');if(!x)return;const v=x.value;x.value='';moveIdea(x.dataset.moveIdea,v)});
    document.addEventListener('click',e=>{const g=s=>e.target.closest(s);let x;
      if(x=g('[data-delete-trade]'))deleteTrade(x.dataset.deleteTrade);if(x=g('[data-edit-acc]'))editAcc(x.dataset.editAcc);
      if(x=g('[data-edit-idea]'))editIdea(x.dataset.editIdea);if(x=g('[data-delete-idea]'))deleteIdea(x.dataset.deleteIdea);
      if(x=g('[data-edit-account]'))editAccount(x.dataset.editAccount);if(x=g('[data-delete-account]'))removeAccount(x.dataset.deleteAccount);if(x=g('[data-delete-cert]'))deleteCertificate(x.dataset.deleteCert);
      if(x=g('[data-period]')){period=x.dataset.period;renderGlobal()}if(x=g('[data-gtab]')){document.querySelectorAll('[data-gtab]').forEach(b=>b.classList.toggle('active',b===x));document.querySelectorAll('.gPane').forEach(p=>p.classList.toggle('hidden',p.id!=='gp_'+x.dataset.gtab))}
      if(x=g('.certThumb img')){$('lbImg').src=x.src;show('lightbox',true)}
      if(x=g('[data-adv]'))advanceAccount(x.dataset.adv);if(x=g('[data-fail]'))failAccount(x.dataset.fail);if(x=g('[data-react]'))reactivateAccount(x.dataset.react);if(x=g('[data-bal]'))setBalance(x.dataset.bal);
      if(x=g('[data-ea-j]'))openEaImport(x.dataset.eaJ.split(','),'j');if(x=g('[data-ea-s]'))openEaImport(x.dataset.eaS.split(','),'s');if(x=g('[data-ea-x]'))dismissEaTrade(x.dataset.eaX.split(','));
      if(x=g('[data-pay-acc]')){fillAccountSelects();$('payoutForm').reset();$('pAccount').value=x.dataset.payAcc;show('payoutModal',true)}
      if(x=g('[data-cert-acc]')){fillAccountSelects();$('certForm').reset();$('cDate').value=dayKey(new Date());msg('certMsg','');$('cAccount').value=x.dataset.certAcc;show('certModal',true)}
      if(x=g('[data-acc-view]')){accView=x.dataset.accView;renderAccounts()}
      if(x=g('[data-jacc]')){pendJacc=x.dataset.jacc;openPage('journal')}
      if(x=g('[data-strat-tab]')){curStrat=x.dataset.stratTab;renderStrategies()}
      if(x=g('[data-strat]')){curStrat=x.dataset.strat;openPage('strategies')}
      if(x=g('[data-go]'))openPage(x.dataset.go)});
  }
  // --- Halaman Pantau: ringkasan live semua akun berjalan ---
  function liveCalc(a){
    const size=Number(a.account_size||0),bal=balOf(a),lv=hasLive(a),eq=lv?Number(a.live_equity):bal,fl=lv?eq-bal:0;
    const tk=dayKey(new Date()),dayPL=trades.filter(t=>t.account_id===a.id&&dayKey(t.trade_date)===tk).reduce((x,t)=>x+Number(t.pl||0),0);
    const dsE=(lv&&a.live_day_start_equity!=null)?Number(a.live_day_start_equity):null,dPL=dsE!=null?eq-dsE:dayPL;
    const startEq=dsE!=null?dsE:bal-dayPL,base=startEq>0?startEq:size;
    const dlLim=base*Number(a.daily_loss_pct||0)/100,mdLim=size*Number(a.max_dd_pct||0)/100;
    const dlUsed=Math.max(0,-dPL),mdUsed=Math.max(0,size-(lv?Math.min(eq,bal):bal));
    const dlP=dlLim>0?dlUsed/dlLim*100:0,mdP=mdLim>0?mdUsed/mdLim*100:0;
    return{size,bal,lv,eq,fl,dPL,dlLim,mdLim,dlUsed,mdUsed,dlP,mdP,risk:Math.max(dlP,mdP)};
  }
  const riskCls=p=>p>=100?'danger':p>=70?'warn':'';
  function renderMonitor(){
    if(!$('monRows'))return;
    const list=accounts.filter(a=>!isArch(a)).map(a=>({a,c:liveCalc(a)})).sort((x,y)=>(y.c.lv-x.c.lv)||(y.c.risk-x.c.risk));
    const on=list.filter(x=>liveFresh(x.a)).length,withLive=list.filter(x=>x.c.lv);
    const tEq=withLive.reduce((s,x)=>s+x.c.eq,0),tFl=withLive.reduce((s,x)=>s+x.c.fl,0),tD=withLive.reduce((s,x)=>s+x.c.dPL,0),near=list.filter(x=>x.c.lv&&x.c.risk>=70).length;
    $('monStats').innerHTML=[['Akun berjalan',list.length,''],['LIVE / total',`${on} / ${list.length}`,on===list.length&&list.length?'positive':on?'':'negative'],['Total equity',money(tEq),''],['Floating',money(tFl),pn(tFl)],['P/L hari ini',money(tD),pn(tD)],['Dekat batas (≥70%)',near,near?'negative':'']].map(([l,v,c])=>`<div class="card mini"><small>${l}</small><strong class="${c}">${v}</strong></div>`).join('');
    const rem=(lim,used,p)=>lim>0?`<div class="monRem ${riskCls(p)}"><b>${money(Math.max(0,lim-used))}</b><span class="monBar"><i style="width:${Math.min(100,p)}%"></i></span><small>${p.toFixed(0)}% terpakai</small></div>`:'<span class="muted">-</span>';
    $('monRows').innerHTML=list.map(({a,c})=>{
      const fr=liveFresh(a),badge=c.lv?`<span class="liveBadge ${fr?'on':'off'}"><i></i>${fr?'LIVE':'OFFLINE'}</span><small class="muted monAge">${ageText(liveAge(a))}</small>`:'<span class="liveBadge off"><i></i>BELUM TERHUBUNG</span>';
      return `<tr class="${riskCls(c.risk)}"><td><b>${esc(a.firm)}</b> <span class="muted">#${esc(a.account_name)}</span><small class="monAge muted">${money(c.size)} · ${esc(canonicalStatus(a.status))}${a.mt5_account?' · '+esc(disp(a.mt5_account)):''}</small></td><td>${badge}</td><td>${money(c.bal)}</td><td>${c.lv?money(c.eq):'-'}</td><td class="${pn(c.fl)}">${c.lv?money(c.fl):'-'}</td><td class="${pn(c.dPL)}">${money(c.dPL)}</td><td>${rem(c.dlLim,c.dlUsed,c.dlP)}</td><td>${rem(c.mdLim,c.mdUsed,c.mdP)}</td><td>${c.lv?Number(a.live_positions||0):'-'}</td></tr>`;
    }).join('')||'<tr><td colspan="9" class="muted center">Belum ada akun berjalan.</td></tr>';
    setText('monClock','Diperbarui '+new Date().toLocaleTimeString('id-ID'));
    renderEaTrades();
  }
  // --- Hasil trade terbaru dari EA: dikelompokkan lintas akun (setup sama) -> jurnal akun / strategi ---
  // Pemetaan magic number -> nama strategi (opsional). Contoh: {1001:'BFVG XAUUSD',2002:'BFVG NASDAQ'}
  const MAGIC_MAP={};
  let eaTrades=[],eaErr='',eaShowAll=false,eiIds=[];
  async function loadEaTrades(){
    eaTrades=[];eaErr='';if(!user||!sb)return;
    const {data,error}=await sb.from('ea_trades').select('*').eq('user_id',user.id).order('close_time',{ascending:false}).limit(80);
    if(error){eaErr=/relation|schema cache|does not exist/i.test(error.message)?'Tabel ea_trades belum ada. Jalankan supabase_ea_trades.sql di Supabase SQL Editor.':error.message;return}
    eaTrades=data||[];
  }
  const normSym=s=>{s=String(s||'').toUpperCase();return s.includes('XAU')?'XAUUSD':/^(NAS|USTEC|US100|NQ)/.test(s)?'NASDAQ':s.replace(/[^A-Z]/g,'').slice(0,6)};
  const guessStrat=t=>{const m=MAGIC_MAP[String(t.magic)];if(m)return m;const n=normSym(t.symbol);return n==='XAUUSD'?'BFVG XAUUSD':n==='NASDAQ'?'BFVG NASDAQ':n==='EURUSD'?'Break Asian EURUSD':'Lainnya'};
  const sessionOf=iso=>{const h=new Date(iso).getUTCHours();return h>=12&&h<21?'New York':h>=7&&h<12?'London':'Asia'};
  const refOf=items=>items.slice().sort((x,y)=>(Number(y.risk)||0)-(Number(x.risk)||0))[0];
  // Trade dengan simbol & arah sama, dibuka dalam selisih 5 menit di akun berbeda = satu setup.
  function groupEa(list){
    const gs=[];[...list].sort((x,y)=>new Date(x.open_time)-new Date(y.open_time)).forEach(t=>{
      const k=normSym(t.symbol),ts=new Date(t.open_time).getTime();
      const g=gs.find(g=>g.k===k&&g.side===t.side&&Math.abs(ts-g.ts)<=300000&&!g.items.some(i=>i.mt5_account===t.mt5_account));
      if(g)g.items.push(t);else gs.push({k,side:t.side,ts,items:[t]});
    });
    return gs.sort((x,y)=>y.ts-x.ts);
  }
  function renderEaTrades(){
    show('eaTradesPanel',!!user);const box=$('eaTrades');if(!box||!user)return;
    setText('eaToggle',eaShowAll?'Sembunyikan yang selesai':'Tampilkan semua');
    if(eaErr){box.innerHTML=`<p class="muted">${esc(eaErr)}</p>`;return}
    const fmt=iso=>new Date(iso).toLocaleString('id-ID',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
    const gs=groupEa(eaTrades.filter(t=>!t.dismissed)).filter(g=>eaShowAll||g.items.some(t=>!(t.imported_journal&&t.imported_strategy)));
    box.innerHTML=gs.map(g=>{
      const it=g.items,ids=esc(it.map(t=>t.id).join(',')),tot=it.reduce((s,t)=>s+(Number(t.pl)||0),0),ref=refOf(it),rk=Number(ref.risk)||0;
      const rr=rk>0?(Number(ref.pl)/rk>0?'+':'')+(Number(ref.pl)/rk).toFixed(2)+'R':'R -',allJ=it.every(t=>t.imported_journal),hasS=it.some(t=>t.imported_strategy);
      const rows=it.map(t=>{const a=findLinkedAccount(t.mt5_account);return `<small class="eaLine"><span>${esc(a?a.firm+' #'+a.account_name:'Login '+t.mt5_account)} · ${Number(t.volume)||0} lot · risk ${money(Number(t.risk)||0)}</span><span><b class="${pn(Number(t.pl))}">${money(t.pl)}</b> <span class="chip ${t.imported_journal?'ok':''}">Jurnal${t.imported_journal?' ✓':''}</span></span></small>`}).join('');
      return `<div class="trade"><div><b>${esc(ref.symbol)} ${esc(g.side)}</b> <span class="muted">${it.length>1?it.length+' akun · ':''}${fmt(ref.open_time)}</span></div><b class="${pn(tot)}">${money(tot)}</b><div class="eaLines">${rows}</div><div class="tradeAct" style="justify-content:flex-start"><span class="chip ${hasS?'ok':''}">Strategi${hasS?' ✓':''}</span><span class="muted">${rr}</span>${allJ?'':`<button class="primary" data-ea-j="${ids}" type="button">Ke Jurnal${it.length>1?' (semua)':''}</button>`}${hasS?'':`<button class="secondary" data-ea-s="${ids}" type="button">Ke Strategi</button>`}<button class="secondary" data-ea-x="${ids}" type="button">Abaikan</button></div></div>`}).join('')||'<p class="muted">Belum ada hasil trade baru dari EA.</p>';
  }
  const eiStratName=()=>{const v=$('eiStrat').value,p=String($('eiPair').value||'').trim().toUpperCase().replace(/[^A-Z0-9]/g,'');return v==='Lainnya'&&p?'Lainnya '+p:v};
  function openEaImport(ids,mode){
    const items=eaTrades.filter(t=>ids.includes(t.id));if(!items.length)return;eiIds=ids;$('eaImportForm').reset();
    const ref=refOf(items),rk=Number(ref.risk)||0,hasS=items.some(t=>t.imported_strategy),allJ=items.every(t=>t.imported_journal),opts=[...STRATS.map(s=>s.k),'Lainnya'];
    $('eiStrat').innerHTML=opts.map(k=>`<option>${esc(k)}</option>`).join('');const gs=guessStrat(ref);$('eiStrat').value=opts.includes(gs)?gs:'Lainnya';
    $('eiPair').value=String(ref.symbol||'');$('eiPair').classList.toggle('hidden',$('eiStrat').value!=='Lainnya');
    $('eiR').value=rk>0?(Number(ref.pl)/rk).toFixed(2):'';$('eiSession').value=sessionOf(ref.open_time);
    $('eiJournal').checked=mode==='j'&&!allJ;$('eiJournal').disabled=allJ;$('eiStrategy').checked=mode==='s'&&!hasS;$('eiStrategy').disabled=hasS;
    setText('eiInfo',`${ref.symbol} ${ref.side} · ${items.length} akun · total ${money(items.reduce((s,t)=>s+(Number(t.pl)||0),0))} · `+(rk>0?'R dari akun dengan risk terbesar':'risk 0 (tanpa SL), isi R manual')+(items.length>1?'. Strategi dicatat 1x untuk semua akun.':''));
    msg('eiMsg','');show('eaImportModal',true);
  }
  async function saveEaImport(e){
    e.preventDefault();const items=eaTrades.filter(t=>eiIds.includes(t.id));if(!items.length||!user)return msg('eiMsg','Login admin diperlukan.');
    const ref=refOf(items),groupIdea=(items.find(t=>t.strategy_idea_id)||{}).strategy_idea_id||null;
    const doS=$('eiStrategy').checked&&!groupIdea,jItems=$('eiJournal').checked?items.filter(t=>!t.imported_journal):[];
    if(!doS&&!jItems.length)return msg('eiMsg','Pilih minimal satu tujuan.');
    const missing=jItems.filter(t=>!findLinkedAccount(t.mt5_account));
    if(missing.length)return msg('eiMsg','Login MT5 '+[...new Set(missing.map(t=>t.mt5_account))].join(', ')+' belum ada di menu Akun.');
    const r=parseFloat($('eiR').value);if(doS&&!Number.isFinite(r))return msg('eiMsg','Isi hasil dalam R untuk jurnal strategi.');
    const strat=eiStratName(),session=$('eiSession').value.trim(),tf=$('eiTF').value.trim(),notes=$('eiNotes').value.trim();
    msg('eiMsg','Menyimpan...');let ideaId=groupIdea;
    if(doS){const {data,error}=await sb.from('strategy_trades').insert({user_id:user.id,trade_date:ref.open_time,strategy:strat,side:ref.side,session,timeframe:tf,notes,r_result:r}).select('id').single();if(error)return msg('eiMsg',error.message);ideaId=data.id}
    let ins=[];
    if(jItems.length){const {data,error}=await sb.from('trades').insert(jItems.map(t=>({user_id:user.id,account_id:findLinkedAccount(t.mt5_account).id,trade_date:t.close_time,symbol:t.symbol,side:t.side,entry:Number(t.entry_price)||0,exit:Number(t.exit_price)||0,risk:Number(t.risk)||0,pl:Number(t.pl)||0,strategy:strat,timeframe:tf,session,notes,idea_id:ideaId}))).select('id');
      if(error){if(doS)await sb.from('strategy_trades').delete().eq('id',ideaId).eq('user_id',user.id);return msg('eiMsg',error.message)}ins=data||[]}
    const upd=[];
    items.forEach(t=>{const p={},ji=jItems.indexOf(t);if(ji>=0&&ins[ji]){p.imported_journal=true;p.journal_trade_id=String(ins[ji].id)}
      if(ideaId&&!t.imported_strategy){p.imported_strategy=true;p.strategy_idea_id=String(ideaId)}
      if(Object.keys(p).length)upd.push(sb.from('ea_trades').update(p).eq('id',t.id).eq('user_id',user.id))});
    if(doS)items.filter(t=>t.imported_journal&&t.journal_trade_id).forEach(t=>upd.push(sb.from('trades').update({idea_id:ideaId}).eq('id',t.journal_trade_id).eq('user_id',user.id)));
    const bad=(await Promise.all(upd)).find(x=>x.error);if(bad)return msg('eiMsg','Masuk ke jurnal, tapi gagal menandai sebagian trade: '+bad.error.message);
    show('eaImportModal',false);await loadAll(true);
  }
  async function dismissEaTrade(ids){if(!user||!confirm('Sembunyikan '+ids.length+' trade ini dari daftar? (tidak masuk jurnal)'))return;const {error}=await sb.from('ea_trades').update({dismissed:true}).in('id',ids).eq('user_id',user.id);if(error)alert(error.message);else{await loadEaTrades();renderEaTrades()}}
  // --- Auto-refresh data live dari EA monitor (view-only, hanya baca) ---
  let liveBusy=false;
  async function refreshLive(){
    if(liveBusy||document.hidden||!sb||!ownerId)return;
    if(document.querySelector('.modal:not(.hidden)'))return;
    const cur=document.querySelector('.page:not(.hidden)')?.id;
    if(!['global','accounts','monitor'].includes(cur))return;
    liveBusy=true;
    try{
      await loadAccounts();if(cur==='monitor'&&user)await loadEaTrades();
      if(cur!=='monitor'&&!accounts.some(hasLive))return;
      const open=[...document.querySelectorAll('details.more[open]')].map(d=>d.dataset.did);
      ({global:renderGlobal,accounts:renderAccounts,monitor:renderMonitor})[cur]?.();
      open.forEach(i=>document.querySelector(`details.more[data-did="${CSS.escape(i)}"]`)?.setAttribute('open',''));
    }catch(e){console.warn('refreshLive',e)}finally{liveBusy=false}
  }
  setInterval(refreshLive,15000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshLive()});
  document.addEventListener('DOMContentLoaded',init);
})();
