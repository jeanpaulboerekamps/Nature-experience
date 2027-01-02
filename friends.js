/* Nature Experience - phase 3a: mutual nature companions. No experience access. */
(() => {
  'use strict';
  const TABLE='nature_friendships', FIELDS='id,requester_id,recipient_id,status,created_at';
  const PROFILE_FIELDS='user_id,display_name,bio,avatar_jpeg';
  const byId=id=>document.getElementById(id);
  const t=s=>NE.t(s);
  let hooks=null,client=null,uid=null,epoch=0,state=null;
  let homeCount=null,homeUpdated=0,countPending=null;
  const online=()=>navigator.onLine!==false;
  const current=s=>!!s&&s===state&&s.uid===uid&&hooks?.isView();
  const validAvatar=v=>typeof v==='string'&&v.length<=160000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(v);
  function node(tag,textValue='',className=''){
    const el=document.createElement(tag);if(textValue)el.textContent=textValue;if(className)el.className=className;return el;
  }
  function button(label,fn,primary=false){
    const el=node('button',t(label),primary?'':'alt');el.type='button';el.onclick=fn;return el;
  }
  function configure(options){hooks=options;}
  function homeMarkup(){
    return '<section id="neFriendsHome" class="friends-home" hidden><button type="button" class="alt wide" onclick="NatureFriends.open(\'home\')"><span>👥 '+t("Mijn natuurmaatjes")+'</span><b id="neFriendsBadge" class="friend-badge" hidden></b></button></section>';
  }
  function homeBadge(){
    const section=byId('neFriendsHome'),badge=byId('neFriendsBadge');if(!section||!badge)return;
    section.hidden=!uid;
    const count=online()?homeCount:null;
    badge.hidden=!(count>0);badge.textContent=count>0?String(count):'';
    if(count>0)badge.setAttribute('aria-label',count+' '+t("openstaande maatjesverzoeken"));
  }
  async function updateHome(force=false){
    homeBadge();
    if(!uid||!client||!byId('neFriendsHome')||!online()||document.hidden||countPending||(!force&&Date.now()-homeUpdated<30000))return;
    const user=uid,e=epoch,token={};countPending=token;
    try{
      const {count,error}=await client.from(TABLE).select('id',{count:'exact',head:true}).eq('recipient_id',user).eq('status','pending');
      if(error)throw error;
      if(epoch===e&&uid===user){homeCount=Number.isInteger(count)?count:null;homeUpdated=Date.now();homeBadge();}
    }catch{if(epoch===e){homeCount=null;homeUpdated=Date.now();homeBadge();}}
    finally{if(countPending===token)countPending=null;}
  }
  function sessionChanged(nextClient,session){
    client=nextClient;
    const next=session?.user?.id&&!session.user.is_anonymous?session.user.id:null;
    if(next!==uid){
      uid=next;epoch++;state=null;homeCount=null;homeUpdated=0;countPending=null;
      if(hooks?.isView())hooks.home();
    }
    homeBadge();
    // Supabase auth state callbacks must not await another Supabase request.
    const e=epoch;setTimeout(()=>{if(e===epoch)updateHome()},0);
  }
  const other=(r,s)=>r.requester_id===s.uid?r.recipient_id:r.requester_id;
  const relationFor=(s,id)=>s.relations.find(r=>other(r,s)===id);
  function profileName(p){return p?.display_name?.trim()||t("Profiel niet beschikbaar");}
  function setNotice(s,message=''){
    if(!current(s))return;s.notice=message;
    const n=byId('neFriendNotice');if(n){n.textContent=t(message);n.hidden=!message;}
  }
  function setSearchNotice(s,message=''){
    if(!current(s))return;const n=byId('neFriendSearchNotice');n.textContent=t(message);n.hidden=!message;
  }
  function setControls(s){
    if(!current(s))return;
    const locked=s.loading||s.busy||s.searching||!online();
    const refresh=byId('neFriendRefresh'),query=byId('neFriendQuery'),submit=byId('neFriendSubmit');
    if(refresh)refresh.disabled=locked;
    if(query)query.disabled=s.loading||s.busy||!online()||!s.loaded;
    if(submit)submit.disabled=locked||!s.loaded;
    document.querySelectorAll('#neFriendIncoming button,#neFriendAccepted button,#neFriendOutgoing button,#neFriendResults button').forEach(el=>{
      el.disabled=locked||!s.loaded||el.dataset.unavailable==='yes';
    });
  }
  function person(s,p,relation,kind){
    const card=node('div','','friend-person');
    const line=node('div','','friend-identity'),avatar=node('span','','profile-avatar profile-avatar-small');
    avatar.setAttribute('aria-hidden','true');
    if(validAvatar(p?.avatar_jpeg)){const im=node('img');im.alt='';im.src=p.avatar_jpeg;avatar.append(im);}
    else avatar.textContent='🌿';
    const copy=node('div','','friend-copy');copy.append(node('b',profileName(p)));
    if(p?.bio)copy.append(node('p',String(p.bio).slice(0,500),'friend-bio'));
    line.append(avatar,copy);card.append(line);
    if(relation){
      const label=relation.status==='accepted'?'Natuurmaatje':relation.recipient_id===s.uid?'Verzoek ontvangen':'Verzoek verstuurd';
      if(kind==='search')card.append(node('small',t(label),'friend-tag'));
      else {
        const actions=node('div','','friend-actions');
        if(relation.status==='accepted'){
          actions.append(button("Natuurmaatje verwijderen",()=>change(s,'remove',relation)));
        }else if(relation.recipient_id===s.uid){
          const accept=button("Accepteren",()=>change(s,'accept',relation),true);
          actions.append(accept,button("Weigeren",()=>change(s,'decline',relation)));
        }else actions.append(button("Verzoek intrekken",()=>change(s,'cancel',relation)));
        card.append(actions);
      }
    }else if(kind==='search'){
      const invite=button("Uitnodigen als natuurmaatje",()=>change(s,'invite',p),true);
      if(!s.canInvite){invite.dataset.unavailable='yes';invite.disabled=true;}
      const actions=node('div','','friend-actions');actions.append(invite);card.append(actions);
    }
    return card;
  }
  function renderLists(s){
    if(!current(s))return;
    const groups=[
      ['neFriendIncoming',s.relations.filter(r=>r.status==='pending'&&r.recipient_id===s.uid),'Geen ontvangen verzoeken.'],
      ['neFriendAccepted',s.relations.filter(r=>r.status==='accepted'),'Je hebt nog geen natuurmaatjes.'],
      ['neFriendOutgoing',s.relations.filter(r=>r.status==='pending'&&r.requester_id===s.uid),'Geen verstuurde verzoeken.']
    ];
    for(const [id,rows,empty] of groups){
      const wrap=byId(id);wrap.replaceChildren();
      if(!s.loaded){wrap.append(node('p',t(s.loading?'Natuurmaatjes ophalen…':'Nog niet opgehaald.'),'muted'));continue;}
      if(!rows.length){wrap.append(node('p',t(empty),'muted'));continue;}
      for(const row of rows)wrap.append(person(s,s.profiles.get(other(row,s)),row,id));
    }
    const note=byId('neFriendProfileNeeded');note.hidden=!(s.loaded&&!s.canInvite);
    const results=byId('neFriendResults');results.replaceChildren();
    for(const p of s.results)results.append(person(s,p,relationFor(s,p.user_id),'search'));
    setControls(s);
  }
  async function fetchRelations(s){
    const rows=[];
    for(let offset=0;;offset+=100){
      const {data,error}=await client.from(TABLE).select(FIELDS).order('created_at',{ascending:false}).order('id').range(offset,offset+99);
      if(error)throw error;
      for(const row of data||[])if((row.requester_id===s.uid||row.recipient_id===s.uid)&&['pending','accepted'].includes(row.status))rows.push(row);
      if(!current(s)||(data||[]).length<100)break;
    }
    return rows;
  }
  async function fetchProfiles(s,rows){
    const ids=[...new Set(rows.map(r=>other(r,s)))],profiles=new Map();
    for(let i=0;i<ids.length;i+=20){
      if(!current(s))break;
      const {data,error}=await client.from('nature_shared_profiles').select(PROFILE_FIELDS).in('user_id',ids.slice(i,i+20));
      if(error)throw error;
      for(const p of data||[])if(ids.includes(p.user_id))profiles.set(p.user_id,p);
    }
    return profiles;
  }
  async function load(s){
    if(!current(s)||s.loading||s.busy)return;
    s.loading=true;s.loaded=false;s.results=[];setSearchNotice(s,'');renderLists(s);
    if(!online()){
      s.loading=false;setNotice(s,"Geen internetverbinding. Natuurmaatjes ophalen of wijzigen kan zodra je online bent.");renderLists(s);return;
    }
    try{
      const [rows,own]=await Promise.all([fetchRelations(s),client.from('nature_shared_profiles').select('user_id,display_name').eq('user_id',s.uid).maybeSingle()]);
      if(own.error)throw own.error;if(!current(s))return;
      const profiles=await fetchProfiles(s,rows);if(!current(s))return;
      s.relations=rows;s.profiles=profiles;s.canInvite=!!own.data?.display_name?.trim();s.loaded=true;
      homeCount=rows.filter(r=>r.status==='pending'&&r.recipient_id===s.uid).length;homeUpdated=Date.now();homeBadge();
    }catch(e){if(current(s)){s.relations=[];s.profiles=new Map();setNotice(s,"Natuurmaatjes konden niet worden opgehaald. Probeer opnieuw.");}}
    finally{
      if(current(s)){
        s.loading=false;renderLists(s);
        if(s.loaded&&s.term)search(s,s.term);
      }
    }
  }
  async function search(s,term){
    if(!current(s)||!s.loaded||s.loading||s.busy||s.searching)return;
    term=String(term||'').trim().slice(0,100);s.term=term;s.results=[];
    if(term.length<2){renderLists(s);setSearchNotice(s,"Vul minstens twee tekens in om te zoeken.");return;}
    if(!online()){setNotice(s,"Geen internetverbinding. Natuurmaatjes ophalen of wijzigen kan zodra je online bent.");renderLists(s);return;}
    s.searching=true;setSearchNotice(s,"Profielen ophalen…");renderLists(s);
    try{
      // Treat wildcard characters literally, using the SDK's query encoding.
      const pattern='%'+term.replace(/[\\%_*]/g,'\\$&')+'%';
      const {data,error}=await client.from('nature_shared_profiles').select(PROFILE_FIELDS).neq('user_id',s.uid).ilike('display_name',pattern).order('display_name').order('user_id').limit(21);
      if(error)throw error;if(!current(s))return;
      s.results=(data||[]).filter(p=>p.user_id!==s.uid&&p.display_name?.trim()).slice(0,20);
      setSearchNotice(s,s.results.length?(data.length>20?"Meer resultaten gevonden. Zoek specifieker op de profielnaam.":''):"Geen gebruikersprofielen gevonden.");
    }catch{if(current(s))setSearchNotice(s,"Zoeken is niet gelukt. Probeer opnieuw.");}
    finally{if(current(s)){s.searching=false;renderLists(s);}}
  }
  async function change(s,action,target){
    if(!current(s)||!s.loaded||s.busy||s.loading||s.searching)return;
    if(!online()){setNotice(s,"Geen internetverbinding. Natuurmaatjes ophalen of wijzigen kan zodra je online bent.");return;}
    const source=action==='invite'?s.results.find(p=>p.user_id===target.user_id):s.relations.find(r=>r.id===target.id);
    if(!source)return;
    if(action==='invite'&&(!s.canInvite||source.user_id===s.uid||relationFor(s,source.user_id)))return;
    if(action==='accept'&&(source.recipient_id!==s.uid||source.status!=='pending'))return;
    if(action==='decline'&&(source.recipient_id!==s.uid||source.status!=='pending'))return;
    if(action==='cancel'&&(source.requester_id!==s.uid||source.status!=='pending'))return;
    if(action==='remove'&&(source.status!=='accepted'||!confirm(t("Wil je dit natuurmaatje verwijderen?"))))return;
    s.busy=true;setNotice(s,"Even wachten…");setControls(s);
    const success={invite:"Maatjesverzoek verstuurd.",accept:"Jullie zijn nu natuurmaatjes.",decline:"Verzoek geweigerd.",cancel:"Verzoek ingetrokken.",remove:"Natuurmaatje verwijderd."};
    try{
      const auth=await client.auth.getUser();
      if(auth.error)throw auth.error;if(!current(s)||auth.data?.user?.id!==s.uid)return;
      let res;
      if(action==='invite'){
        res=await client.from(TABLE).insert({requester_id:s.uid,recipient_id:source.user_id}).select(FIELDS).single();
      }else if(action==='accept'){
        res=await client.from(TABLE).update({status:'accepted'}).eq('id',source.id).eq('recipient_id',s.uid).eq('status','pending').select(FIELDS).single();
      }else{
        res=await client.from(TABLE).delete().eq('id',source.id).eq('status',source.status).select('id').single();
      }
      if(res.error)throw res.error;
      if(!res.data?.id||(action==='invite'&&res.data.status!=='pending')||(action==='accept'&&res.data.status!=='accepted'))throw Error('Change not confirmed');
      if(!current(s))return;
      setNotice(s,success[action]);homeUpdated=0;
    }catch(e){
      if(current(s))setNotice(s,e?.code==='23505'?"Er bestaat al een maatjesverzoek of verbinding.":e?.code==='42501'?"Dit verzoek is niet toegestaan. Controleer of beide gebruikers een openbaar profiel met naam hebben.":"De wijziging is niet bevestigd. Controleer het overzicht en probeer opnieuw.");
    }finally{
      if(current(s)){s.busy=false;await load(s);}else{homeUpdated=0;updateHome(true);}
    }
  }
  function open(origin='home'){
    if(!hooks||hooks.isActive())return;
    if(!uid||!client){hooks.account();return;}
    const s={uid,origin:origin==='account'?'account':'home',relations:[],profiles:new Map(),results:[],term:'',notice:'',loaded:false,loading:false,busy:false,searching:false,canInvite:false};state=s;
    hooks.show('<button class="back" id="neFriendBack">'+t(origin==='account'?"← Account":"← Terug")+'</button><div class="friends-heading"><h1>'+t("Mijn natuurmaatjes")+'</h1><button id="neFriendRefresh" type="button" class="alt">'+t("Vernieuwen")+'</button></div>'+
      '<p class="muted">'+t("Een maatjesverbinding is wederzijds. Je persoonlijke belevingen en gevoelens blijven privé.")+'</p>'+
      '<p id="neFriendNotice" class="account-notice" role="status" hidden></p>'+
      '<section class="friends-section"><h2>'+t("Ontvangen verzoeken")+'</h2><div id="neFriendIncoming"></div></section>'+
      '<section class="friends-section"><h2>'+t("Mijn natuurmaatjes")+'</h2><div id="neFriendAccepted"></div></section>'+
      '<section class="friends-section"><h2>'+t("Natuurmaatje zoeken")+'</h2><div id="neFriendProfileNeeded" class="friend-hint" hidden><p>'+t("Vul je openbare profielnaam in via Account voordat je een maatjesverzoek verstuurt.")+'</p><button class="alt" id="neFriendEditProfile">'+t("Naar mijn profiel")+'</button></div>'+
      '<form id="neFriendSearchForm" class="friends-search"><input type="search" id="neFriendQuery" maxlength="100" placeholder="'+t("Zoek op profielnaam")+'" aria-label="'+t("Zoek op profielnaam")+'" autocomplete="off"><button type="submit" id="neFriendSubmit">'+t("Zoeken")+'</button></form><p id="neFriendSearchNotice" class="muted" role="status" hidden></p><div id="neFriendResults"></div></section>'+
      '<section class="friends-section"><h2>'+t("Verstuurde verzoeken")+'</h2><div id="neFriendOutgoing"></div></section>');
    byId('neFriendBack').onclick=()=>{state=null;s.origin==='account'?hooks.account():hooks.home();};
    byId('neFriendEditProfile').onclick=()=>{state=null;hooks.account();};
    byId('neFriendRefresh').onclick=()=>{setNotice(s,'');load(s);};
    byId('neFriendSearchForm').onsubmit=e=>{e.preventDefault();search(s,byId('neFriendQuery').value);};
    load(s);
  }
  function reconnected(){
    if(document.hidden)return;
    if(current(state)&&!state.loading&&!state.busy&&!state.searching){setNotice(state,'');load(state);}
    updateHome(true);
  }
  window.addEventListener('online',reconnected);
  window.addEventListener('offline',()=>{homeBadge();if(current(state))setControls(state);});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)reconnected();});
  setInterval(()=>{if(!document.hidden&&!hooks?.isActive())updateHome();},30000);
  window.NatureFriends={configure,homeMarkup,updateHome,sessionChanged,open};
})();
