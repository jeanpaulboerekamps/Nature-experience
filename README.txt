Nature Experience v0.6.8
Vervang de bestanden in dezelfde GitHub Pages repository. Maak eerst een JSON-back-up.
Nieuw: periodefilter, totalen en gemiddelden, drie emotionele meetmomenten, compacte individuele beleving met gekoppelde kaart en galerij, volledige foto, evaluatie met gevoelens.
Evaluatie blijft na een maand beschikbaar via Kijk terug; vroeg evalueren kan via de individuele beleving. Bestaande evaluaties kunnen aangevuld worden. Inzichten vergelijkt complete meetreeksen; overzicht toont beschikbare metingen met aantallen.
Lokale opslag en import/export blijven behouden. Import overschrijft bestaande belevingen niet. Kaarten vereisen internet; GPS op vergrendelde iOS blijft beperkt.

0.5.2: compact overzicht, aangepaste evaluatievraag en gevoelens vóór herbeleven; de bestaande meting na herbeleven blijft de dashboardmeting.

V0.5.4: IndexedDB voor belevingen; oude localStorage blijft als migratiekopie. Maak vooraf een JSON-back-up. Scherm aanhouden is optioneel; GPS op achtergrond niet gegarandeerd.

V0.5.4: Te late check-out en routecorrectie via Bewerken. Kies terugkeer naar start (30 m, na vertrek buiten 80 m), eindtijd of GPS-punt op kaart. Originele route en uitgesloten hoogtepunten/verdiepingen blijven bewaard. Ontbrekende GPS-punten worden niet gereconstrueerd. Maak eerst een JSON-back-up.

V0.5.5: juiste beleving bij routecorrectie, specifiekere validatiemeldingen en tijdvelden met seconden.

V0.5.6: eindtijd alleen via routecorrectie; hoogtepunt verwijderen via Bewerken, met bevestiging.

V0.5.7: werkelijke schermstatus in groen/rood, GPS-waarschuwing, nieuw hoogtepunt direct bij kaart, tekst vóór gelijkwaardige foto- en geluidsecties.

V0.5.8: drie acties naast de kaart tijdens de beleving; verdieping heeft een eigen scherm. Hoogtepunten zijn direct aanpasbaar tijdens de sessie, inclusief foto en geluid. De GPS-route, oorspronkelijke locatie en tijd van een aangepast hoogtepunt blijven behouden. Gevoelens leren alleen van gekozen woorden en expliciet opgegeven eigen woorden; oude toelichtingen die als keuze terechtkwamen worden uit de suggesties gefilterd zonder de oude toelichting te verwijderen.

V0.5.9: totale en gemiddelde afstand in Overzicht en Inzichten, op basis van de gekozen periode en belevingen met minimaal twee GPS-punten. In het dashboard van één beleving toont een geselecteerd hoogtepunt foto, tekst, type en eventueel geluid naast de kaart. Klik op een leeg stuk kaart of op Overzicht om terug te keren naar de belevingsgegevens.

V0.6.0: check-in- en check-outgegevens kunnen via Bewerken achteraf worden aangevuld of gewijzigd: naam/locatie, begintijd, activiteit, gezelschap, reden, verwachting, eindtijd via routecorrectie, waardering, grootste hoogtepunt, plus- en minpunten, opbrengst en voorkeur voor later openbaar delen (lokaal). Emoticons, gevoelswoorden en toelichtingen bij check-in en check-out blijven ongewijzigd. Bestaande GPS-punten en weer worden niet gewijzigd bij gewone tekstcorrecties.

V0.6.1: bij check-in en bewerken zijn Gesprek (reden) en Zakelijk contact (met wie) toegevoegd. In het detaildashboard vergroot een tik op de kaart deze schermvullend wanneer de gevoelens getoond worden. Een volgende tik op de kaart of Terug naar overzicht herstelt het gewone dashboard. Staat een hoogtepunt aan, dan herstelt de eerste tik op de kaart alleen het overzicht. Een hoogtepunt kiezen in de vergrote kaart brengt de normale detailindeling met dat hoogtepunt terug. Kaartcentrum en zoom blijven behouden.

