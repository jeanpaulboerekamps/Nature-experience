/* Nature Experience: optional identity and private sync session integration. */
(() => {
  'use strict';
  let client, hooks, session = null, ready = false, available = false, recovery = false;
  let mode = 'login', notice = '', email = '', busy = false, profile = null;
  let callbackPending = false;
  const PROFILE_FIELDS='user_id,display_name,bio,avatar_jpeg';
  const PROFILE_CACHE='nature-experience-profile-v1';
  let profileKnown=false, profileLoading=false, profileFailed=false, profileEpoch=0, avatarDraft=null, photoBusy=false, profileTimer=null;
  const byId = id => document.getElementById(id);
  const showing = () => hooks?.isAccount();
  const validSession = () => !!session?.user?.id;
  const validAvatar = v => typeof v==='string' && v.length<=160000 && v.startsWith('data:image/jpeg;base64,/9j/') && /^[A-Za-z0-9+/]*={0,2}$/.test(v.slice(23));
  function cleanProfile(row,uid){
    if(!row||row.user_id!==uid)return null;
    return {user_id:uid,display_name:String(row.display_name||'').slice(0,100),bio:String(row.bio||'').slice(0,500),avatar_jpeg:validAvatar(row.avatar_jpeg)?row.avatar_jpeg:null,is_shared:row.is_shared===true,share_current:row.share_current!==false};
  }
  function cacheProfile(){
    try{
      if(validSession()&&profile) localStorage.setItem(PROFILE_CACHE,JSON.stringify(profile));
      else localStorage.removeItem(PROFILE_CACHE);
    }catch{}
  }
  function readProfileCache(uid){
    try{
      let cached=JSON.parse(localStorage.getItem(PROFILE_CACHE)||'null');
      if(cached?.user_id===uid)return cleanProfile(cached,uid);
      localStorage.removeItem(PROFILE_CACHE);
    }catch{}
    return null;
  }
  const avatarHTML=(id,small=false)=>'<span class="profile-avatar'+(small?' profile-avatar-small':'')+'" id="'+id+'" aria-hidden="true"><span>🌿</span><img hidden alt=""></span>';
  function showAvatar(id,value){
    const box=byId(id);if(!box)return;
    const im=box.querySelector('img'),fallback=box.querySelector('span'),ok=validAvatar(value);
    if(ok)im.src=value;else im.removeAttribute('src');
    im.hidden=!ok;fallback.hidden=ok;
  }
  const homeMarkup = () => '<section class="account-strip"><div class="profile-identity">'+avatarHTML('neHomeAvatar',true)+'<div><b id="neHomeName">'+NE.t("Mijn account")+'</b><small id="neAccountStatus">'+NE.t("Optioneel · lokaal gebruiken kan altijd.")+'</small></div></div><button class="alt" onclick="NatureAccount.open()">Account</button></section>';
  function updateHome() {
    const s = byId('neAccountStatus'),name=byId('neHomeName');
    if(name)name.textContent=validSession()&&profile?.display_name?profile.display_name:NE.t("Mijn account");
    showAvatar('neHomeAvatar',validSession()?profile?.avatar_jpeg:null);
    if (s) s.textContent = validSession() ? NE.t("Ingelogd · belevingen worden eerst lokaal opgeslagen.") : NE.t("Optioneel · lokaal gebruiken kan altijd.");
  }
  function requestProfile(force=false){
    if(!validSession()||recovery||profileLoading||(!force&&profileKnown))return;
    clearTimeout(profileTimer);
    const epoch=profileEpoch;
    // Do not call Supabase APIs from inside onAuthStateChange.
    profileTimer=setTimeout(()=>{if(epoch===profileEpoch)refreshProfile(force)},0);
  }
  function setSession(next) {
    const uid=next?.user?.id||null,old=session?.user?.id||null;
    if(uid!==old){
      profileEpoch++;clearTimeout(profileTimer);profileKnown=false;profileLoading=false;profileFailed=false;photoBusy=false;
      profile=uid?readProfileCache(uid):null;avatarDraft=null;
    }
    session = next || null;
    if(!uid)cacheProfile();
    updateHome();
    window.NatureSync?.sessionChanged?.(client, session);
    window.NatureFriends?.sessionChanged?.(client, session);
    if(uid!==old&&showing()&&ready&&!busy)render();
    if(uid&&!profileKnown)requestProfile();
  }
  function feedback(t) {
    notice = t || '';
    const n = byId('neAuthNotice');
    if (n) { n.textContent = NE.current(notice); n.hidden = !notice; }
  }
  function message(error) {
    const code = error?.code;
    if (code === '40001' || code === '23505') return NE.t("Je profiel is op een ander apparaat gewijzigd. Open Account opnieuw voordat je opslaat.");
    if (code === 'invalid_credentials') return NE.t("E-mailadres of wachtwoord is onjuist.");
    if (code === 'email_not_confirmed') return NE.t("Bevestig eerst je e-mailadres via de bevestigingsmail.");
    if (code === 'weak_password') return NE.t("Kies een sterker wachtwoord (minimaal 8 tekens).");
    if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' || error?.status === 429) return NE.t("Er zijn te veel verzoeken gedaan. Wacht even en probeer opnieuw.");
    if (code === 'email_address_not_authorized') return NE.t("Dit e-mailadres kan nog geen testmail ontvangen. Gebruik voor deze eerste test het adres van je Supabase-account.");
    if (code === 'flow_state_not_found' || code === 'flow_state_expired') return NE.t("De link is verlopen of geopend in een andere browser. Vraag een nieuwe link aan en open die in dezelfde browser.");
    if (!navigator.onLine || error?.name === 'AuthRetryableFetchError') return NE.t("Geen verbinding. Probeer opnieuw wanneer je internet hebt.");
    return NE.t("Dit is niet gelukt. Controleer je verbinding en probeer opnieuw.");
  }
  const back = () => `<button class="back" onclick="NatureAccount.home()">${NE.t("← Terug")}</button>`;
  const hints = () => `<p class="muted">${NE.t("Een account is niet verplicht. Je lokale belevingen blijven op dit apparaat, ook na uitloggen. Na inloggen synchroniseren afgeronde belevingen automatisch privé met je account. Bij een grotere of onzekere lokale historie vragen we eerst of je die wilt koppelen.")}</p>`+localUse();
  const localUse = () => '<p class="muted">'+NE.t("Lokaal gebruik is bedoeld voor één gebruiker per apparaat. Bij uitloggen blijven je lokale belevingen zichtbaar op dit apparaat.")+'</p>';
  const publicProfileInfo = () => '<p class="muted">'+NE.t("Je account heeft een openbaar profiel voor andere ingelogde gebruikers. Je profielnaam, foto en Over mij zijn voor hen zichtbaar. Vul alleen in wat je wilt delen. Je e-mailadres, belevingen en gevoelens blijven privé.")+'</p>';
  const noticeMarkup = '<p id="neAuthNotice" class="account-notice" role="status" hidden></p>';
  function render() {
    if (!hooks || !showing()) return;
    if (!ready) {
      hooks.show(back()+`<h1>${NE.t("Mijn account")}</h1><section><p>${NE.t("Account verbinding voorbereiden…")}</p>`+hints()+'</section>');
      return;
    }
    if (!available) {
      hooks.show(back()+`<h1>${NE.t("Mijn account")}</h1><section><p>${NE.t("De accountfunctie is tijdelijk niet beschikbaar. De app werkt gewoon zonder account.")}</p>`+hints()+'</section>');
      return;
    }
    if (validSession() && !recovery) {
      hooks.show(back()+'<h1>'+NE.t("Mijn account")+'</h1><button type="button" class="wide alt" onclick="NatureFriends.open(\'account\')">👥 '+NE.t("Mijn natuurmaatjes")+'</button><section><div class="profile-identity">'+avatarHTML('neProfileAvatar')+'<div><h2 id="neProfileTitle">'+NE.t("Ingelogd")+'</h2><small>'+NE.t("E-mailadres (privé)")+'</small><p id="neEmail"></p></div></div>'+publicProfileInfo()+
        '<p id="neProfileState" class="muted" role="status"></p><button class="wide alt" id="neRetryProfile" hidden>'+NE.t("Opnieuw proberen")+'</button>'+
        '<label for="neName">'+NE.t("Openbare profielnaam (optioneel)")+'</label><input id="neName" maxlength="100" autocomplete="nickname" placeholder="'+NE.t("Jouw naam")+'"><small>'+NE.t("Met een profielnaam kunnen andere gebruikers je vinden.")+'</small>'+
        '<label for="neBio">'+NE.t("Over mij (optioneel)")+'</label><textarea id="neBio" maxlength="500" rows="4" placeholder="'+NE.t("Vertel iets over jezelf en je liefde voor de natuur…")+'"></textarea>'+
        '<label id="neAvatarLabel">'+NE.t("Profielfoto (optioneel)")+'</label><div class="profile-photo-edit" aria-labelledby="neAvatarLabel">'+avatarHTML('neEditAvatar')+'<div class="profile-photo-actions"><input type="file" id="neAvatarFile" accept="image/*" hidden><button type="button" class="alt" id="neChooseAvatar">'+NE.t("Foto kiezen")+'</button><button type="button" class="alt" id="neRemoveAvatar" hidden>'+NE.t("Foto verwijderen")+'</button></div></div>'+
        '<small>'+NE.t("De foto wordt verkleind en zonder opnamegegevens opgeslagen.")+'</small>'+
        '<p id="neProfileVisibility" class="muted" role="status" hidden></p>'+
        '<button class="wide" id="neSaveName">'+NE.t("Openbaar profiel opslaan")+'</button>'+noticeMarkup+
        '<details class="shared-profiles" id="neSharedProfiles"><summary>'+NE.t("Gebruikersprofielen")+'</summary><div id="neSharedList" role="status"></div><button class="alt wide" id="neSharedMore" hidden>'+NE.t("Meer profielen")+'</button></details>'+
        localUse()+'<hr class="profile-divider"><button class="wide alt" onclick="NatureSync.open()">'+NE.t("Extra handmatige synchronisatie")+'</button><small id="neSyncAccountStatus"></small><button class="wide alt" id="neLogout">'+NE.t("Uitloggen op dit apparaat")+'</button></section>');
      window.NatureSync?.updateHome?.();
      byId('neEmail').textContent = session.user.email || 'Account';
      populateProfile();
      if(!profileKnown&&!profileLoading&&!profileFailed)requestProfile();
      byId('neSaveName').onclick = () => perform(saveProfile);
      byId('neRetryProfile').onclick = () => refreshProfile(true);
      byId('neAvatarFile').onchange=chooseAvatar;
      byId('neChooseAvatar').onclick=()=>byId('neAvatarFile').click();
      byId('neSharedProfiles').ontoggle=()=>{if(byId('neSharedProfiles')?.open)loadSharedProfiles(true)};
      byId('neSharedMore').onclick=()=>loadSharedProfiles(false);
      byId('neRemoveAvatar').onclick=()=>{avatarDraft=null;byId('neAvatarFile').value='';showAvatar('neEditAvatar',null);controls()};
      byId('neLogout').onclick = () => perform(async () => {
        const {error} = await client.auth.signOut({scope:'local'});
        if (error) throw error;
        setSession(null); recovery = false; mode = 'login'; notice = NE.t("Uitgelogd. Je lokale belevingen zijn behouden."); render();
      });
    } else {
      const current = recovery ? 'recovery' : mode;
      const title = {login:NE.t("Inloggen"), register:NE.t("Account aanmaken"), reset:NE.t("Wachtwoord vergeten"), recovery:NE.t("Nieuw wachtwoord")}[current];
      const needsEmail = current !== 'recovery';
      const needsPassword = current !== 'reset';
      const newPassword = current === 'register' || current === 'recovery';
      const emailField = needsEmail ? `<label for="neAuthEmail">${NE.t("E-mailadres")}</label><input type="email" id="neAuthEmail" name="email" autocomplete="username" required autocapitalize="none" spellcheck="false">` : '';
      const passwordField = needsPassword ? '<label for="nePassword">'+(newPassword?NE.t("Nieuw wachtwoord"):NE.t("Wachtwoord"))+'</label><input id="nePassword" name="password" type="password" autocomplete="'+(newPassword?'new-password':'current-password')+'" required'+(newPassword?' minlength="8"':'')+'>' : '';
      const confirmField = newPassword ? `<label for="neConfirm">${NE.t("Herhaal wachtwoord")}</label><input id="neConfirm" name="confirm" type="password" autocomplete="new-password" minlength="8" required>` : '';
      const submit = {login:NE.t("Inloggen"),register:NE.t("Account aanmaken"),reset:NE.t("Stuur herstelmail"),recovery:NE.t("Wachtwoord opslaan")}[current];
      const links = current === 'login' ? `<button class="wide alt" onclick="NatureAccount.mode('register')">${NE.t("Nieuw account aanmaken")}</button><button class="wide alt" onclick="NatureAccount.mode('reset')">${NE.t("Wachtwoord vergeten")}</button>` : current === 'recovery' ? '' : `<button class="wide alt" onclick="NatureAccount.mode('login')">${NE.t("Naar inloggen")}</button>`;
      hooks.show(back()+'<h1>'+title+'</h1><section>'+hints()+(current==='register'?publicProfileInfo():'')+'<form id="neAuthForm">'+emailField+passwordField+confirmField+'<button type="submit" class="wide">'+submit+'</button></form>'+noticeMarkup+links+'</section>');
      if (needsEmail) byId('neAuthEmail').value = email;
      byId('neAuthForm').onsubmit = e => {
        e.preventDefault();
        if (busy) return;
        email = byId('neAuthEmail')?.value.trim() || email;
        let password = byId('nePassword')?.value || '';
        if (newPassword && password !== byId('neConfirm').value) { feedback(NE.t("De wachtwoorden zijn niet gelijk.")); return; }
        if (byId('nePassword')) byId('nePassword').value = '';
        if (byId('neConfirm')) byId('neConfirm').value = '';
        perform(async () => {
          if (current === 'register') {
            const {data,error} = await client.auth.signUp({email,password,options:{emailRedirectTo:window.NatureCloudConfig.redirectTo}});
            if (error) throw error;
            if (data.session) { setSession(data.session); notice = NE.t("Je bent ingelogd."); }
            else { mode = 'login'; notice = NE.t("Controleer je e-mail. Bevestig je adres via de link en log daarna in de app in."); }
          } else if (current === 'login') {
            const {data,error} = await client.auth.signInWithPassword({email,password});
            if (error) throw error;
            setSession(data.session); notice = NE.t("Inloggen gelukt.");
          } else if (current === 'reset') {
            const {error} = await client.auth.resetPasswordForEmail(email,{redirectTo:window.NatureCloudConfig.redirectTo});
            if (error) throw error;
            notice = NE.t("Als herstel mogelijk is, ontvang je een e-mail. Open de link in dezelfde browser waarin je deze aanvraag deed.");
          } else {
            const {error} = await client.auth.updateUser({password});
            if (error) throw error;
            recovery = false; mode = 'login'; notice = NE.t("Je wachtwoord is gewijzigd.");
          }
          password = '';
          render();
        });
      };
    }
    feedback(notice);
    controls();
  }
  function controls() {
    if (!showing()) return;
    document.querySelectorAll('#app button:not(.back), #neAuthForm input').forEach(el => {el.disabled = busy;});
    if(byId('neName')){
      const disabled=busy||photoBusy||profileLoading||!profileKnown;
      for(const id of ['neName','neBio','neAvatarFile','neChooseAvatar','neRemoveAvatar','neSaveName'])if(byId(id))byId(id).disabled=disabled;
      byId('neRemoveAvatar').hidden=!avatarDraft;
      byId('neChooseAvatar').textContent=NE.t(avatarDraft?'Foto wijzigen':'Foto kiezen');
      byId('neRetryProfile').hidden=!profileFailed;
      byId('neRetryProfile').disabled=busy||profileLoading;
      const status=byId('neProfileState');
      status.textContent=profileLoading||(!profileKnown&&!profileFailed)?NE.t("Profiel ophalen…"):profileFailed?NE.t("Profiel kon niet worden opgehaald. Probeer opnieuw wanneer je verbinding hebt."):photoBusy?NE.t("Profielfoto voorbereiden…"):'';
      status.hidden=!status.textContent;
    }
  }
  async function perform(fn) {
    if (busy || !available) return;
    busy = true; controls(); feedback(NE.t("Even wachten…"));
    try { await fn(); } catch(e) { feedback(message(e)); }
    finally { busy = false; controls(); }
  }
  function populateProfile(){
    if(!showing()||!byId('neName'))return;
    byId('neProfileTitle').textContent=profile?.display_name||NE.t("Ingelogd");
    byId('neName').value=profile?.display_name||'';
    byId('neBio').value=profile?.bio||'';
    avatarDraft=profile?.avatar_jpeg||null;
    showAvatar('neProfileAvatar',avatarDraft);showAvatar('neEditAvatar',avatarDraft);
    const visibility=byId('neProfileVisibility');
    visibility.textContent=!profileKnown||!profile?'':profile.is_shared?(profile.share_current?'':NE.t("Een eerdere versie van je openbare profiel is zichtbaar. Sla opnieuw op om deze bij te werken.")):NE.t("Je eerdere profiel was privé. Controleer de gegevens en sla het openbare profiel op om ze zichtbaar te maken.");
    visibility.hidden=!visibility.textContent;
    controls();
  }
  async function refreshProfile(force=false){
    if(!validSession()||recovery||profileLoading||(!force&&profileKnown))return;
    const uid=session.user.id,epoch=profileEpoch;
    profileLoading=true;profileFailed=false;controls();
    try{
      const stillCurrent=()=>epoch===profileEpoch&&session?.user?.id===uid;
      const readBoth=()=>Promise.all([client.from('nature_profiles').select(PROFILE_FIELDS).eq('user_id',uid).maybeSingle(),client.from('nature_shared_profiles').select(PROFILE_FIELDS).eq('user_id',uid).maybeSingle()]);
      let [result,shared]=await readBoth();
      if(result.error||shared.error)throw result.error||shared.error;
      if(!stillCurrent())return;
      // New accounts get a blank public profile; never publish an existing private profile silently.
      if(!shared.data&&(!result.data||(!result.data.display_name&&!result.data.bio&&!result.data.avatar_jpeg))){
        const {data,error}=await client.auth.getUser();
        if(error)throw error;
        if(!stillCurrent()||data?.user?.id!==uid)return;
        const created=await client.rpc('save_nature_profile_v084',{p_profile:{display_name:'',bio:'',avatar_jpeg:null},p_share:true,p_expected:result.data?{display_name:'',bio:'',avatar_jpeg:null,is_shared:false}:null});
        if(created.error&&!['40001','23505'].includes(created.error.code))throw created.error;
        if(!stillCurrent())return;
        [result,shared]=await readBoth();
        if(result.error||shared.error)throw result.error||shared.error;
        if(!stillCurrent())return;
        if(!result.data)throw Error('Profile creation not confirmed');
      }
      const own=cleanProfile(result.data,uid),published=cleanProfile(shared.data,uid);
      profile=own?{...own,is_shared:!!published,share_current:!published||['display_name','bio','avatar_jpeg'].every(k=>own[k]===published[k])}:null;profileKnown=true;cacheProfile();updateHome();
      populateProfile();
    }catch(e){
      if(epoch===profileEpoch){profileFailed=true;profileKnown=false;}
    }finally{
      if(epoch===profileEpoch){profileLoading=false;controls();}
    }
  }
  async function chooseAvatar(){
    const file=byId('neAvatarFile')?.files?.[0];if(!file||!profileKnown||busy||photoBusy)return;
    const uid=session?.user?.id,epoch=profileEpoch,el=byId('neAvatarFile');
    photoBusy=true;controls();
    let url;
    try{
      if(file.size>30*1024*1024)throw Error('Large image');
      url=URL.createObjectURL(file);
      const im=new Image();
      await new Promise((ok,no)=>{im.onload=ok;im.onerror=no;im.src=url;});
      const sw=im.naturalWidth,sh=im.naturalHeight,side=Math.min(sw,sh);if(!side)throw Error('Invalid image');
      const canvas=document.createElement('canvas');canvas.width=canvas.height=Math.min(320,side);
      const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(im,(sw-side)/2,(sh-side)/2,side,side,0,0,canvas.width,canvas.height);
      let value=canvas.toDataURL('image/jpeg',.78);
      if(!validAvatar(value))value=canvas.toDataURL('image/jpeg',.55);
      if(!validAvatar(value))throw Error('Invalid avatar');
      if(epoch!==profileEpoch||session?.user?.id!==uid||byId('neAvatarFile')!==el)return;
      avatarDraft=value;showAvatar('neEditAvatar',value);feedback('');
    }catch(e){
      if(epoch===profileEpoch&&byId('neAvatarFile')===el)feedback(NE.t("Deze foto kon niet worden verwerkt. Kies een andere afbeelding."));
    }finally{
      if(url)URL.revokeObjectURL(url);
      if(epoch===profileEpoch){photoBusy=false;if(byId('neAvatarFile')===el)el.value='';controls();}
    }
  }
  async function saveProfile(){
    if(!profileKnown||photoBusy||profileLoading)return;
    const uid=session?.user?.id,epoch=profileEpoch;
    const draft={display_name:byId('neName').value.trim().slice(0,100),bio:byId('neBio').value.trim().slice(0,500),avatar_jpeg:avatarDraft};
    const share=true;
    const base=profile?{display_name:profile.display_name,bio:profile.bio,avatar_jpeg:profile.avatar_jpeg,is_shared:profile.is_shared}:null;
    const {data,error}=await client.auth.getUser();
    if(error)throw error;
    if(!uid||data.user?.id!==uid||epoch!==profileEpoch||session?.user?.id!==uid)throw Error('Session changed');
    const change=await client.rpc('save_nature_profile_v084',{p_profile:draft,p_share:share,p_expected:base});
    if(change.error)throw change.error;
    if(epoch!==profileEpoch||session?.user?.id!==uid)return;
    profile=cleanProfile(change.data,uid);if(!profile||profile.is_shared!==share)throw Error('Profile save not confirmed');profileKnown=true;cacheProfile();updateHome();populateProfile();
    feedback(NE.t("Profiel opgeslagen."));
    if(byId('neSharedProfiles')?.open)loadSharedProfiles(true);
  }
  let sharedRequest=0;
  async function loadSharedProfiles(reset){
    const list=byId('neSharedList'),more=byId('neSharedMore'),details=byId('neSharedProfiles');
    if(!list||!more||!details?.open||!validSession())return;
    const token=++sharedRequest,epoch=profileEpoch,offset=reset?0:Number(list.dataset.offset||0);
    if(reset){list.replaceChildren();list.dataset.offset='0';}
    more.hidden=true;
    const status=document.createElement('p');status.className='muted';status.textContent=NE.t("Profielen ophalen…");list.append(status);
    try{
      const {data,error}=await client.from('nature_shared_profiles').select(PROFILE_FIELDS).order('display_name').order('user_id').range(offset,offset+19);
      if(error)throw error;
      if(epoch!==profileEpoch||token!==sharedRequest||list!==byId('neSharedList'))return;
      status.remove();
      for(const row of data||[]){
        const p=cleanProfile(row,row.user_id);if(!p)continue;
        const item=document.createElement('div');item.className='shared-profile-row';
        const avatar=document.createElement('span');avatar.className='profile-avatar profile-avatar-small';avatar.setAttribute('aria-hidden','true');
        if(p.avatar_jpeg){const im=document.createElement('img');im.alt='';im.src=p.avatar_jpeg;avatar.append(im);}else avatar.textContent='🌿';
        const copy=document.createElement('div'),name=document.createElement('b');name.textContent=p.display_name||NE.t("Naam niet ingevuld");copy.append(name);
        if(p.bio){const bio=document.createElement('p');bio.textContent=p.bio;copy.append(bio);}
        item.append(avatar,copy);list.append(item);
      }
      list.dataset.offset=String(offset+(data||[]).length);more.hidden=(data||[]).length<20;
      if(offset===0&&!data?.length){status.textContent=NE.t("Er zijn nog geen gebruikersprofielen.");list.append(status);}
    }catch{
      if(epoch===profileEpoch&&token===sharedRequest&&list===byId('neSharedList')){status.textContent=NE.t("Profielen konden niet worden opgehaald. Open dit overzicht opnieuw.");}
    }
  }
  function open() {
    if (!hooks || hooks.isActive()) return;
    const already=showing();
    if (!already) hooks.show('');
    if(!already&&validSession()&&!recovery&&!profileLoading){
      // A fresh read before editing avoids overwriting a newer profile from another device.
      profileKnown=false;profileFailed=false;requestProfile(true);
    }
    render();
  }
  function setMode(next) {
    if (!['login','register','reset'].includes(next) || busy || recovery) return;
    email = byId('neAuthEmail')?.value.trim() || email;
    mode = next; notice = ''; render();
  }
  async function start(options) {
    hooks = options;
    try {
      const config = window.NatureCloudConfig;
      if (!config || !window.supabase?.createClient || !config.publishableKey?.startsWith('sb_publishable_') || !config.url.startsWith('https://')) throw new Error('No account client');
      const u = new URL(location.href);
      callbackPending = u.searchParams.has('code') || u.searchParams.has('error') || /(?:^|[#&])(?:error|access_token|refresh_token|type)=/.test(u.hash);
      client = window.supabase.createClient(config.url,config.publishableKey,{auth:{flowType:'pkce',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:'nature-experience-account-v1'}});
      available = true;
      client.auth.onAuthStateChange((event,next) => {
        setSession(next);
        if (event === 'PASSWORD_RECOVERY') {
          recovery = true;
          notice = '';
          if (ready && !hooks.isActive()) open();
        }
        if (event === 'SIGNED_OUT' && !busy) {
          recovery = false;
          notice = NE.t("Je bent uitgelogd.");
          if (showing()) render();
        }
      });
      const {data,error} = await client.auth.getSession();
      if (!error) setSession(data.session);
      if (callbackPending && !validSession()) notice = NE.t("De link is verwerkt of kon niet op dit apparaat worden afgerond. Probeer in te loggen; vraag zo nodig een nieuwe link aan.");
    } catch (e) { available = false; }
    finally {
      ready = true;
      if (callbackPending) {
        try {
          const u = new URL(location.href);
          for (const k of ['code','error','error_code','error_description']) u.searchParams.delete(k);
          if (/(?:^|[#&])(?:error|access_token|refresh_token|type)=/.test(u.hash)) u.hash = '';
          history.replaceState(history.state,'',u.toString());
        } catch (_e) {}
      }
      updateHome();
      if (callbackPending && !hooks.isActive()) open();
      else if (showing()) render();
    }
  }
  window.addEventListener('online',()=>{if(!showing()||!profileKnown)requestProfile(true)});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!showing())requestProfile(true)});
  window.NatureAccount = {start,homeMarkup,updateHome,open,mode:setMode,home:()=>hooks?.home()};
})();
