/* Nature Experience: optional identity and private sync session integration. */
(() => {
  'use strict';
  let client, hooks, session = null, ready = false, available = false, recovery = false;
  let mode = 'login', notice = '', email = '', busy = false, profile = null;
  let callbackPending = false;
  const byId = id => document.getElementById(id);
  const showing = () => hooks?.isAccount();
  const validSession = () => !!session?.user?.id;
  const homeMarkup = () => `<section class="account-strip"><div><b>${NE.t("Mijn account")}</b><small id="neAccountStatus">${NE.t("Optioneel · lokaal gebruiken kan altijd.")}</small></div><button class="alt" onclick="NatureAccount.open()">Account</button></section>`;
  function updateHome() {
    const s = byId('neAccountStatus');
    if (s) s.textContent = validSession() ? NE.t("Ingelogd · belevingen worden eerst lokaal opgeslagen.") : NE.t("Optioneel · lokaal gebruiken kan altijd.");
  }
  function setSession(next) {
    if (next?.user?.id !== session?.user?.id) profile = null;
    session = next || null;
    updateHome();
    window.NatureSync?.sessionChanged?.(client, session);
  }
  function feedback(t) {
    notice = t || '';
    const n = byId('neAuthNotice');
    if (n) { n.textContent = NE.current(notice); n.hidden = !notice; }
  }
  function message(error) {
    const code = error?.code;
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
  const hints = () => `<p class="muted">${NE.t("Een account is niet verplicht. Je lokale belevingen blijven op dit apparaat, ook na uitloggen. Na inloggen synchroniseren afgeronde belevingen automatisch privé met je account. Bij een grotere of onzekere lokale historie vragen we eerst of je die wilt koppelen.")}</p>`;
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
      hooks.show(back()+`<h1>${NE.t("Mijn account")}</h1><section><h2>${NE.t("Ingelogd")}</h2><p id="neEmail"></p><small>${NE.t("Gebruikers-ID")}</small><p class="account-id" id="neUserId"></p>`+hints()+
        `<label for="neName">${NE.t("Profielnaam (optioneel)")}</label><input id="neName" maxlength="100" autocomplete="nickname" placeholder="${NE.t("Jouw naam")}"><button class="wide" id="neSaveName">${NE.t("Profielnaam opslaan")}</button><button class="wide alt" id="neTest">${NE.t("Verbinding testen / profiel ophalen")}</button>`+noticeMarkup+
        `<button class="wide alt" onclick="NatureSync.open()">${NE.t("Synchronisatie")}</button><small id="neSyncAccountStatus"></small><button class="wide alt" id="neLogout">${NE.t("Uitloggen op dit apparaat")}</button></section>`);
      window.NatureSync?.updateHome?.();
      byId('neEmail').textContent = session.user.email || 'Account';
      byId('neUserId').textContent = session.user.id;
      byId('neName').value = profile?.display_name || '';
      byId('neSaveName').onclick = () => perform(() => loadProfile(true));
      byId('neTest').onclick = () => perform(() => loadProfile(false));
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
      hooks.show(back()+'<h1>'+title+'</h1><section>'+hints()+'<form id="neAuthForm">'+emailField+passwordField+confirmField+'<button type="submit" class="wide">'+submit+'</button></form>'+noticeMarkup+links+'</section>');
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
    document.querySelectorAll('#app button:not(.back), #neAuthForm input, #neName').forEach(el => {el.disabled = busy;});
  }
  async function perform(fn) {
    if (busy || !available) return;
    busy = true; controls(); feedback(NE.t("Even wachten…"));
    try { await fn(); } catch(e) { feedback(message(e)); }
    finally { busy = false; controls(); }
  }
  async function loadProfile(write) {
    const uid = session?.user?.id;
    const name = byId('neName')?.value.trim() || '';
    const {data,error} = await client.auth.getUser();
    if (error) throw error;
    if (!uid || data.user?.id !== uid || session?.user?.id !== uid) throw new Error('Session changed');
    const result = await client.from('nature_profiles').select('user_id,display_name').eq('user_id',uid).maybeSingle();
    if (result.error) throw result.error;
    if (session?.user?.id !== uid) throw new Error('Session changed');
    let row = result.data;
    if (write) {
      const change = row ? await client.from('nature_profiles').update({display_name:name}).eq('user_id',uid).select('user_id,display_name').single()
        : await client.from('nature_profiles').insert({user_id:uid,display_name:name}).select('user_id,display_name').single();
      if (change.error) throw change.error;
      row = change.data;
    }
    if (session?.user?.id !== uid) return;
    profile = row;
    if (byId('neName')) byId('neName').value = row?.display_name || '';
    feedback(write ? NE.t("Profielnaam opgeslagen.") : row ? NE.t("Verbinding werkt. Je profiel is opgehaald.") : NE.t("Verbinding werkt. Er is nog geen profielnaam opgeslagen."));
  }
  function open() {
    if (!hooks || hooks.isActive()) return;
    if (!showing()) hooks.show('');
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
  window.NatureAccount = {start,homeMarkup,updateHome,open,mode:setMode,home:()=>hooks?.home()};
})();