V0.6.2: detaildashboard toont drie kengetallen (duur in uren en minuten, afstand, hoogtepunten). GPS-punten blijven geregistreerd maar hun aantal staat niet meer in het detaildashboard. Bij schermvullende kaart zoomt de route proportioneel mee op basis van de kaartafmetingen, zonder de oorspronkelijke veldgegevens te wijzigen. Bij verkleinen wordt de automatische zoomstap weer teruggenomen; handmatige zoom en kaartcentrum blijven behouden.

V0.6.3: optioneel vrij tekstveld Context bij check-in en bewerken (bijv. IVN-excursie of wandelen met Truus). Ingevulde context verschijnt in het detaildashboard en gaat mee in JSON-export/import. Oudere belevingen blijven bruikbaar zonder context. Gevoelens en GPS-gegevens blijven ongewijzigd.

V0.6.4: het individuele dashboard heeft één onderste balk met links alle klikbare hoogtepunten en rechts de algemene gegevens van check-in, check-out, weer, verdiepingen en evaluatie. In het paneel naast de kaart staan alleen de gevoelens of een geselecteerd hoogtepunt. Algemene gegevens worden niet meer verborgen achter een uitklapmenu. Op smalle schermen staan de twee delen onder elkaar.

V0.6.5: de gevoelens staan per meetmoment als afzonderlijke woorden onder de emoticon, met de toelichting in hetzelfde vak. Sterwaardering en plus-/minpunten staan in hetzelfde paneel rechts naast de kaart. Het belangrijkste hoogtepunt wordt zichtbaar rood omlijnd in de galerij en op de kaart (indien een locatie bekend is) in plaats van als tekst bij de algemene gegevens. Selectie en kaartbediening blijven ongewijzigd.

V0.6.6: onderste dashboardbalk in drie kolommen: links hoop vooraf en wat het heeft gebracht, midden hoogtepunten, rechts algemene gegevens. Ook eerder opgeslagen eigen gevoelswoorden worden onder de emoticon meegenomen. Als er geen woorden zijn opgeslagen staat dit expliciet aangegeven; niet-evalueren wordt apart aangeduid. Er worden geen gevoelens achteraf ingevuld. Op smalle schermen staan de drie delen onder elkaar.

V0.6.7: Bewaar ook in Foto’s staat uitsluitend bij het bewerken van een opgeslagen hoogtepunt van een afgeronde beleving. Kies in het deelmenu Bewaar afbeelding; als delen niet beschikbaar is, download via Bestanden. Nieuwe foto’s worden waar mogelijk ook als origineel lokaal opgeslagen, naast de verkleinde kaartfoto. JPEG-bestanden krijgen ontbrekende opnamedatum en GPS uit het hoogtepunt of vastgelegde opnamemoment; bestaande bruikbare EXIF blijft behouden. Bij omzetting naar JPEG kan originele metadata verloren gaan. Als geen locatie bekend is, wordt geen GPS toegevoegd. Oude hoogtepunten hebben meestal alleen een verkleinde foto. Originele foto’s zitten in nieuwe JSON-back-ups; die kunnen aanzienlijk groter worden. Maak eerst een back-up en test de iOS-deelfunctie op het apparaat.

