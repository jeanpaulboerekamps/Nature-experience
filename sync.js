/* Phase 2c: offline-first, private, per-account experience synchronization.
   Immutable content-addressed files; revision-conditional database updates.
   No activity tracking, credentials, or account switching data is uploaded here. */
(() => {
  'use strict';
  const BUCKET='nature-private-sync', FORMAT='nature-sync-v1', MAX=50*1024*1024;
  const HASH=/^[a-f0-9]{64}$/, UUID=/^[a-f0-9-]{36}$/, MEDIAID=/^[a-zA-Z0-9-]{1,100}$/;
  let hooks, client, uid=null, generation=0, running=false, timer, status='', last=null, conflicts=[], problemCount=0;
  let requested=false, recoveryId=null, accountEmail='';
  // Normal sign-in enables private sync. Older/ambiguous histories are held
  // for one explicit choice, rather than automatically assigned to an account.
  const REVIEW_LIMIT=5;
  const $=id=>document.getElementById(id);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const clone=v=>JSON.parse(JSON.stringify(v));
  function normalized(v) {
    if(Array.isArray(v))return v.map(normalized);
    if(v && typeof v==='object')return Object.fromEntries(Object.keys(v).sort().map(k=>[k,normalized(v[k])]));
    return v;
  }
  const canonical=v=>JSON.stringify(normalized(clone(v)));
  const state=(db=hooks?.data())=>db?.syncState||{enabled:{},links:{}};
  const link=(id,db)=>state(db).links?.[String(id)]||null;
  const enabled=(id=uid,db)=>!!id&&state(db).enabled?.[id]===true;
  const unlinked=(db=hooks?.data())=>db?.items.filter(x=>x.end&&!link(x.id,db))||[];
  const reviewItems=()=>unlinked().filter(x=>state().deferred?.[x.id]==='review');
  function automaticPlan(db,owner){
    const s=state(db),fresh=unlinked(db).filter(x=>!s.deferred?.[x.id]);
    const prior=s.lastAccount||((Object.keys(s.enabled||{}).filter(k=>s.enabled[k]).length===1)?Object.keys(s.enabled).find(k=>s.enabled[k]):null);
    const switched=prior?prior!==owner:Object.keys(s.enabled||{}).some(k=>k!==owner&&s.enabled[k])||Object.values(s.links||{}).some(l=>l.owner!==owner);
    // 0.8.0 could intentionally leave past items unlinked; its first upgrade
    // must not silently override an unknown prior decision.
    const uncertain=switched||(!s.lastAccount&&Object.values(s.enabled||{}).some(Boolean));
    return {link:fresh.length<REVIEW_LIMIT&&!uncertain?fresh:[],review:fresh.length>=REVIEW_LIMIT||uncertain?fresh:[]};
  }
  function markRestored(db,ids){
    if(!ids.length)return db;
    return withState(db,s=>{for(const id of ids)if(!s.links[id])s.deferred[id]='review';});
  }
  const personalItems=()=>{const data=hooks?.data();return (data?.items||[]).filter(x=>uid?link(x.id,data)?.owner===uid:!link(x.id,data));};
  const linked=()=>hooks?.data().items.filter(x=>link(x.id)?.owner===uid&&x.end)||[];
  const foreignItems=()=>uid?(hooks?.data().items||[]).filter(x=>x.end&&link(x.id)?.owner&&link(x.id).owner!==uid):[];
  function withState(db,change) {
    const s=clone(state(db));s.enabled??={};s.links??={};s.deferred??={};change(s);return {...db,syncState:s};
  }
  function markNew(db,id){
    if(!uid)return db;
    return withState(db,s=>{s.links[id]={owner:uid,rev:null,hash:null};delete s.deferred[id];});
  }
  function markDelete(db,x){
    const l=link(x.id,db);
    if(!l)return state(db).deferred?.[x.id]?withState(db,s=>{delete s.deferred[x.id]}):db;
    return withState(db,s=>{s.links[x.id]={...l,pendingDelete:true,place:x.place,start:x.start}});
  }
  function deleteHint(id){return link(id)?` ${NE.t("Deze beleving wordt ook uit het gekoppelde account verwijderd bij de volgende synchronisatie; bij verschillen wordt eerst om een keuze gevraagd.")}`:''}
  function configure(h){hooks=h;window.addEventListener('online',()=>schedule(200));document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule(300)});setInterval(()=>schedule(0),45000);}
  function sessionChanged(c,s){
    const next=s?.user?.id;
    const valid=typeof next==='string'&&UUID.test(next)?next:null;
    client=c;accountEmail=valid?String(s.user.email||''):'';
    if(uid!==valid){uid=valid;generation++;last=null;conflicts=[];problemCount=0;status='';recoveryId=null;}
    updateHome();schedule(500);
  }
  function summary(){
    if(!uid)return NE.t("Niet ingelogd");
    if(!enabled())return running?NE.t("Synchroniseren…"):NE.t("Automatische synchronisatie voorbereiden");
    if(running)return NE.t("Synchroniseren…");
    if(conflicts.length)return conflicts.length+` ${NE.t("verschil(len) bekijken")}`;
    if(problemCount||/^(Niet|Not)\b/.test(status))return NE.t("Synchronisatie vraagt aandacht");
    if(reviewItems().length)return reviewItems().length+` ${NE.t("lokale beleving(en) vragen een keuze")}`;
    if(foreignItems().length)return NE.t("Een beleving vraagt herstel van de koppeling.");
    if(!navigator.onLine)return NE.t("Offline · lokaal opgeslagen");
    return last?`${NE.t("Laatst gesynchroniseerd om")} `+new Date(last).toLocaleTimeString(NE.locale(),{hour:'2-digit',minute:'2-digit'}):NE.t("Automatische synchronisatie aan");
  }
  function updateHome(){
    const attention=!!uid&&(conflicts.length||problemCount||/^(Niet|Not)\b/.test(status)||reviewItems().length||foreignItems().length);
    for(const id of ['neSyncHome','neSyncDashboard']){
      const node=$(id);
      if(node)node.innerHTML=attention?`<section class="account-strip sync-attention"><div><b>${NE.t("Synchronisatie")}</b><small>`+esc(summary())+`</small></div><button class="alt" onclick="NatureSync.open()">${NE.t("Bekijken")}</button></section>`:'';
    }
    const lab=$('neSyncAccountStatus');if(lab)lab.textContent=summary();
  }
  function schedule(delay=600){
    if(!hooks||!uid||document.hidden||!hooks.safe()||(hooks.isView()&&(conflicts.length||recoveryId!==null)))return;
    if(running){return;}
    clearTimeout(timer);timer=setTimeout(()=>run(),delay);
  }
  const paused=()=>Object.assign(new Error(NE.t("Synchronisatie gepauzeerd")),{paused:true});
  const context=()=>({uid,client,generation});
  function check(ctx){
    if(!ctx.uid||ctx.uid!==uid||ctx.generation!==generation||!hooks.safe()||!navigator.onLine||document.hidden)throw paused();
  }
  const item=id=>hooks.data().items.find(x=>x.id===id)||null;
  function basis(id){return {id,x:item(id)?canonical(item(id)):null,l:link(id)?canonical(link(id)):null}}
  function still(b,db){const x=db.items.find(v=>v.id===b.id),l=link(b.id,db);return (x?canonical(x):null)===b.x&&(l?canonical(l):null)===b.l;}
  async function commit(ctx,b,change){
    check(ctx);
    const ok=await hooks.commit(db=>{
      if(ctx.uid!==uid||ctx.generation!==generation||!still(b,db))return null;
      return change(db);
    });
    if(!ok)throw paused();
  }
  async function sha(blob){const hash=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());return [...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,'0')).join('')}
  const recordBlob=x=>new Blob([canonical(x)],{type:'application/octet-stream'});
  const path=(ctx,h)=>ctx.uid+'/'+h;
  async function download(ctx,hash,expectedSize){
    check(ctx);
    if(!HASH.test(hash))throw Error(NE.t("Ongeldige bestandsverwijzing."));
    const {data,error}=await ctx.client.storage.from(BUCKET).download(path(ctx,hash));
    check(ctx);if(error)throw error;
    if(!(data instanceof Blob)||data.size>MAX||(expectedSize!=null&&data.size!==expectedSize)||await sha(data)!==hash)throw Error(NE.t("Bestand niet compleet of controlewaarde onjuist."));
    check(ctx);return data;
  }
  async function upload(ctx,hash,blob,known){
    check(ctx);if(known.has(hash))return;
    if(blob.size>MAX)throw Error(NE.t("Bestand groter dan 50 MB; blijft lokaal."));
    const {error}=await ctx.client.storage.from(BUCKET).upload(path(ctx,hash),new Blob([blob],{type:'application/octet-stream'}),{contentType:'application/octet-stream',upsert:false,cacheControl:'0'});
    check(ctx);
    if(error){
      if(String(error.statusCode||error.status)==='409'||/already exists|duplicate/i.test(error.message||'')){
        await download(ctx,hash,blob.size);
      }else throw error;
    }
    known.add(hash);
  }
  function mediaRefs(x){
    const refs=new Map();
    for(const h of [...x.highlights,...(x.originalHighlights||[])]){
      for(const [kind,id] of [['photo',h.photoId],['audio',h.audioId]]){
        if(!id)continue;
        if(!MEDIAID.test(id))throw Error(NE.t("Ongeldige mediaverwijzing."));
        refs.set(kind+':'+id,{kind,id});
      }
    }
    return [...refs.values()].sort((a,b)=>(a.kind+':'+a.id).localeCompare(b.kind+':'+b.id));
  }
  function isManifest(p){return p&&p.format===FORMAT&&typeof p.deleted==='boolean'&&(p.deleted||HASH.test(p.hash)&&Number.isSafeInteger(p.size)&&p.size>=0&&p.size<=MAX&&Array.isArray(p.media)&&p.media.length<=10000&&p.media.every(m=>m&&['photo','audio'].includes(m.kind)&&MEDIAID.test(m.id)&&HASH.test(m.hash)&&Number.isSafeInteger(m.size)&&m.size>=0&&m.size<=MAX&&typeof m.type==='string'&&m.type.length<=200));}
  function checkedRow(row,ctx){
    if(row.owner_id!==ctx.uid||!Number.isSafeInteger(Number(row.legacy_id))||!Number.isSafeInteger(Number(row.revision))||Number(row.revision)<1||!isManifest(row.payload))throw Error(NE.t("Onbekende cloudversie; er is niets overschreven."));
    return {...row,legacy_id:Number(row.legacy_id),revision:Number(row.revision)};
  }
  async function fetchRows(ctx){
    const rows=[];
    for(let offset=0;;offset+=100){
      check(ctx);
      const {data,error}=await ctx.client.from('nature_experiences').select('legacy_id,owner_id,revision,payload,updated_at').eq('owner_id',ctx.uid).order('legacy_id',{ascending:true}).range(offset,offset+99);
      check(ctx);if(error)throw error;
      rows.push(...data.map(row=>checkedRow(row,ctx)));
      if(data.length<100)break;
    }return rows;
  }
  async function freshRow(ctx,id){
    check(ctx);
    const {data,error}=await ctx.client.from('nature_experiences').select('legacy_id,owner_id,revision,payload,updated_at').eq('owner_id',ctx.uid).eq('legacy_id',id).maybeSingle();
    check(ctx);if(error)throw error;return data?checkedRow(data,ctx):null;
  }
  function choice(x,l,remote,hash){
    if(!remote){
      if(l?.rev!=null)return 'conflict';
      return x?'push':'forget';
    }
    const p=remote.payload;
    if(!x){
      if(l?.pendingDelete)return p.deleted?'adoptDeleted':l.rev===remote.revision?'delete':'conflict';
      if(p.deleted)return l?(l.tombstone&&l.rev===remote.revision?'same':'adoptDeleted'):'skip';
      return 'pull';
    }
    if(!p.deleted&&p.hash===hash)return l?.rev===remote.revision&&l.hash===hash&&!l.pendingDelete?'same':'pull';
    if(l?.rev==null)return 'conflict';
    if(l.rev===remote.revision){
      if(p.deleted)return 'conflict';
      return hash===l.hash?'same':'push';
    }
    if(hash===l.hash&&!l.pendingDelete)return p.deleted?'pullDeleted':'pull';
    return 'conflict';
  }
  function recordLink(id,row,deleted=false){return {owner:row.owner_id,rev:row.revision,hash:deleted?null:row.payload.hash,tombstone:deleted,pendingDelete:false}}
  async function adopt(ctx,b,row,experience,deleted=false){
    await commit(ctx,b,db=>{
      let next=withState(db,s=>{s.links[b.id]=recordLink(b.id,row,deleted)});
      if(deleted)next={...next,items:next.items.filter(x=>x.id!==b.id)};
      else if(experience){const existing=next.items.findIndex(x=>x.id===b.id),items=next.items.slice();if(existing<0)items.push(experience);else items[existing]=experience;next={...next,items};}
      return {next,id:experience||deleted?b.id:-1,changed:!!experience||deleted&&!!b.x};
    });
  }
  async function pull(ctx,b,row){
    const p=row.payload;if(p.deleted)return adopt(ctx,b,row,null,true);
    const blob=await download(ctx,p.hash,p.size);const x=JSON.parse(await blob.text());
    if(x.id!==b.id||!x.end)throw Error(NE.t("Cloudbeleving heeft een onjuiste identiteit."));
    hooks.validate(x);
    const refs=mediaRefs(x),descs=new Map(p.media.map(m=>[m.kind+':'+m.id,m]));
    if(refs.length!==p.media.length||refs.some(m=>!descs.has(m.kind+':'+m.id)))throw Error(NE.t("Cloudbeleving heeft onvolledige media."));
    for(const ref of refs){
      check(ctx);const m=descs.get(ref.kind+':'+ref.id),old=await hooks.readMedia(m.kind,m.id);
      if(old){if(old.size!==m.size||await sha(old)!==m.hash)throw Error(NE.t("Een lokaal mediabestand heeft een andere inhoud; niets overschreven."));}
      else{
        const data=await download(ctx,m.hash,m.size);
        check(ctx);
        await hooks.writeMedia(m.kind,m.id,new Blob([data],{type:m.type}));
      }
    }
    await adopt(ctx,b,row,x,false);
  }
  async function push(ctx,b,remote,deleted=false){
    const x=b.x?JSON.parse(b.x):null;
    let payload={format:FORMAT,deleted:true,place:x?.place||link(b.id)?.place||remote?.payload?.place||'',start:x?.start||link(b.id)?.start||remote?.payload?.start||null};
    if(!deleted){
      if(!x?.end)throw Error(NE.t("Beleving is niet afgerond."));
      hooks.validate(x);
      const known=new Set(remote&&!remote.payload.deleted?[remote.payload.hash,...remote.payload.media.map(m=>m.hash)]:[]);
      const rb=recordBlob(x),hash=await sha(rb);if(rb.size>MAX)throw Error(NE.t("Beleving groter dan 50 MB; blijft lokaal."));
      const media=[];
      for(const ref of mediaRefs(x)){
        check(ctx);const blob=await hooks.readMedia(ref.kind,ref.id);
        if(!(blob instanceof Blob))throw Error(NE.t("Een origineel mediabestand ontbreekt op dit apparaat. Deze beleving is niet geüpload."));
        if(blob.size>MAX)throw Error(NE.t("Een mediabestand is groter dan 50 MB; beleving blijft lokaal."));
        const mh=await sha(blob);
        await upload(ctx,mh,blob,known);media.push({...ref,hash:mh,size:blob.size,type:blob.type||'application/octet-stream'});
      }
      await upload(ctx,hash,rb,known);
      payload={format:FORMAT,deleted:false,hash,size:rb.size,media,place:String(x.place||'').slice(0,200),start:x.start,end:x.end,count:x.highlights.length};
    }
    check(ctx);if(!still(b,hooks.data()))throw paused();
    let result;
    if(remote){
      result=await ctx.client.from('nature_experiences').update({payload}).eq('owner_id',ctx.uid).eq('legacy_id',b.id).eq('revision',remote.revision).select('legacy_id,owner_id,revision,payload,updated_at').maybeSingle();
    }else{
      result=await ctx.client.from('nature_experiences').insert({owner_id:ctx.uid,legacy_id:b.id,payload}).select('legacy_id,owner_id,revision,payload,updated_at').single();
    }
    check(ctx);
    if(result.error||!result.data){if(result.error?.code==='23505'||!result.data&&!result.error)throw Error(NE.t("Een ander apparaat heeft deze beleving gewijzigd. Synchroniseer opnieuw."));throw result.error;}
    const row=checkedRow(result.data,ctx);await adopt(ctx,b,row,null,deleted);
  }
  function addConflict(b,row){
    const x=b.x?JSON.parse(b.x):null,l=b.l?JSON.parse(b.l):null;
    conflicts.push({id:b.id,basis:b,row,title:x?.place||l?.place||row?.payload?.place||NE.t("Beleving"),local:x?{start:x.start,end:x.end,count:x.highlights.length,place:x.place}:null,remote:row?.payload||null});
  }
  async function process(ctx,id,row){
    const b=basis(id),x=b.x?JSON.parse(b.x):null,l=b.l?JSON.parse(b.l):null;
    if(x&&!x.end)return;
    if(l&&l.owner!==ctx.uid){if(row)throw Error(NE.t("Een lokale beleving is al van een ander account; niet gekoppeld."));return;}
    if(x&&!l){return;} // Deferred or intentionally local data are never uploaded automatically.
    const hash=x?await sha(new Blob([b.x],{type:'application/octet-stream'})):null;
    check(ctx);if(!still(b,hooks.data()))throw paused();
    const action=choice(x,l,row,hash);
    switch(action){
      case 'same':case 'skip':return;
      case 'forget':return commit(ctx,b,db=>({next:withState(db,s=>{delete s.links[id]}),id:-1,changed:false}));
      case 'conflict':addConflict(b,row);return;
      case 'pull':return pull(ctx,b,row);
      case 'pullDeleted':case 'adoptDeleted':return adopt(ctx,b,row,null,true);
      case 'push':return push(ctx,b,row);
      case 'delete':return push(ctx,b,row,true);
    }
  }
  function safeMessage(e){
    const t=String(e?.message||NE.t("Onbekende fout")).replace(/[\r\n]/g,' ').slice(0,160);
    return /quota|insufficient|storage limit|exceed|402|413/i.test(t)?NE.t("Cloudopslag of bestandsgrootte is beperkt; gegevens blijven lokaal."):t;
  }
  async function prepareAutomatic(ctx){
    const current=hooks.data(),s=state(current),plan=automaticPlan(current,ctx.uid);
    if(enabled(ctx.uid,current)&&s.lastAccount===ctx.uid&&!plan.link.length&&!plan.review.length)return;
    const ok=await hooks.commit(db=>{
      if(ctx.uid!==uid||ctx.generation!==generation)return null;
      const p=automaticPlan(db,ctx.uid);
      return {next:withState(db,next=>{
        next.enabled[ctx.uid]=true;next.lastAccount=ctx.uid;
        for(const x of p.link){next.links[x.id]={owner:ctx.uid,rev:null,hash:null};delete next.deferred[x.id];}
        for(const x of p.review)next.deferred[x.id]='review';
      }),id:-1,changed:false};
    });
    if(!ok)throw paused();
  }
  async function run(){
    if(running||!hooks||!uid||!hooks.safe()||document.hidden||(hooks.isView()&&recoveryId!==null))return;
    if(!hooks.isView())recoveryId=null;
    const ctx=context();running=true;conflicts=[];problemCount=0;status=NE.t("Synchroniseren…");paint();
    let errors=[];
    try{
      await prepareAutomatic(ctx);
      if(ctx.generation!==generation||ctx.uid!==uid)throw paused();
      if(!navigator.onLine){status=NE.t("Offline · lokaal opgeslagen.");return;}
      const rows=await fetchRows(ctx),byId=new Map(rows.map(r=>[r.legacy_id,r]));
      const ids=new Set([...Object.entries(state().links).filter(([,l])=>l.owner===uid).map(([id])=>Number(id)),...rows.map(r=>r.legacy_id)]);
      for(const id of ids){
        check(ctx);
        try{await process(ctx,id,byId.get(id)||null);}catch(e){if(e.paused)throw e;errors.push((item(id)?.place||byId.get(id)?.payload?.place||NE.t("Beleving"))+': '+safeMessage(e));}
      }
      check(ctx);problemCount=errors.length;last=Date.now();
      status=errors.length?`${NE.t("Niet alles gesynchroniseerd.")} `+errors.length+` ${NE.t("beleving(en) vragen aandacht.")} `+errors.slice(0,3).join(' · '):conflicts.length?NE.t("Er zijn verschillende versies gevonden. Kies welke versie je wilt bewaren."):NE.t("Synchronisatie afgerond.");
    }catch(e){if(ctx.generation===generation){status=e.paused?NE.t("Synchronisatie gepauzeerd; lokaal opgeslagen."):`${NE.t("Niet gesynchroniseerd:")} `+safeMessage(e);problemCount=e.paused?0:1;}}
    finally{running=false;hooks.refresh?.();paint();}
  }
  async function enable(add){
    if(running||recoveryId!==null||!uid||!hooks.safe())return;
    const count=unlinked().length;
    if(add&&count&&!confirm(count+` ${NE.t("lokale beleving(en) toevoegen aan dit account? De route, gevoelens, foto’s en geluiden worden privé in je account bewaard.")}`))return;
    const ctx=context();
    try{
      const ok=await hooks.commit(db=>{
        if(ctx.generation!==generation||ctx.uid!==uid)return null;
        return {next:withState(db,s=>{s.enabled[ctx.uid]=true;s.lastAccount=ctx.uid;for(const x of db.items)if(x.end&&!s.links[x.id]){if(add){s.links[x.id]={owner:ctx.uid,rev:null,hash:null};delete s.deferred[x.id];}else{s.deferred[x.id]='local';}}}),id:-1,changed:false};
      });
      if(!ok)return;
      status=add?NE.t("Lokale belevingen gekoppeld."):NE.t("Niet-gekoppelde belevingen blijven lokaal.");paint();schedule(100);
    }catch(e){status=`${NE.t("Niet opgeslagen:")} `+safeMessage(e);paint();}
  }
  async function resolve(id,which){
    if(running||recoveryId!==null||!uid||!enabled()||!hooks.safe())return;
    const c=conflicts.find(v=>v.id===id);if(!c)return;
    const prompt=which==='local'?(c.local?NE.t("Deze lokale versie in je account bewaren? De cloudversie wordt vervangen."):NE.t("De beleving ook uit je account verwijderen?")):(c.remote?.deleted?NE.t("De verwijdering vanuit je account overnemen op dit apparaat?"):NE.t("De cloudversie ophalen en de eventuele lokale versie vervangen?"));
    if(!confirm(prompt+` ${NE.t("Maak eerst een back-up als je beide versies wilt bewaren.")}`))return;
    const ctx=context();running=true;status=NE.t("Gekozen versie verwerken…");paint();
    try{
      const b=basis(id),r=await freshRow(ctx,id);
      if(b.x!==c.basis.x||b.l!==c.basis.l||r?.revision!==c.row?.revision){status=NE.t("De gegevens zijn inmiddels gewijzigd. Synchroniseer opnieuw.");return;}
      if(which==='local'){await push(ctx,b,r,!b.x);}
      else if(r){await pull(ctx,b,r);}
      else{throw Error(NE.t("De cloudversie bestaat niet meer."));}
      conflicts=conflicts.filter(v=>v.id!==id);status=NE.t("Gekozen versie opgeslagen.");requested=true;
    }catch(e){status=`${NE.t("Niet verwerkt:")} `+safeMessage(e);}
    finally{running=false;hooks.refresh?.();paint();if(requested){requested=false;schedule(250);}}
  }
  async function preview(id){
    if(running||recoveryId!==null||!uid||!hooks.safe())return;
    const c=conflicts.find(v=>v.id===id);if(!c?.row||c.row.payload.deleted)return;
    const ctx=context();running=true;status=NE.t("Cloudversie ophalen om te vergelijken…");paint();
    try{
      const latest=await freshRow(ctx,id);
      if(!latest||latest.revision!==c.row.revision)throw Error(NE.t("Cloudversie is inmiddels gewijzigd. Synchroniseer opnieuw."));
      const x=JSON.parse(await (await download(ctx,latest.payload.hash,latest.payload.size)).text());
      hooks.validate(x);if(x.id!==id)throw Error(NE.t("Ongeldige cloudversie."));
      c.preview=x;status=NE.t("Vergelijk de inhoud; er is niets gewijzigd.");
    }catch(e){status=`${NE.t("Niet opgehaald:")} `+safeMessage(e);}
    finally{running=false;paint();}
  }

  // Exceptional local recovery: verify both accounts, then change only a single
  // local linkage. Never read or modify the source account's cloud experiences.
  function beginRecovery(id){
    if(running||!uid||!hooks?.isView()||!hooks.safe()||!foreignItems().some(x=>x.id===id))return;
    if(!navigator.onLine){status=NE.t("Herstel vraagt internet. Je beleving blijft lokaal bewaard.");paint();return;}
    clearTimeout(timer);recoveryId=id;status='';paint();
  }
  function cancelRecovery(){
    if(running)return;
    recoveryId=null;status='';paint();schedule(250);
  }
  async function recover(event,id){
    event?.preventDefault();
    if(running||recoveryId!==id||!hooks?.isView()||!uid||!hooks.safe())return;
    const x=foreignItems().find(v=>v.id===id),old=link(id);
    if(!x||!old||!UUID.test(String(old.owner)))return;
    if(!navigator.onLine){status=NE.t("Herstel vraagt internet. Je beleving blijft lokaal bewaard.");paint();return;}
    const email=$('neRecoveryEmail')?.value.trim();
    const passwordEl=$('neRecoveryPassword');
    let password=passwordEl?.value||'';
    const consent=$('neRecoveryOwn')?.checked===true;
    if(passwordEl)passwordEl.value='';
    if(!email||!password||!consent)return;
    const ctx=context(),b=basis(id),origin=old.owner;
    const ensure=()=>{check(ctx);if(!hooks.isView()||recoveryId!==id||!still(b,hooks.data()))throw paused();};
    let temp=null,success=false;
    running=true;status=NE.t("Accounts controleren…");paint();
    try{
      ensure();
      // The destination is the currently authenticated user, not an email or
      // account id supplied in an input.
      const current=await ctx.client.auth.getUser();
      ensure();
      if(current.error||current.data?.user?.id!==ctx.uid)throw Error(NE.t("Je huidige account kon niet worden bevestigd. Log opnieuw in."));
      const conf=window.NatureCloudConfig;
      if(!conf||!window.supabase?.createClient)throw Error(NE.t("Accountverbinding niet beschikbaar."));
      // Isolated memory-only client with a unique key: no cross-tab auth
      // broadcasts to the real app and no password/session saved to disk.
      temp=window.supabase.createClient(conf.url,conf.publishableKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'nature-recovery-'+crypto.randomUUID()}});
      const authPromise=temp.auth.signInWithPassword({email,password});
      password='';
      const verify=await authPromise;
      ensure();
      if(verify.error||!verify.data?.session||!verify.data?.user?.id)throw Error(NE.t("Het oude account kon niet worden bevestigd. Controleer het e-mailadres en wachtwoord."));
      if(verify.data.user.id!==origin)throw Error(NE.t("Dit is niet het account waaraan deze beleving gekoppeld is."));
      const verified=await temp.auth.getUser();
      ensure();
      if(verified.error||verified.data?.user?.id!==origin)throw Error(NE.t("Het oude account kon niet worden bevestigd. Controleer het e-mailadres en wachtwoord."));
      const recheck=await ctx.client.auth.getUser();
      ensure();
      if(recheck.error||recheck.data?.user?.id!==ctx.uid)throw Error(NE.t("Je huidige account kon niet worden bevestigd. Log opnieuw in."));
      await commit(ctx,b,db=>{
        if(!hooks.isView()||recoveryId!==id)return null;
        // Preserve the record and all media references, including the same id.
        // Discard only the OLD link, never turn it into a pending deletion.
        // The normal revision checker handles any destination collision.
        const next=withState(db,z=>{z.links[id]={owner:ctx.uid,rev:null,hash:null};delete z.deferred[id];});
        return {next,id:-1,changed:false};
      });
      if(ctx.generation===generation){success=true;recoveryId=null;status=NE.t("Koppeling hersteld. De beleving wordt nu met je huidige account gesynchroniseerd.");}
    }catch(e){
      if(ctx.generation===generation&&recoveryId===id)status=e.paused?NE.t("Herstel onderbroken. Er is niets aan de koppeling gewijzigd."):`${NE.t("Herstel niet gelukt:")} `+safeMessage(e);
    }finally{
      password='';
      // Scope local only: do not invalidate sessions on other devices.
      if(temp)try{await temp.auth.signOut({scope:'local'});}catch{}
      running=false;
      if(!hooks.isView())recoveryId=null;
      paint();
      if(success||recoveryId===null)schedule(250);
    }
  }
  function recoveryMarkup(items,btn){
    if(!items.length)return '';
    const chosen=items.find(x=>x.id===recoveryId);
    if(chosen){
      return `<section class="sync-conflict"><p><b>${esc(chosen.place||NE.t("Beleving"))}</b> · ${esc(dateTime(chosen.start))}</p><p>${NE.t("Huidig account:")} <b>${esc(accountEmail||NE.t("Ingelogd"))}</b></p><p class="muted">${NE.t("Bevestig het oude account met de inloggegevens daarvan. Je blijft ingelogd op je huidige account. Alleen de lokale koppeling verandert; bestaande cloudgegevens van het oude account worden niet gewijzigd.")}</p><p class="muted">${NE.t("Maak voor de zekerheid eerst een lokale back-up.")}</p>
        ${status?'<p class="account-notice" role="status">'+esc(NE.current(status))+'</p>':''}<form id="neRecoveryForm" onsubmit="NatureSync.recover(event,${chosen.id})"><label for="neRecoveryEmail">${NE.t("E-mailadres van het oude account")}</label><input id="neRecoveryEmail" type="email" autocomplete="off" required ${running?'disabled':''}><label for="neRecoveryPassword">${NE.t("Wachtwoord van het oude account")}</label><input id="neRecoveryPassword" type="password" autocomplete="off" required ${running?'disabled':''}><label><input id="neRecoveryOwn" type="checkbox" style="width:auto" required ${running?'disabled':''}> ${NE.t("Dit is mijn eigen beleving en ik wil de koppeling herstellen.")}</label><button class="wide" type="submit" ${running?'disabled':''}>${NE.t("Herstel koppeling")}</button></form><button class="wide alt" onclick="NatureSync.cancelRecovery()" ${running?'disabled':''}>${NE.t("Annuleren")}</button></section>`;
    }
    return `<section class="sync-conflict"><h2>${NE.t("Ander account")}</h2>${items.map(x=>'<div class="sync-preview-highlight"><p><b>'+esc(x.place||NE.t("Beleving"))+'</b> · '+esc(dateTime(x.start))+'</p>'+btn(NE.t("Herstel koppeling"),'NatureSync.beginRecovery('+x.id+')')+'</div>').join('')}</section>`;
  }
  function comparison(x){
    if(!x)return `<p>${NE.t("Niet aanwezig")}</p>`;
    const fields=[['Start',dateTime(x.start)],[NE.t("Einde"),dateTime(x.end)],[NE.t("Activiteit"),NE.choice('activity',x.activity)],[NE.t("Met wie"),NE.choice('company',x.company)],[NE.t("Reden"),NE.choice('reason',x.reason)],['Context',x.context],[NE.t("Hoop vooraf"),x.expect],[NE.t("Gevoel vooraf"),x.before],[NE.t("Gevoel achteraf"),x.after],[NE.t("Waardering"),x.rating],[NE.t("Pluspunten"),x.positive],[NE.t("Minpunten"),x.negative],[NE.t("Wat gebracht"),x.result],[NE.t("Terugblik"),x.review?.memory],[NE.t("GPS-punten"),x.route?.length]];
    return fields.filter(([,v])=>v!==undefined&&v!==null&&v!=='').map(([label,v])=>'<p><b>'+esc(label)+':</b> '+esc(v)+'</p>').join('')+`<b>${NE.t("Hoogtepunten")}</b>`+x.highlights.map(h=>'<div class="sync-preview-highlight">'+(h.photo?`<img alt="${NE.t("Hoogtepunt")}" src="`+esc(h.photo)+'">':'')+'<p>'+esc(h.note||NE.choice("type",h.type)||NE.t("Hoogtepunt"))+(h.audioId?` ${NE.t("· Geluid")}`:'')+'</p></div>').join('');
  }
  function dateTime(t){return Number.isFinite(t)?new Date(t).toLocaleString(NE.locale(),{dateStyle:'short',timeStyle:'short'}):'—'}
  function version(p,deleted=false){
    if(!p||deleted)return NE.t("Verwijderd / niet aanwezig");
    const min=Number.isFinite(p.end)&&Number.isFinite(p.start)?Math.max(0,Math.round((p.end-p.start)/60000)):'—';
    return esc(p.place||NE.t("Beleving"))+'<br>'+esc(dateTime(p.start))+' · '+min+' min · '+esc(p.count??'—')+` ${NE.t("hoogtepunten")}`;
  }
  function render(){
    if(!hooks?.isView())return;
    if(!uid){hooks.show(`<button class="back" onclick="NatureSync.home()">${NE.t("← Terug")}</button><h1>${NE.t("Synchronisatie")}</h1><section><p>${NE.t("Log eerst in bij je account. Zonder account blijft de app lokaal werken.")}</p></section>`);return;}
    const n=unlinked().length,review=reviewItems().length,on=enabled(),foreign=foreignItems();
    const btn=(label,fn)=>'<button class="wide alt" '+(running||recoveryId!==null?'disabled ':'')+'onclick="'+fn+'">'+label+'</button>';
    if(recoveryId!==null){
      if(foreign.some(x=>x.id===recoveryId)){
        hooks.show(`<button class="back" onclick="NatureSync.cancelRecovery()"${running?' disabled':''}>${NE.t("← Terug")}</button><h1>${NE.t("Koppeling herstellen")}</h1>`+recoveryMarkup(foreign,btn));
        return;
      }
      recoveryId=null;
    }
    let detail=conflicts.map(c=>'<section class="sync-conflict"><h2>'+esc(c.title)+`</h2><p class="muted">${NE.t("Verschillende versies. Er is niets automatisch overschreven.")}</p><div class="grid"><div><b>${NE.t("Dit apparaat")}</b><p>`+version(c.local)+`</p></div><div><b>${NE.t("Mijn account")}</b><p>`+version(c.remote,c.remote?.deleted)+'</p></div></div>'+(c.row&&!c.remote?.deleted?(c.preview?`<details open><summary>${NE.t("Inhoud van beide versies")}</summary><div class="grid sync-comparison"><div>`+comparison(c.basis.x?JSON.parse(c.basis.x):null)+'</div><div>'+comparison(c.preview)+'</div></div></details>':btn(NE.t("Vergelijk inhoud"),'NatureSync.preview('+c.id+')')):'')+btn(c.local?NE.t("Bewaar lokale versie"):NE.t("Verwijder ook uit account"),'NatureSync.resolve('+c.id+',\'local\')')+(c.row?btn(c.remote?.deleted?NE.t("Neem verwijdering over"):NE.t("Gebruik cloudversie"),'NatureSync.resolve('+c.id+',\'cloud\')'):'')+'</section>').join('');
    hooks.show(`<button class="back" onclick="NatureSync.home()">${NE.t("← Terug")}</button><h1>${NE.t("Synchronisatie")}</h1><section><h2>`+esc(summary())+`</h2><p class="muted">${NE.t("Je belevingen worden altijd eerst lokaal bewaard. Met synchronisatie zijn afgeronde belevingen privé beschikbaar op je andere apparaten. Je belevingen worden niet openbaar gemaakt. Verwijderde of vervangen cloudbestanden blijven in deze testversie nog in de privéopslag staan.")}</p><p><b>`+linked().length+`</b> ${NE.t("gekoppelde afgeronde beleving(en) ·")} <b>`+n+`</b> ${NE.t("nog niet gekoppeld.")}</p>`+(foreign.length?'<p class="muted">'+foreign.length+` ${NE.t("beleving(en) horen bij een ander account en worden niet gekoppeld.")}</p>`:'')+(review?'<p><b>'+review+` ${NE.t("lokale beleving(en) vragen een keuze.")}</b> ${NE.t("Bij een grotere historie, teruggezette back-up of wisseling van account wordt niet automatisch gekoppeld.")}</p>`:'')+(n?btn(`${NE.t("Koppel")} `+n+` ${NE.t("lokale beleving(en)")}`,'NatureSync.enable(true)'):'')+(review?btn(NE.t("Laat ongekoppelde belevingen lokaal"),'NatureSync.enable(false)'):'')+btn(NE.t("Synchroniseer nu"),'NatureSync.run()')+'<p class="account-notice" role="status">'+esc(NE.current(status)||(!navigator.onLine?NE.t("Offline · gegevens blijven lokaal."):on?NE.t("Klaar voor automatische synchronisatie."):NE.t("Automatische synchronisatie start zodra de app beschikbaar is.")))+'</p></section>'+recoveryMarkup(foreign,btn)+detail);
  }
  function paint(){updateHome();render();}
  function open(){if(!hooks||hooks.active())return;recoveryId=null;hooks.show('');render();schedule(500);}
  window.NatureSync={personalItems,configure,sessionChanged,summary,updateHome,markNew,markDelete,markRestored,deleteHint,schedule,run,enable,resolve,preview,beginRecovery,cancelRecovery,recover,open,home:()=>{recoveryId=null;hooks?.home();schedule(250);},/* deterministic planner for regression tests */choice};
})();