V0.6.8: opslag per beleving in dezelfde IndexedDB. De oude gegevens worden bij de eerste succesvolle schrijfactie automatisch en in één transactie omgezet; bij mislukking blijven ze behouden. Maak voor de update een JSON-back-up, verwijder geen websitegegevens en gebruik na de omzetting niet zomaar oudere appversies (die lezen deze nieuwe indeling niet). Hoogtepunten worden eerst met de verkleinde foto opgeslagen; pas daarna wordt geprobeerd de originele foto apart te bewaren. Een fout bij het origineel kan een reeds opgeslagen hoogtepunt niet meer ongedaan maken. GPS-schrijfacties worden samengevoegd wanneer een eerdere opslag nog bezig is; alle gemeten punten blijven in de actieve route. Bij een opslagfout blijft de invoer zichtbaar en wordt de onderliggende fout getoond. Maak zo nodig via de actieve beleving een back-up. Back-ups bevatten de actieve beleving, maar de normale import voegt alleen afgeronde belevingen toe.


V0.7.0 – fase 2b: optioneel account
Het startscherm heeft onderaan een aparte knop Account. De app blijft zonder account bruikbaar, ook offline. Je bestaande lokale belevingen, foto's, GPS-tracks, gevoelswoorden en back-ups worden niet gewijzigd of geüpload. Uitloggen verwijdert geen belevingen. Deze versie koppelt alleen de identiteit en een optionele profielnaam aan Supabase; synchronisatie volgt pas in de volgende fase.

Installatie: maak eerst een JSON-back-up van je belevingen. Pak de zip uit en upload alle bestanden naar de bestaande GitHub Pages-repository op dezelfde locatie als index.html. Vervang de oude bestanden (ook sw.js) door de nieuwe. Wacht op de groene Pages-deployment, sluit en heropen de app online en controleer V0.7.0 bovenaan. Verwijder geen websitegegevens.

Eenmalig in Supabase: Authentication > URL Configuration. Site URL en toegestane Redirect URL moeten zijn:
https://jeanpaulboerekamps.github.io/Nature-experience/
Laat e-mailbevestiging aan staan. Voor deze test gebruikt Supabase standaard de e-mailservice voor leden van de Supabase-organisatie; voor externe testers is later een eigen SMTP-maildienst nodig.

Test:
1. Gebruik de app zonder account en controleer of de oude belevingen nog zichtbaar zijn.
2. Open Account > Nieuw account aanmaken. Gebruik voor de test je eigen e-mailadres (het adres waarmee je Supabase gebruikt) en een wachtwoord van minimaal 8 tekens.
3. Bevestig je e-mailadres via de mail. Ga terug naar de app en log in. Als de bevestigingslink in Safari opent in plaats van de geïnstalleerde PWA, log daarna handmatig in de PWA in.
4. Sla een optionele profielnaam op. Kies Verbinding testen / profiel ophalen; de profielnaam en gebruikers-ID kunnen ook op de iPad worden opgehaald na inloggen met hetzelfde account.
5. Log uit en controleer dat je lokale belevingen onveranderd zichtbaar blijven.
6. Wachtwoord vergeten: vraag een nieuwe link aan; open die in dezelfde browser als de aanvraag. Als iOS de mail in Safari opent, vraag het herstel vanuit Safari aan en open de link daar. De app vraagt nooit naar je Supabase-beheerderswachtwoord of sleutel.

De officiële Supabase JavaScript SDK is lokaal toegevoegd (MIT-licentie, zie supabase-LICENSE.txt). In cloud-config.js staat uitsluitend de publieke publishable key, nooit een beheerders-/service-role key. Belevingen worden in deze fase niet gesynchroniseerd. De app zal een mislukte accountactie niet als geslaagd melden.


V0.7.1 – afgeronde beleving verwijderen
Open Dashboard > Belevingen > de betreffende beleving en kies onderaan Verwijderen. Bevestig de naam en datum. Alleen de gekozen lokale beleving wordt definitief verwijderd; andere belevingen blijven behouden. Ongebruikte originele foto’s en geluidsopnamen worden pas na succesvolle verwijdering opgeruimd; bestanden waarnaar andere belevingen verwijzen blijven behouden. Bij een opslagfout blijft de beleving staan. Een nog actieve beleving moet eerst worden uitgecheckt. Er is nog geen synchronisatie met andere apparaten. Maak voor installatie een back-up en bewaar die van het apparaat met de juiste gegevens apart.

V0.8.0 – fase 2c: synchronisatie van belevingen (eerste praktijktest).
Deze versie gebruikt het bestaande Supabase-account en de nieuwe privéopslag die al is ingericht. Installeer op beide apparaten alle bestanden uit de zip, inclusief sync.js en sw.js. Maak op beide eerst afzonderlijke JSON-back-ups (houd de goede iPad-back-up apart). Verwijder geen websitegegevens. Controleer V0.8.0 in het beginscherm.

Testvolgorde:
1. Begin op het apparaat met de juiste belevingen (bijv. iPad). Log in met je bestaande account. Kies Synchronisatie > Start en koppel [aantal] lokale belevingen. Er wordt expliciet om toestemming gevraagd. Laat de app online open totdat Synchronisatie afgerond verschijnt.
2. Open V0.8.0 op je iPhone, log in met hetzelfde account en kies Synchronisatie. Koppel de bestaande belevingen als die bij dit account horen, of schakel in zonder lokale koppeling (reeds aanwezige niet-gekoppelde lokale belevingen worden dan niet overschreven of geüpload). Controleer aantallen, route, foto's, geluid, gevoelens en evaluaties.
3. Bewerk een beleving op één apparaat, keer terug naar het dashboard of startscherm, laat synchroniseren, en kies op het andere apparaat Synchroniseer nu. De versie verschijnt daar ook.
4. Maak onderweg een beleving zonder internet. Check uit en keer terug naar een overzicht. Zodra je online bent en de app open hebt, synchroniseert een tijdens ingelogd/geactiveerd gebruik aangemaakte beleving automatisch.
5. Als je uitgelogd een nieuwe beleving maakt, blijft deze lokaal. Na inloggen kies je of je deze aan je account wilt koppelen.
6. Om een conflict te testen: schakel internet uit op beide apparaten, wijzig eenzelfde gekoppelde beleving op allebei en synchroniseer om de beurt. Bij een verschil zonder gemeenschappelijke ongewijzigde basis wordt niets automatisch overschreven: vergelijk de inhoud en kies de lokale of cloudversie. Maak vooraf een back-up als je beide varianten wilt bewaren.

Wat wordt gesynchroniseerd: afgeronde belevingen inclusief GPS-track, verkleinde foto's, aanwezige originele foto's, geluid, gevoelens, context, verdiepingen en evaluaties. Een ontbrekend origineel of bestand groter dan 50 MB kan synchronisatie van die beleving blokkeren; deze blijft dan lokaal en de fout verschijnt in Synchronisatie. Andere belevingen worden wel geprobeerd. Geplande belevingen, losse eigen woordenlijsten en de actieve GPS-sessie zelf worden nog niet tussen apparaten gesynchroniseerd. De app probeert automatisch te synchroniseren als deze open en zichtbaar is, online, en op een veilig overzichtsscherm staat (start, dashboard, account of synchronisatie). Tijdens een actieve beleving of bewerken wacht de synchronisatie; geen garantie op achtergrondwerk als iOS de app sluit.

De identiteit en toestemming zijn per account op dit apparaat, zonder dat gastgebruik een account vereist. Uitloggen verwijdert lokale gegevens niet. Op een gedeeld apparaat blijven lokaal opgeslagen belevingen dus zichtbaar; gegevens die bij een ander account horen worden niet automatisch overgedragen. JSON-back-ups bevatten geen synchronisatiemetadata of accountwachtwoorden; import blijft niet-overschrijvend. Definitief verwijderen van een gekoppelde beleving zet een verwijdermarkering klaar voor het gekoppelde account; een ongewijzigde versie op het andere apparaat volgt de verwijdering, maar bij afwijkingen komt een keuze. Verwijderde of vervangen cloudbestanden blijven in deze eerste testversie in de private opslag staan; er is nog geen fysieke opruiming of volledig-accountverwijderingsproces. Houd het opslaggebruik in de gaten.

Technisch: belevingen worden lokaal als eerste opgeslagen in IndexedDB. Ieder account heeft een eigen privémap in de Supabase Storage-bucket nature-private-sync, met SHA-256-bestandsnamen en downloadcontrole. Geen publiek toegankelijke URLs, geen geheime API-sleutel in de client. De database bewaart een kleine verwijzing met het legacy-ID, eigenaar en oplopend versienummer. Wijzigingen naar de cloud gebruiken een versievoorwaarde; twee apparaten kunnen elkaar niet ongemerkt overschrijven. De SQL-migratie is al op het bestaande project toegepast; je hoeft niets in Supabase uit te voeren. Controleer de echte e-mail/account-, netwerk- en iOS-werking op je apparaten, want de nieuwe synchronisatie is functioneel getest met gesimuleerde clients en de echte serverregels, niet met jouw belevingen.

V0.8.1 – dashboard, back-up en rustige automatische synchronisatie
- Leaflet 1.9.4 is nu lokaal meegeleverd met de kaartstijl, markerbestanden en licentie. De vorige externe integriteitswaarden waren verwisseld, waardoor de reservekaart werd gebruikt. Ook die reservekaart past nu altijd binnen de beschikbare kaartbreedte en -hoogte. Er staat één OpenStreetMap-vermelding buiten het kaartvlak. De interactieve kaart heeft weer zoomknoppen; de kaartachtergrond zelf vraagt nog internet.
- Dashboard: Gegevens overzetten heet nu Back-up maken / terugzetten. Back-ups blijven lokale JSON-bestanden met foto's en geluid en een datum/tijd in de naam. Terugzetten voegt ontbrekende afgeronde belevingen toe en overschrijft bestaande belevingen niet. Voor normaal gebruik op verschillende apparaten is een account met synchronisatie bedoeld. Nog niet gekoppelde teruggezette belevingen blijven lokaal tot je een bewuste keuze maakt.
- Synchronisatie is automatisch zodra je bent ingelogd, ook bij het openen van de app met een bestaande sessie. Er is geen aparte inschakelstap. Nieuwe ingelogde belevingen worden aan dat account gekoppeld, ook wanneer onderweg offline; upload volgt wanneer de app online en open op een overzichtsscherm is. Na opnieuw inloggen wordt een kleine nieuwe lokale historie (1–4 belevingen) automatisch gekoppeld als er geen twijfel over het account is. Bij 5 of meer ongekoppelde belevingen, teruggezette back-ups, mogelijk wisselen van account of een onbekende eerdere koppelkeuze na upgrade wordt eerst een keuze gevraagd. Je kunt ongekoppelde belevingen bewust lokaal laten; de app blijft dan niet om dezelfde keuze vragen. Bij een ander account gekoppelde belevingen worden nooit automatisch overgedragen.
- Op het startscherm en dashboard verschijnt alleen een synchronisatiemelding wanneer er een verschil, fout of koppelkeuze is. De volledige synchronisatiestatus en handmatige knop blijven bereikbaar via Account > Synchronisatie. Na een reeks downloads wordt een overzicht eenmaal vernieuwd met zoveel mogelijk behoud van de scrollpositie. Conflicten worden nog steeds vergeleken en nooit zomaar overschreven.
- De database en de cloudopslag zijn ongewijzigd. Geen Supabase-instelling nodig. Installeer op iPhone en iPad alle bestanden, inclusief leaflet-1.9.4.js, leaflet-1.9.4.css en alle meegeleverde PNG-bestanden. Controleer V0.8.1 en maak eerst een lokale back-up als reserve. Automatische synchronisatie, accountafscheiding, conflicten, offline gebruik, back-up terugzetten en beide kaartmodi zijn functioneel getest met gesimuleerde clients/DOM; de werkelijke iOS-layout en het netwerk worden nog in de praktijk getest.
