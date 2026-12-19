import type { LocaleBundle } from '../i18n';

const bundle: LocaleBundle = {
  en: {
    'options.loading': 'Loading settings…',
    'options.title': 'Extension settings',
    'options.subtitle': "Your companion's home inside Chrome.",
    'options.language.title': 'Language',
    'options.language.desc': 'Choose the language used in the extension popup, side panel, this settings page and the floating companion.',
    'options.language.label': 'Extension language',
    'options.language.saved': 'Language saved.',
    'options.account.title': 'Account',
    'options.account.signedInAs': 'Signed in as',
    'options.account.planPremium': 'Premium plan',
    'options.account.planFree': 'Free plan',
    'options.account.wallet': 'Wallet: {coins} coins, {gems} gems',
    'options.account.open': 'Open PAWBIT',
    'options.account.syncNow': 'Sync now',
    'options.account.synced': 'Synced with the server.',
    'options.account.syncFailed': 'Sync failed',
    'options.account.signOut': 'Sign out',
    'options.account.signOutConfirm': 'Sign out of PAWBIT in this browser?',
    'options.account.signedOut': 'Signed out.',
    'options.account.signOutFailed': 'Could not sign out.',
    'options.account.notSignedIn':
      'You are not signed in. Click the PAWBIT icon in the Chrome toolbar to sign in or create an account. Your pets, inventory and progress live on the PAWBIT server and sync across devices.',
    'options.connection.title': 'Connection',
    'options.connection.desc':
      'The extension only talks to the server URL below. AI provider keys and payment secrets stay on the server and are never stored in the extension.',
    'options.connection.serverUrl': 'PAWBIT server URL',
    'options.connection.websiteUrl': 'PAWBIT website URL',
    'options.connection.save': 'Save connection',
    'options.connection.tokenNote':
      'Your sign-in token is stored locally and only sent to the server URL above. If you change the server, sign out and back in on the new one.',
    'options.connection.errServer': 'Server URL must start with http:// or https://',
    'options.connection.errWebsite': 'Website URL must start with http:// or https://',
    'options.connection.errAccess': 'Browser access to that server URL was not granted. Nothing was saved.',
    'options.connection.saved': 'Connection settings saved.',
    'options.overlay.title': 'Floating companion on websites',
    'options.overlay.toggle': 'Floating companion',
    'options.overlay.desc':
      'When enabled, a small pixel pet appears on http and https pages you visit, so you can see and interact with your companion while browsing. It is off by default and needs your permission for site access.',
    'options.overlay.errDenied':
      'Site access was not granted, so the floating companion stays off. You can try again any time.',
    'options.overlay.errRequest': 'Site access could not be requested.',
    'options.overlay.enabled':
      'Floating companion enabled. Open or refresh a website to meet your pet there.',
    'options.overlay.disabled': 'Floating companion disabled.',
    'options.overlay.siteAccess': 'Site access: {status}',
    'options.overlay.statusAsking': 'asking…',
    'options.overlay.statusGranted': 'granted',
    'options.overlay.statusNotGranted': 'not granted',
    'options.overlay.companion': 'Companion: {name}',
    'options.overlay.noCompanion': 'No companion yet',
    'options.overlay.willShow': 'Will show on allowed sites',
    'options.overlay.waitingAccess': 'Waiting for site access',
    'options.overlay.statusOff': 'Off',
    'options.overlay.usageNote':
      "On pages: drag the pet to move it, click it for a small care menu (snack, pet, water, hide on this site, open side panel). It never reads page content, forms, keystrokes or browsing history — only the site's hostname is checked locally against your exclusion list.",
    'options.overlay.excludedLabel':
      'Excluded sites (one hostname per line — subdomains are included automatically)',
    'options.overlay.excludedPlaceholder': 'mail.google.com\n*.bank.example\nintranet.company.com',
    'options.overlay.saveExcluded': 'Save excluded sites',
    'options.overlay.excludedNote':
      "The pet also never appears on Chrome's own pages or the Chrome Web Store.",
    'options.overlay.savedOne': 'Saved 1 excluded site.',
    'options.overlay.savedOther': 'Saved {count} excluded sites.',
    'options.overlay.size': 'Companion size',
    'options.overlay.sizeSmall': 'Small (72 px)',
    'options.overlay.sizeMedium': 'Medium (96 px)',
    'options.overlay.sizeLarge': 'Large (132 px)',
    'options.overlay.anim': 'Animation energy',
    'options.overlay.animCalm': 'Calm — slow and gentle',
    'options.overlay.animNormal': 'Normal — lively idle',
    'options.overlay.animLively': 'Lively — bouncy and wandering',
    'options.overlay.opacity': 'Transparency — {percent}%',
    'options.overlay.nudges': 'Gentle nudges while you browse',
    'options.overlay.nudgesDesc':
      "If you pause for a minute, your pet may show a small speech bubble when it is hungry, thirsty or missing you. It only uses your pet's real stats — never page content.",
    'options.overlay.nudgesOn': 'Gentle nudges on.',
    'options.overlay.nudgesOff': 'Gentle nudges off.',
    'options.overlay.resetPosition': 'Reset companion position',
    'options.overlay.positionReset': 'Companion position reset to the bottom-right corner.',
    'options.notif.title': 'Browser notifications',
    'options.notif.desc':
      'Notifications respect these switches. They are stored in the extension on this device, and reminders are sent at most once per condition every few hours.',
    'options.notif.reminders': 'Care reminders',
    'options.notif.remindersDesc':
      'A friendly nudge when your pet is hungry, thirsty, sleepy, bored or unwell.',
    'options.notif.achievements': 'Achievements and evolutions',
    'options.notif.achievementsDesc':
      'Celebrate newly unlocked achievements, hatches and evolutions from care actions.',
    'options.notif.events': 'Seasonal events',
    'options.notif.eventsDesc': 'One notice when a seasonal event like Winter Wonderland begins.',
    'options.notif.social': 'Friends and gifts',
    'options.notif.socialDesc': 'New friend requests, gifts and visits from your friends.',
    'options.notif.greeting': 'Browser startup greeting',
    'options.notif.greetingDesc': 'A short hello from your pet once a day when Chrome starts.',
    'options.perms.title': 'Permissions — what and why',
    'options.perms.storage':
      "Keeps your sign-in token, cached pet state and your extension preferences (overlay, exclusions, notifications) in Chrome's local storage.",
    'options.perms.sidePanel': "Shows the full PAWBIT companion experience in Chrome's side panel.",
    'options.perms.notifications':
      'Shows care reminders, achievement and evolution notices, and the optional startup greeting.',
    'options.perms.alarms':
      'Schedules the once-a-minute pet sync and the reminder check. MV3 service workers sleep, so alarms wake them briefly.',
    'options.perms.activeTab':
      "Lets the popup use the current tab's window when you open the side panel or the website.",
    'options.perms.scripting':
      'Injects the optional floating companion into a tab only after you enable it and grant site access. Nothing is injected while it is off.',
    'options.perms.localhost':
      'Lets the extension talk to the local PAWBIT API server. A different server URL needs your permission or CORS approval when you save it.',
    'options.perms.optionalSiteAccess': 'optional site access',
    'options.perms.optionalSiteAccessDesc':
      'Requested only when you turn on the floating companion. Used only to show and update the companion on pages you visit. No page text, forms, passwords, keystrokes or browsing history are read, stored or sent.',
    'options.footer.note':
      'PAWBIT Chrome Extension v1.0.0 · Local-first prefs, server-authoritative pet. Support and privacy requests:',
    'options.footer.privacy': 'Privacy policy',
    'options.footer.terms': 'Terms',
    'options.footer.cookies': 'Cookies',
  },
  fi: {
    'options.loading': 'Ladataan asetuksia…',
    'options.title': 'Laajennuksen asetukset',
    'options.subtitle': 'Kumppanisi koti Chromen sisällä.',
    'options.language.title': 'Kieli',
    'options.language.desc':
      'Valitse kieli, jota käytetään laajennuksen ponnahdusikkunassa, sivupaneelissa, tällä asetussivulla ja kelluvassa kumppanissa.',
    'options.language.label': 'Laajennuksen kieli',
    'options.language.saved': 'Kieli tallennettu.',
    'options.account.title': 'Tili',
    'options.account.signedInAs': 'Kirjautuneena',
    'options.account.planPremium': 'Premium-paketti',
    'options.account.planFree': 'Ilmainen paketti',
    'options.account.wallet': 'Lompakko: {coins} kolikkoa, {gems} timanttia',
    'options.account.open': 'Avaa PAWBIT',
    'options.account.syncNow': 'Synkronoi nyt',
    'options.account.synced': 'Synkronoitu palvelimen kanssa.',
    'options.account.syncFailed': 'Synkronointi epäonnistui',
    'options.account.signOut': 'Kirjaudu ulos',
    'options.account.signOutConfirm': 'Kirjaudutaanko PAWBITista ulos tässä selaimessa?',
    'options.account.signedOut': 'Kirjauduttu ulos.',
    'options.account.signOutFailed': 'Uloskirjautuminen epäonnistui.',
    'options.account.notSignedIn':
      'Et ole kirjautunut sisään. Napsauta PAWBIT-kuvaketta Chromen työkalurivillä kirjautuaksesi sisään tai luodaksesi tilin. Lemmikkisi, varastosi ja edistymisesi sijaitsevat PAWBIT-palvelimella ja synkronoituvat laitteiden välillä.',
    'options.connection.title': 'Yhteys',
    'options.connection.desc':
      'Laajennus keskustelee vain alla olevan palvelimen URL-osoitteen kanssa. Tekoälypalveluiden avaimet ja maksusalaisuudet pysyvät palvelimella eikä niitä koskaan tallenneta laajennukseen.',
    'options.connection.serverUrl': 'PAWBIT-palvelimen URL',
    'options.connection.websiteUrl': 'PAWBIT-verkkosivuston URL',
    'options.connection.save': 'Tallenna yhteys',
    'options.connection.tokenNote':
      'Kirjautumistunnuksesi tallennetaan paikallisesti ja lähetetään vain yllä olevaan palvelimen URL-osoitteeseen. Jos vaihdat palvelinta, kirjaudu ulos ja takaisin uuteen palvelimeen.',
    'options.connection.errServer': 'Palvelimen URL-osoitteen on alettava http:// tai https://',
    'options.connection.errWebsite': 'Verkkosivuston URL-osoitteen on alettava http:// tai https://',
    'options.connection.errAccess':
      'Selaimen käyttöoikeutta kyseiseen palvelimen URL-osoitteeseen ei myönnetty. Mitään ei tallennettu.',
    'options.connection.saved': 'Yhteysasetukset tallennettu.',
    'options.overlay.title': 'Kelluva kumppani verkkosivuilla',
    'options.overlay.toggle': 'Kelluva kumppani',
    'options.overlay.desc':
      'Kun tämä on käytössä, pieni pikselilemmikki ilmestyy vierailemillesi http- ja https-sivuille, jotta voit nähdä kumppanisi ja olla vuorovaikutuksessa sen kanssa selatessasi. Se on oletuksena pois päältä ja tarvitsee luvan sivuston käyttöoikeuteen.',
    'options.overlay.errDenied':
      'Sivuston käyttöoikeutta ei myönnetty, joten kelluva kumppani pysyy pois päältä. Voit yrittää uudelleen milloin tahansa.',
    'options.overlay.errRequest': 'Sivuston käyttöoikeutta ei voitu pyytää.',
    'options.overlay.enabled':
      'Kelluva kumppani otettu käyttöön. Avaa tai päivitä verkkosivu nähdäksesi lemmikkisi siellä.',
    'options.overlay.disabled': 'Kelluva kumppani poistettu käytöstä.',
    'options.overlay.siteAccess': 'Sivuston käyttöoikeus: {status}',
    'options.overlay.statusAsking': 'kysytään…',
    'options.overlay.statusGranted': 'myönnetty',
    'options.overlay.statusNotGranted': 'ei myönnetty',
    'options.overlay.companion': 'Kumppani: {name}',
    'options.overlay.noCompanion': 'Ei vielä kumppania',
    'options.overlay.willShow': 'Näkyy sallituilla sivustoilla',
    'options.overlay.waitingAccess': 'Odottaa sivuston käyttöoikeutta',
    'options.overlay.statusOff': 'Pois',
    'options.overlay.usageNote':
      'Sivuilla: vedä lemmikkiä siirtääksesi sitä, napsauta sitä pientä hoitovalikkoa varten (välipala, silittäminen, vesi, piilota tällä sivustolla, avaa sivupaneeli). Se ei koskaan lue sivun sisältöä, lomakkeita, näppäinpainalluksia tai selaushistoriaa — vain sivuston isäntänimi tarkistetaan paikallisesti poissulkuluetteloasi vasten.',
    'options.overlay.excludedLabel':
      'Poissuljetut sivustot (yksi isäntänimi per rivi — aliverkkotunnukset sisältyvät automaattisesti)',
    'options.overlay.excludedPlaceholder': 'mail.google.com\n*.bank.example\nintranet.company.com',
    'options.overlay.saveExcluded': 'Tallenna poissuljetut sivustot',
    'options.overlay.excludedNote':
      'Lemmikki ei myöskään koskaan näy Chromen omilla sivuilla tai Chrome Web Storessa.',
    'options.overlay.savedOne': 'Tallennettiin 1 poissuljettu sivusto.',
    'options.overlay.savedOther': 'Tallennettiin {count} poissuljettua sivustoa.',
    'options.overlay.size': 'Kumppanin koko',
    'options.overlay.sizeSmall': 'Pieni (72 px)',
    'options.overlay.sizeMedium': 'Keskikokoinen (96 px)',
    'options.overlay.sizeLarge': 'Suuri (132 px)',
    'options.overlay.anim': 'Animaation energisyys',
    'options.overlay.animCalm': 'Rauhallinen — hidas ja lempeä',
    'options.overlay.animNormal': 'Normaali — vilkas lepoasento',
    'options.overlay.animLively': 'Vilkas — pomppiva ja vaeltava',
    'options.overlay.opacity': 'Läpinäkyvyys — {percent} %',
    'options.overlay.nudges': 'Lempeitä vihjeitä selatessasi',
    'options.overlay.nudgesDesc':
      'Jos pidät tauon minuutin ajan, lemmikkisi voi näyttää pienen puhekuplan, kun se on nälkäinen, janoinen tai kaipaa sinua. Se käyttää vain lemmikkisi todellisia tilastoja — ei koskaan sivun sisältöä.',
    'options.overlay.nudgesOn': 'Lempeät vihjeet käytössä.',
    'options.overlay.nudgesOff': 'Lempeät vihjeet pois käytöstä.',
    'options.overlay.resetPosition': 'Palauta kumppanin sijainti',
    'options.overlay.positionReset': 'Kumppanin sijainti palautettu oikeaan alakulmaan.',
    'options.notif.title': 'Selaimen ilmoitukset',
    'options.notif.desc':
      'Ilmoitukset noudattavat näitä kytkimiä. Ne tallennetaan laajennukseen tällä laitteella, ja muistutukset lähetetään enintään kerran kutakin tilaa kohden muutaman tunnin välein.',
    'options.notif.reminders': 'Hoitomuistutukset',
    'options.notif.remindersDesc':
      'Ystävällinen vihje, kun lemmikkisi on nälkäinen, janoinen, unelias, tylsistynyt tai huonovointinen.',
    'options.notif.achievements': 'Saavutukset ja evoluutiot',
    'options.notif.achievementsDesc':
      'Juhli uusia saavutuksia, kuoriutumisia ja evoluutioita hoitotoimista.',
    'options.notif.events': 'Kausitapahtumat',
    'options.notif.eventsDesc':
      'Yksi ilmoitus, kun kausitapahtuma kuten Talvinen ihmemaa alkaa.',
    'options.notif.social': 'Ystävät ja lahjat',
    'options.notif.socialDesc': 'Uudet kaveripyynnöt, lahjat ja ystävien vierailut.',
    'options.notif.greeting': 'Selaimen käynnistystervehdys',
    'options.notif.greetingDesc':
      'Lyhyt tervehdys lemmikiltäsi kerran päivässä, kun Chrome käynnistyy.',
    'options.perms.title': 'Käyttöoikeudet — mitä ja miksi',
    'options.perms.storage':
      'Säilyttää kirjautumistunnuksesi, välimuistiin tallennetun lemmikin tilan ja laajennusasetuksesi (peitto, poissulut, ilmoitukset) Chromen paikallisessa tallennustilassa.',
    'options.perms.sidePanel':
      'Näyttää täyden PAWBIT-kumppanikokemuksen Chromen sivupaneelissa.',
    'options.perms.notifications':
      'Näyttää hoitomuistutukset, saavutus- ja evoluutioilmoitukset sekä valinnaisen käynnistystervehdyksen.',
    'options.perms.alarms':
      'Ajoittaa kerran minuutissa tapahtuvan lemmikkisynkronoinnin ja muistutusten tarkistuksen. MV3-taustatyöntekijät nukkuvat, joten herätykset herättävät ne hetkeksi.',
    'options.perms.activeTab':
      'Antaa ponnahdusikkunan käyttää nykyisen välilehden ikkunaa, kun avaat sivupaneelin tai verkkosivuston.',
    'options.perms.scripting':
      'Lisää valinnaisen kelluvan kumppanin välilehteen vain, kun olet ottanut sen käyttöön ja myöntänyt sivuston käyttöoikeuden. Mitään ei lisätä, kun se on pois päältä.',
    'options.perms.localhost':
      'Antaa laajennuksen keskustella paikallisen PAWBIT API -palvelimen kanssa. Eri palvelimen URL-osoite tarvitsee käyttöoikeutesi tai CORS-hyväksynnän, kun tallennat sen.',
    'options.perms.optionalSiteAccess': 'valinnainen sivuston käyttöoikeus',
    'options.perms.optionalSiteAccessDesc':
      'Pyydetään vain, kun otat kelluvan kumppanin käyttöön. Käytetään vain kumppanin näyttämiseen ja päivittämiseen vierailemillasi sivuilla. Sivujen tekstiä, lomakkeita, salasanoja, näppäinpainalluksia tai selaushistoriaa ei lueta, tallenneta tai lähetetä.',
    'options.footer.note':
      'PAWBIT Chrome -laajennus v1.0.0 · Paikalliset asetukset, palvelinpitoinen lemmikki. Tuki- ja tietosuojapyynnöt:',
    'options.footer.privacy': 'Tietosuojaseloste',
    'options.footer.terms': 'Ehdot',
    'options.footer.cookies': 'Evästeet',
  },
  tr: {
    'options.loading': 'Ayarlar yükleniyor…',
    'options.title': 'Uzantı ayarları',
    'options.subtitle': 'Dostunun Chrome içindeki evi.',
    'options.language.title': 'Dil',
    'options.language.desc':
      'Uzantı açılır penceresi, yan panel, bu ayarlar sayfası ve yüzen dost için kullanılacak dili seç.',
    'options.language.label': 'Uzantı dili',
    'options.language.saved': 'Dil kaydedildi.',
    'options.account.title': 'Hesap',
    'options.account.signedInAs': 'Giriş yapan:',
    'options.account.planPremium': 'Premium üyelik',
    'options.account.planFree': 'Ücretsiz plan',
    'options.account.wallet': 'Cüzdan: {coins} altın, {gems} elmas',
    'options.account.open': "PAWBIT'i aç",
    'options.account.syncNow': 'Şimdi eşitle',
    'options.account.synced': 'Sunucuyla eşitlendi.',
    'options.account.syncFailed': 'Eşitleme başarısız',
    'options.account.signOut': 'Çıkış yap',
    'options.account.signOutConfirm': 'Bu tarayıcıda PAWBIT oturumu kapatılsın mı?',
    'options.account.signedOut': 'Çıkış yapıldı.',
    'options.account.signOutFailed': 'Çıkış yapılamadı.',
    'options.account.notSignedIn':
      "Giriş yapmadın. Giriş yapmak veya hesap oluşturmak için Chrome araç çubuğundaki PAWBIT simgesine tıkla. Evcil hayvanların, envanterin ve ilerlemen PAWBIT sunucusunda tutulur ve cihazlar arasında eşitlenir.",
    'options.connection.title': 'Bağlantı',
    'options.connection.desc':
      'Uzantı yalnızca aşağıdaki sunucu adresiyle konuşur. Yapay zekâ sağlayıcı anahtarları ve ödeme sırları sunucuda kalır ve asla uzantıda saklanmaz.',
    'options.connection.serverUrl': 'PAWBIT sunucu adresi',
    'options.connection.websiteUrl': 'PAWBIT web sitesi adresi',
    'options.connection.save': 'Bağlantıyı kaydet',
    'options.connection.tokenNote':
      'Giriş jetonun yerel olarak saklanır ve yalnızca yukarıdaki sunucu adresine gönderilir. Sunucuyu değiştirirsen çıkış yapıp yeni sunucuya tekrar giriş yap.',
    'options.connection.errServer': 'Sunucu adresi http:// veya https:// ile başlamalı',
    'options.connection.errWebsite': 'Web sitesi adresi http:// veya https:// ile başlamalı',
    'options.connection.errAccess':
      'Bu sunucu adresine tarayıcı erişimi verilmedi. Hiçbir şey kaydedilmedi.',
    'options.connection.saved': 'Bağlantı ayarları kaydedildi.',
    'options.overlay.title': 'Web sitelerinde yüzen dost',
    'options.overlay.toggle': 'Yüzen dost',
    'options.overlay.desc':
      'Etkinleştirildiğinde ziyaret ettiğin http ve https sayfalarında küçük bir piksel evcil hayvan görünür; böylece gezinirken dostunu görebilir ve onunla etkileşebilirsin. Varsayılan olarak kapalıdır ve site erişimi için iznine ihtiyaç duyar.',
    'options.overlay.errDenied':
      'Site erişimi verilmedi, bu yüzden yüzen dost kapalı kalır. İstediğin zaman tekrar deneyebilirsin.',
    'options.overlay.errRequest': 'Site erişimi istenemedi.',
    'options.overlay.enabled':
      'Yüzen dost etkinleştirildi. Evcil hayvanınla orada buluşmak için bir web sitesini aç veya yenile.',
    'options.overlay.disabled': 'Yüzen dost devre dışı bırakıldı.',
    'options.overlay.siteAccess': 'Site erişimi: {status}',
    'options.overlay.statusAsking': 'isteniyor…',
    'options.overlay.statusGranted': 'verildi',
    'options.overlay.statusNotGranted': 'verilmedi',
    'options.overlay.companion': 'Dost: {name}',
    'options.overlay.noCompanion': 'Henüz dost yok',
    'options.overlay.willShow': 'İzin verilen sitelerde görünür',
    'options.overlay.waitingAccess': 'Site erişimi bekleniyor',
    'options.overlay.statusOff': 'Kapalı',
    'options.overlay.usageNote':
      "Sayfalarda: taşımak için evcil hayvanı sürükle, küçük bakım menüsü için tıkla (atıştırmalık, sevme, su, bu sitede gizle, yan paneli aç). Sayfa içeriğini, formları, tuş vuruşlarını veya gezinme geçmişini asla okumaz — yalnızca sitenin alan adı, dışlama listenle yerel olarak karşılaştırılır.",
    'options.overlay.excludedLabel':
      'Hariç tutulan siteler (her satıra bir alan adı — alt alan adları otomatik dahildir)',
    'options.overlay.excludedPlaceholder': 'mail.google.com\n*.bank.example\nintranet.company.com',
    'options.overlay.saveExcluded': 'Hariç tutulan siteleri kaydet',
    'options.overlay.excludedNote':
      "Evcil hayvan ayrıca Chrome'un kendi sayfalarında veya Chrome Web Store'da asla görünmez.",
    'options.overlay.savedOne': '1 hariç tutulan site kaydedildi.',
    'options.overlay.savedOther': '{count} hariç tutulan site kaydedildi.',
    'options.overlay.size': 'Dost boyutu',
    'options.overlay.sizeSmall': 'Küçük (72 px)',
    'options.overlay.sizeMedium': 'Orta (96 px)',
    'options.overlay.sizeLarge': 'Büyük (132 px)',
    'options.overlay.anim': 'Animasyon enerjisi',
    'options.overlay.animCalm': 'Sakin — yavaş ve nazik',
    'options.overlay.animNormal': 'Normal — canlı bekleyiş',
    'options.overlay.animLively': 'Hareketli — zıplayan ve gezen',
    'options.overlay.opacity': 'Saydamlık — %{percent}',
    'options.overlay.nudges': 'Gezinirken nazik dürtmeler',
    'options.overlay.nudgesDesc':
      'Bir dakika duraklarsan evcil hayvanın acıktığında, susadığında veya seni özlediğinde küçük bir konuşma balonu gösterebilir. Yalnızca evcil hayvanının gerçek istatistiklerini kullanır — asla sayfa içeriğini değil.',
    'options.overlay.nudgesOn': 'Nazik dürtmeler açık.',
    'options.overlay.nudgesOff': 'Nazik dürtmeler kapalı.',
    'options.overlay.resetPosition': 'Dostun konumunu sıfırla',
    'options.overlay.positionReset': 'Dostun konumu sağ alt köşeye sıfırlandı.',
    'options.notif.title': 'Tarayıcı bildirimleri',
    'options.notif.desc':
      'Bildirimler bu anahtarlara uyar. Bu cihazdaki uzantıda saklanır ve hatırlatıcılar her durum için birkaç saatte en fazla bir kez gönderilir.',
    'options.notif.reminders': 'Bakım hatırlatıcıları',
    'options.notif.remindersDesc':
      'Evcil hayvanın acıktığında, susadığında, uykulu, sıkılmış veya rahatsız olduğunda dostça bir dürtme.',
    'options.notif.achievements': 'Başarımlar ve evrimler',
    'options.notif.achievementsDesc':
      'Bakım eylemlerinden açılan yeni başarımları, yumurtadan çıkışları ve evrimleri kutla.',
    'options.notif.events': 'Mevsimsel etkinlikler',
    'options.notif.eventsDesc':
      'Kış Diyarı gibi mevsimsel bir etkinlik başladığında bir bildirim.',
    'options.notif.social': 'Arkadaşlar ve hediyeler',
    'options.notif.socialDesc': 'Yeni arkadaşlık istekleri, hediyeler ve arkadaşlarının ziyaretleri.',
    'options.notif.greeting': 'Tarayıcı açılış selamı',
    'options.notif.greetingDesc': 'Chrome açıldığında evcil hayvanından günde bir kez kısa bir merhaba.',
    'options.perms.title': 'İzinler — ne ve neden',
    'options.perms.storage':
      "Giriş jetonunu, önbelleğe alınmış evcil hayvan durumunu ve uzantı tercihlerini (yüzen dost, dışlamalar, bildirimler) Chrome'un yerel depolamasında tutar.",
    'options.perms.sidePanel':
      "Tam PAWBIT dost deneyimini Chrome'un yan panelinde gösterir.",
    'options.perms.notifications':
      'Bakım hatırlatıcılarını, başarım ve evrim bildirimlerini ve isteğe bağlı açılış selamını gösterir.',
    'options.perms.alarms':
      'Dakikada bir yapılan evcil hayvan eşitlemesini ve hatırlatıcı kontrolünü planlar. MV3 arka plan çalışanları uyur, bu yüzden alarmlar onları kısa süreliğine uyandırır.',
    'options.perms.activeTab':
      'Yan paneli veya web sitesini açtığında açılır pencerenin geçerli sekmenin penceresini kullanmasını sağlar.',
    'options.perms.scripting':
      'İsteğe bağlı yüzen dostu yalnızca etkinleştirdikten ve site erişimi verdikten sonra bir sekmeye enjekte eder. Kapalıyken hiçbir şey enjekte edilmez.',
    'options.perms.localhost':
      'Uzantının yerel PAWBIT API sunucusuyla konuşmasını sağlar. Farklı bir sunucu adresi kaydederken iznini veya CORS onayını gerektirir.',
    'options.perms.optionalSiteAccess': 'isteğe bağlı site erişimi',
    'options.perms.optionalSiteAccessDesc':
      'Yalnızca yüzen dostu açtığında istenir. Yalnızca ziyaret ettiğin sayfalarda dostu göstermek ve güncellemek için kullanılır. Sayfa metni, formlar, parolalar, tuş vuruşları veya gezinme geçmişi okunmaz, saklanmaz veya gönderilmez.',
    'options.footer.note':
      'PAWBIT Chrome Uzantısı v1.0.0 · Yerel öncelikli tercihler, sunucu otoriteli evcil hayvan. Destek ve gizlilik talepleri:',
    'options.footer.privacy': 'Gizlilik politikası',
    'options.footer.terms': 'Şartlar',
    'options.footer.cookies': 'Çerezler',
  },
  de: {
    'options.loading': 'Einstellungen werden geladen…',
    'options.title': 'Erweiterungseinstellungen',
    'options.subtitle': 'Das Zuhause deines Begleiters innerhalb von Chrome.',
    'options.language.title': 'Sprache',
    'options.language.desc':
      'Wähle die Sprache für das Popup, das Seitenpanel, diese Einstellungsseite und den schwebenden Begleiter.',
    'options.language.label': 'Sprache der Erweiterung',
    'options.language.saved': 'Sprache gespeichert.',
    'options.account.title': 'Konto',
    'options.account.signedInAs': 'Angemeldet als',
    'options.account.planPremium': 'Premium-Tarif',
    'options.account.planFree': 'Kostenloser Tarif',
    'options.account.wallet': 'Geldbörse: {coins} Münzen, {gems} Edelsteine',
    'options.account.open': 'PAWBIT öffnen',
    'options.account.syncNow': 'Jetzt synchronisieren',
    'options.account.synced': 'Mit dem Server synchronisiert.',
    'options.account.syncFailed': 'Synchronisierung fehlgeschlagen',
    'options.account.signOut': 'Abmelden',
    'options.account.signOutConfirm': 'In diesem Browser von PAWBIT abmelden?',
    'options.account.signedOut': 'Abgemeldet.',
    'options.account.signOutFailed': 'Abmelden nicht möglich.',
    'options.account.notSignedIn':
      'Du bist nicht angemeldet. Klicke in der Chrome-Symbolleiste auf das PAWBIT-Symbol, um dich anzumelden oder ein Konto zu erstellen. Deine Tiere, dein Inventar und dein Fortschritt liegen auf dem PAWBIT-Server und werden geräteübergreifend synchronisiert.',
    'options.connection.title': 'Verbindung',
    'options.connection.desc':
      'Die Erweiterung kommuniziert nur mit der unten stehenden Server-URL. KI-Anbieterschlüssel und Zahlungsgeheimnisse bleiben auf dem Server und werden nie in der Erweiterung gespeichert.',
    'options.connection.serverUrl': 'PAWBIT-Server-URL',
    'options.connection.websiteUrl': 'PAWBIT-Website-URL',
    'options.connection.save': 'Verbindung speichern',
    'options.connection.tokenNote':
      'Dein Anmeldetoken wird lokal gespeichert und nur an die oben stehende Server-URL gesendet. Wenn du den Server änderst, melde dich dort ab und wieder an.',
    'options.connection.errServer': 'Die Server-URL muss mit http:// oder https:// beginnen',
    'options.connection.errWebsite': 'Die Website-URL muss mit http:// oder https:// beginnen',
    'options.connection.errAccess':
      'Der Browserzugriff auf diese Server-URL wurde nicht erlaubt. Es wurde nichts gespeichert.',
    'options.connection.saved': 'Verbindungseinstellungen gespeichert.',
    'options.overlay.title': 'Schwebender Begleiter auf Websites',
    'options.overlay.toggle': 'Schwebender Begleiter',
    'options.overlay.desc':
      'Wenn aktiviert, erscheint ein kleines Pixelhaustier auf besuchten http- und https-Seiten, sodass du deinen Begleiter beim Surfen sehen und mit ihm interagieren kannst. Es ist standardmäßig ausgeschaltet und benötigt deine Erlaubnis für den Seitenzugriff.',
    'options.overlay.errDenied':
      'Der Seitenzugriff wurde nicht erlaubt, daher bleibt der schwebende Begleiter aus. Du kannst es jederzeit erneut versuchen.',
    'options.overlay.errRequest': 'Der Seitenzugriff konnte nicht angefragt werden.',
    'options.overlay.enabled':
      'Schwebender Begleiter aktiviert. Öffne oder aktualisiere eine Website, um dein Tier dort zu treffen.',
    'options.overlay.disabled': 'Schwebender Begleiter deaktiviert.',
    'options.overlay.siteAccess': 'Seitenzugriff: {status}',
    'options.overlay.statusAsking': 'wird gefragt…',
    'options.overlay.statusGranted': 'erteilt',
    'options.overlay.statusNotGranted': 'nicht erteilt',
    'options.overlay.companion': 'Begleiter: {name}',
    'options.overlay.noCompanion': 'Noch kein Begleiter',
    'options.overlay.willShow': 'Wird auf erlaubten Websites angezeigt',
    'options.overlay.waitingAccess': 'Wartet auf Seitenzugriff',
    'options.overlay.statusOff': 'Aus',
    'options.overlay.usageNote':
      'Auf Seiten: Ziehe das Tier, um es zu verschieben, klicke es für ein kleines Pflegemenü an (Snack, Streicheln, Wasser, auf dieser Website ausblenden, Seitenpanel öffnen). Es liest nie Seiteninhalte, Formulare, Tastatureingaben oder den Browserverlauf — nur der Hostname der Website wird lokal mit deiner Ausschlussliste abgeglichen.',
    'options.overlay.excludedLabel':
      'Ausgeschlossene Websites (ein Hostname pro Zeile — Subdomains werden automatisch einbezogen)',
    'options.overlay.excludedPlaceholder': 'mail.google.com\n*.bank.example\nintranet.company.com',
    'options.overlay.saveExcluded': 'Ausgeschlossene Websites speichern',
    'options.overlay.excludedNote':
      'Das Tier erscheint außerdem nie auf Chromes eigenen Seiten oder im Chrome Web Store.',
    'options.overlay.savedOne': '1 ausgeschlossene Website gespeichert.',
    'options.overlay.savedOther': '{count} ausgeschlossene Websites gespeichert.',
    'options.overlay.size': 'Größe des Begleiters',
    'options.overlay.sizeSmall': 'Klein (72 px)',
    'options.overlay.sizeMedium': 'Mittel (96 px)',
    'options.overlay.sizeLarge': 'Groß (132 px)',
    'options.overlay.anim': 'Animationsenergie',
    'options.overlay.animCalm': 'Ruhig — langsam und sanft',
    'options.overlay.animNormal': 'Normal — lebhaft im Leerlauf',
    'options.overlay.animLively': 'Lebhaft — hüpfend und umherwandernd',
    'options.overlay.opacity': 'Transparenz — {percent} %',
    'options.overlay.nudges': 'Sanfte Hinweise beim Surfen',
    'options.overlay.nudgesDesc':
      'Wenn du eine Minute pausierst, kann dein Tier eine kleine Sprechblase zeigen, wenn es hungrig, durstig oder einsam ist. Es nutzt nur die echten Werte deines Tieres — nie Seiteninhalte.',
    'options.overlay.nudgesOn': 'Sanfte Hinweise an.',
    'options.overlay.nudgesOff': 'Sanfte Hinweise aus.',
    'options.overlay.resetPosition': 'Position des Begleiters zurücksetzen',
    'options.overlay.positionReset': 'Position des Begleiters auf die untere rechte Ecke zurückgesetzt.',
    'options.notif.title': 'Browser-Benachrichtigungen',
    'options.notif.desc':
      'Benachrichtigungen richten sich nach diesen Schaltern. Sie werden in der Erweiterung auf diesem Gerät gespeichert, und Erinnerungen werden höchstens einmal pro Zustand alle paar Stunden gesendet.',
    'options.notif.reminders': 'Pflegeerinnerungen',
    'options.notif.remindersDesc':
      'Ein freundlicher Hinweis, wenn dein Tier hungrig, durstig, müde, gelangweilt oder unwohl ist.',
    'options.notif.achievements': 'Erfolge und Evolutionen',
    'options.notif.achievementsDesc':
      'Feiere neu freigeschaltete Erfolge, Schlüpfvorgänge und Evolutionen durch Pflegeaktionen.',
    'options.notif.events': 'Saisonale Ereignisse',
    'options.notif.eventsDesc':
      'Ein Hinweis, wenn ein saisonales Ereignis wie das Winterwunderland beginnt.',
    'options.notif.social': 'Freunde und Geschenke',
    'options.notif.socialDesc': 'Neue Freundschaftsanfragen, Geschenke und Besuche deiner Freunde.',
    'options.notif.greeting': 'Begrüßung beim Browserstart',
    'options.notif.greetingDesc':
      'Ein kurzes Hallo von deinem Tier einmal am Tag, wenn Chrome startet.',
    'options.perms.title': 'Berechtigungen — was und warum',
    'options.perms.storage':
      'Speichert dein Anmeldetoken, den zwischengespeicherten Tierstatus und deine Erweiterungseinstellungen (Overlay, Ausschlüsse, Benachrichtigungen) im lokalen Speicher von Chrome.',
    'options.perms.sidePanel':
      'Zeigt das vollständige PAWBIT-Begleitererlebnis im Seitenpanel von Chrome.',
    'options.perms.notifications':
      'Zeigt Pflegeerinnerungen, Erfolgs- und Evolutionshinweise sowie die optionale Startbegrüßung.',
    'options.perms.alarms':
      'Plant die minütliche Tiersynchronisierung und die Erinnerungsprüfung. MV3-Service-Worker schlafen, daher wecken Alarme sie kurz.',
    'options.perms.activeTab':
      'Ermöglicht dem Popup die Nutzung des Fensters des aktuellen Tabs, wenn du das Seitenpanel oder die Website öffnest.',
    'options.perms.scripting':
      'Fügt den optionalen schwebenden Begleiter nur dann in einen Tab ein, wenn du ihn aktivierst und den Seitenzugriff erlaubst. Solange er aus ist, wird nichts eingefügt.',
    'options.perms.localhost':
      'Ermöglicht der Erweiterung die Kommunikation mit dem lokalen PAWBIT-API-Server. Eine andere Server-URL benötigt beim Speichern deine Erlaubnis oder eine CORS-Freigabe.',
    'options.perms.optionalSiteAccess': 'optionaler Seitenzugriff',
    'options.perms.optionalSiteAccessDesc':
      'Wird nur angefragt, wenn du den schwebenden Begleiter einschaltest. Wird nur verwendet, um den Begleiter auf besuchten Seiten anzuzeigen und zu aktualisieren. Es werden keine Seiteninhalte, Formulare, Passwörter, Tastatureingaben oder Browserverläufe gelesen, gespeichert oder gesendet.',
    'options.footer.note':
      'PAWBIT Chrome-Erweiterung v1.0.0 · Lokale Einstellungen, servergeführtes Tier. Support- und Datenschutzanfragen:',
    'options.footer.privacy': 'Datenschutzerklärung',
    'options.footer.terms': 'Nutzungsbedingungen',
    'options.footer.cookies': 'Cookies',
  },
  fr: {
    'options.loading': 'Chargement des paramètres…',
    'options.title': 'Paramètres de l’extension',
    'options.subtitle': 'La maison de votre compagnon dans Chrome.',
    'options.language.title': 'Langue',
    'options.language.desc':
      'Choisissez la langue utilisée dans la popup de l’extension, le panneau latéral, cette page de paramètres et le compagnon flottant.',
    'options.language.label': 'Langue de l’extension',
    'options.language.saved': 'Langue enregistrée.',
    'options.account.title': 'Compte',
    'options.account.signedInAs': 'Connecté en tant que',
    'options.account.planPremium': 'Formule Premium',
    'options.account.planFree': 'Formule gratuite',
    'options.account.wallet': 'Portefeuille : {coins} pièces, {gems} gemmes',
    'options.account.open': 'Ouvrir PAWBIT',
    'options.account.syncNow': 'Synchroniser',
    'options.account.synced': 'Synchronisé avec le serveur.',
    'options.account.syncFailed': 'Échec de la synchronisation',
    'options.account.signOut': 'Se déconnecter',
    'options.account.signOutConfirm': 'Se déconnecter de PAWBIT dans ce navigateur ?',
    'options.account.signedOut': 'Déconnecté.',
    'options.account.signOutFailed': 'Impossible de se déconnecter.',
    'options.account.notSignedIn':
      'Vous n’êtes pas connecté. Cliquez sur l’icône PAWBIT dans la barre d’outils de Chrome pour vous connecter ou créer un compte. Vos compagnons, votre inventaire et votre progression sont stockés sur le serveur PAWBIT et synchronisés entre vos appareils.',
    'options.connection.title': 'Connexion',
    'options.connection.desc':
      'L’extension communique uniquement avec l’URL de serveur ci-dessous. Les clés des fournisseurs d’IA et les secrets de paiement restent sur le serveur et ne sont jamais stockés dans l’extension.',
    'options.connection.serverUrl': 'URL du serveur PAWBIT',
    'options.connection.websiteUrl': 'URL du site PAWBIT',
    'options.connection.save': 'Enregistrer la connexion',
    'options.connection.tokenNote':
      'Votre jeton de connexion est stocké localement et envoyé uniquement à l’URL de serveur ci-dessus. Si vous changez de serveur, déconnectez-vous puis reconnectez-vous sur le nouveau.',
    'options.connection.errServer': 'L’URL du serveur doit commencer par http:// ou https://',
    'options.connection.errWebsite': 'L’URL du site doit commencer par http:// ou https://',
    'options.connection.errAccess':
      'L’accès du navigateur à cette URL de serveur n’a pas été accordé. Rien n’a été enregistré.',
    'options.connection.saved': 'Paramètres de connexion enregistrés.',
    'options.overlay.title': 'Compagnon flottant sur les sites web',
    'options.overlay.toggle': 'Compagnon flottant',
    'options.overlay.desc':
      'Une fois activé, un petit animal pixélisé apparaît sur les pages http et https que vous visitez, afin que vous puissiez voir et utiliser votre compagnon tout en naviguant. Il est désactivé par défaut et nécessite votre autorisation pour l’accès aux sites.',
    'options.overlay.errDenied':
      'L’accès aux sites n’a pas été accordé, le compagnon flottant reste donc désactivé. Vous pouvez réessayer à tout moment.',
    'options.overlay.errRequest': 'L’accès aux sites n’a pas pu être demandé.',
    'options.overlay.enabled':
      'Compagnon flottant activé. Ouvrez ou actualisez un site web pour retrouver votre animal.',
    'options.overlay.disabled': 'Compagnon flottant désactivé.',
    'options.overlay.siteAccess': 'Accès aux sites : {status}',
    'options.overlay.statusAsking': 'demande en cours…',
    'options.overlay.statusGranted': 'accordé',
    'options.overlay.statusNotGranted': 'non accordé',
    'options.overlay.companion': 'Compagnon : {name}',
    'options.overlay.noCompanion': 'Pas encore de compagnon',
    'options.overlay.willShow': 'S’affichera sur les sites autorisés',
    'options.overlay.waitingAccess': 'En attente de l’accès aux sites',
    'options.overlay.statusOff': 'Désactivé',
    'options.overlay.usageNote':
      'Sur les pages : faites glisser l’animal pour le déplacer, cliquez dessus pour un petit menu de soins (en-cas, câlin, eau, masquer sur ce site, ouvrir le panneau latéral). Il ne lit jamais le contenu des pages, les formulaires, les frappes clavier ni l’historique de navigation — seul le nom d’hôte du site est comparé localement à votre liste d’exclusion.',
    'options.overlay.excludedLabel':
      'Sites exclus (un nom d’hôte par ligne — les sous-domaines sont inclus automatiquement)',
    'options.overlay.excludedPlaceholder': 'mail.google.com\n*.bank.example\nintranet.company.com',
    'options.overlay.saveExcluded': 'Enregistrer les sites exclus',
    'options.overlay.excludedNote':
      'L’animal n’apparaît jamais non plus sur les pages propres à Chrome ni sur le Chrome Web Store.',
    'options.overlay.savedOne': '1 site exclu enregistré.',
    'options.overlay.savedOther': '{count} sites exclus enregistrés.',
    'options.overlay.size': 'Taille du compagnon',
    'options.overlay.sizeSmall': 'Petit (72 px)',
    'options.overlay.sizeMedium': 'Moyen (96 px)',
    'options.overlay.sizeLarge': 'Grand (132 px)',
    'options.overlay.anim': 'Énergie de l’animation',
    'options.overlay.animCalm': 'Calme — lent et doux',
    'options.overlay.animNormal': 'Normal — repos animé',
    'options.overlay.animLively': 'Vif — bondissant et itinérant',
    'options.overlay.opacity': 'Transparence — {percent} %',
    'options.overlay.nudges': 'Petits rappels pendant la navigation',
    'options.overlay.nudgesDesc':
      'Si vous faites une pause d’une minute, votre animal peut afficher une petite bulle lorsqu’il a faim, soif ou qu’il s’ennuie de vous. Il n’utilise que les vraies statistiques de votre animal — jamais le contenu de la page.',
    'options.overlay.nudgesOn': 'Petits rappels activés.',
    'options.overlay.nudgesOff': 'Petits rappels désactivés.',
    'options.overlay.resetPosition': 'Réinitialiser la position du compagnon',
    'options.overlay.positionReset': 'Position du compagnon réinitialisée dans le coin inférieur droit.',
    'options.notif.title': 'Notifications du navigateur',
    'options.notif.desc':
      'Les notifications respectent ces interrupteurs. Elles sont stockées dans l’extension sur cet appareil, et les rappels sont envoyés au plus une fois par état toutes les quelques heures.',
    'options.notif.reminders': 'Rappels de soins',
    'options.notif.remindersDesc':
      'Un petit rappel amical lorsque votre animal a faim, soif, sommeil, s’ennuie ou ne se sent pas bien.',
    'options.notif.achievements': 'Succès et évolutions',
    'options.notif.achievementsDesc':
      'Célébrez les nouveaux succès, éclosions et évolutions obtenus grâce aux actions de soin.',
    'options.notif.events': 'Événements saisonniers',
    'options.notif.eventsDesc':
      'Un avis lorsqu’un événement saisonnier comme le Pays des merveilles d’hiver commence.',
    'options.notif.social': 'Amis et cadeaux',
    'options.notif.socialDesc': 'Nouvelles demandes d’amis, cadeaux et visites de vos amis.',
    'options.notif.greeting': 'Message de démarrage du navigateur',
    'options.notif.greetingDesc':
      'Un petit bonjour de votre animal une fois par jour au démarrage de Chrome.',
    'options.perms.title': 'Autorisations — quoi et pourquoi',
    'options.perms.storage':
      'Conserve votre jeton de connexion, l’état mis en cache de votre animal et vos préférences d’extension (compagnon flottant, exclusions, notifications) dans le stockage local de Chrome.',
    'options.perms.sidePanel':
      'Affiche toute l’expérience compagnon PAWBIT dans le panneau latéral de Chrome.',
    'options.perms.notifications':
      'Affiche les rappels de soins, les avis de succès et d’évolution, ainsi que le message de démarrage facultatif.',
    'options.perms.alarms':
      'Planifie la synchronisation de l’animal toutes les minutes et la vérification des rappels. Les service workers MV3 s’endorment, les alarmes les réveillent donc brièvement.',
    'options.perms.activeTab':
      'Permet à la popup d’utiliser la fenêtre de l’onglet actuel lorsque vous ouvrez le panneau latéral ou le site web.',
    'options.perms.scripting':
      'Injecte le compagnon flottant facultatif dans un onglet uniquement après son activation et l’octroi de l’accès aux sites. Rien n’est injecté lorsqu’il est désactivé.',
    'options.perms.localhost':
      'Permet à l’extension de communiquer avec le serveur API PAWBIT local. Une autre URL de serveur nécessite votre autorisation ou une validation CORS lorsque vous l’enregistrez.',
    'options.perms.optionalSiteAccess': 'accès facultatif aux sites',
    'options.perms.optionalSiteAccessDesc':
      'Demandé uniquement lorsque vous activez le compagnon flottant. Utilisé seulement pour afficher et mettre à jour le compagnon sur les pages que vous visitez. Aucun texte de page, formulaire, mot de passe, frappe clavier ou historique de navigation n’est lu, stocké ou envoyé.',
    'options.footer.note':
      'Extension Chrome PAWBIT v1.0.0 · Préférences locales, animal géré par le serveur. Demandes d’assistance et de confidentialité :',
    'options.footer.privacy': 'Politique de confidentialité',
    'options.footer.terms': 'Conditions',
    'options.footer.cookies': 'Cookies',
  },
  es: {
    'options.loading': 'Cargando ajustes…',
    'options.title': 'Ajustes de la extensión',
    'options.subtitle': 'El hogar de tu compañero dentro de Chrome.',
    'options.language.title': 'Idioma',
    'options.language.desc':
      'Elige el idioma que se usará en la ventana emergente, el panel lateral, esta página de ajustes y el compañero flotante.',
    'options.language.label': 'Idioma de la extensión',
    'options.language.saved': 'Idioma guardado.',
    'options.account.title': 'Cuenta',
    'options.account.signedInAs': 'Sesión iniciada como',
    'options.account.planPremium': 'Plan Premium',
    'options.account.planFree': 'Plan gratuito',
    'options.account.wallet': 'Cartera: {coins} monedas, {gems} gemas',
    'options.account.open': 'Abrir PAWBIT',
    'options.account.syncNow': 'Sincronizar ahora',
    'options.account.synced': 'Sincronizado con el servidor.',
    'options.account.syncFailed': 'Error de sincronización',
    'options.account.signOut': 'Cerrar sesión',
    'options.account.signOutConfirm': '¿Cerrar sesión en PAWBIT en este navegador?',
    'options.account.signedOut': 'Sesión cerrada.',
    'options.account.signOutFailed': 'No se pudo cerrar la sesión.',
    'options.account.notSignedIn':
      'No has iniciado sesión. Haz clic en el icono de PAWBIT en la barra de herramientas de Chrome para iniciar sesión o crear una cuenta. Tus mascotas, inventario y progreso se guardan en el servidor de PAWBIT y se sincronizan entre dispositivos.',
    'options.connection.title': 'Conexión',
    'options.connection.desc':
      'La extensión solo se comunica con la URL del servidor que aparece abajo. Las claves de los proveedores de IA y los secretos de pago permanecen en el servidor y nunca se guardan en la extensión.',
    'options.connection.serverUrl': 'URL del servidor PAWBIT',
    'options.connection.websiteUrl': 'URL del sitio web PAWBIT',
    'options.connection.save': 'Guardar conexión',
    'options.connection.tokenNote':
      'Tu token de inicio de sesión se guarda localmente y solo se envía a la URL del servidor de arriba. Si cambias de servidor, cierra sesión y vuelve a iniciarla en el nuevo.',
    'options.connection.errServer': 'La URL del servidor debe empezar por http:// o https://',
    'options.connection.errWebsite': 'La URL del sitio web debe empezar por http:// o https://',
    'options.connection.errAccess':
      'No se concedió acceso del navegador a esa URL del servidor. No se guardó nada.',
    'options.connection.saved': 'Ajustes de conexión guardados.',
    'options.overlay.title': 'Compañero flotante en sitios web',
    'options.overlay.toggle': 'Compañero flotante',
    'options.overlay.desc':
      'Cuando está activado, aparece una pequeña mascota pixelada en las páginas http y https que visitas, para que puedas ver e interactuar con tu compañero mientras navegas. Está desactivado de forma predeterminada y necesita tu permiso para acceder a los sitios.',
    'options.overlay.errDenied':
      'No se concedió acceso a los sitios, así que el compañero flotante sigue desactivado. Puedes volver a intentarlo cuando quieras.',
    'options.overlay.errRequest': 'No se pudo solicitar el acceso a los sitios.',
    'options.overlay.enabled':
      'Compañero flotante activado. Abre o recarga un sitio web para encontrarte con tu mascota allí.',
    'options.overlay.disabled': 'Compañero flotante desactivado.',
    'options.overlay.siteAccess': 'Acceso a sitios: {status}',
    'options.overlay.statusAsking': 'solicitando…',
    'options.overlay.statusGranted': 'concedido',
    'options.overlay.statusNotGranted': 'no concedido',
    'options.overlay.companion': 'Compañero: {name}',
    'options.overlay.noCompanion': 'Aún no hay compañero',
    'options.overlay.willShow': 'Se mostrará en sitios permitidos',
    'options.overlay.waitingAccess': 'Esperando acceso a los sitios',
    'options.overlay.statusOff': 'Desactivado',
    'options.overlay.usageNote':
      'En las páginas: arrastra la mascota para moverla, haz clic en ella para abrir un pequeño menú de cuidados (aperitivo, acariciar, agua, ocultar en este sitio, abrir panel lateral). Nunca lee el contenido de la página, formularios, pulsaciones de teclado ni el historial de navegación — solo se comprueba localmente el nombre de host del sitio con tu lista de exclusión.',
    'options.overlay.excludedLabel':
      'Sitios excluidos (un nombre de host por línea — los subdominios se incluyen automáticamente)',
    'options.overlay.excludedPlaceholder': 'mail.google.com\n*.bank.example\nintranet.company.com',
    'options.overlay.saveExcluded': 'Guardar sitios excluidos',
    'options.overlay.excludedNote':
      'La mascota tampoco aparece nunca en las páginas propias de Chrome ni en Chrome Web Store.',
    'options.overlay.savedOne': 'Se guardó 1 sitio excluido.',
    'options.overlay.savedOther': 'Se guardaron {count} sitios excluidos.',
    'options.overlay.size': 'Tamaño del compañero',
    'options.overlay.sizeSmall': 'Pequeño (72 px)',
    'options.overlay.sizeMedium': 'Mediano (96 px)',
    'options.overlay.sizeLarge': 'Grande (132 px)',
    'options.overlay.anim': 'Energía de la animación',
    'options.overlay.animCalm': 'Tranquila — lenta y suave',
    'options.overlay.animNormal': 'Normal — reposo animado',
    'options.overlay.animLively': 'Viva — saltarina y errante',
    'options.overlay.opacity': 'Transparencia — {percent} %',
    'options.overlay.nudges': 'Pequeños avisos mientras navegas',
    'options.overlay.nudgesDesc':
      'Si haces una pausa de un minuto, tu mascota puede mostrar un pequeño globo de diálogo cuando tenga hambre, sed o te eche de menos. Solo usa las estadísticas reales de tu mascota — nunca el contenido de la página.',
    'options.overlay.nudgesOn': 'Avisos activados.',
    'options.overlay.nudgesOff': 'Avisos desactivados.',
    'options.overlay.resetPosition': 'Restablecer posición del compañero',
    'options.overlay.positionReset': 'Posición del compañero restablecida en la esquina inferior derecha.',
    'options.notif.title': 'Notificaciones del navegador',
    'options.notif.desc':
      'Las notificaciones respetan estos interruptores. Se guardan en la extensión en este dispositivo y los recordatorios se envían como máximo una vez por estado cada pocas horas.',
    'options.notif.reminders': 'Recordatorios de cuidado',
    'options.notif.remindersDesc':
      'Un aviso amistoso cuando tu mascota tiene hambre, sed, sueño, aburrimiento o no se encuentra bien.',
    'options.notif.achievements': 'Logros y evoluciones',
    'options.notif.achievementsDesc':
      'Celebra los nuevos logros, eclosiones y evoluciones obtenidos con acciones de cuidado.',
    'options.notif.events': 'Eventos de temporada',
    'options.notif.eventsDesc':
      'Un aviso cuando empieza un evento de temporada como el País de las Maravillas Invernal.',
    'options.notif.social': 'Amigos y regalos',
    'options.notif.socialDesc': 'Nuevas solicitudes de amistad, regalos y visitas de tus amigos.',
    'options.notif.greeting': 'Saludo al iniciar el navegador',
    'options.notif.greetingDesc':
      'Un breve saludo de tu mascota una vez al día cuando se inicia Chrome.',
    'options.perms.title': 'Permisos — qué y por qué',
    'options.perms.storage':
      'Guarda tu token de inicio de sesión, el estado en caché de tu mascota y las preferencias de la extensión (compañero flotante, exclusiones, notificaciones) en el almacenamiento local de Chrome.',
    'options.perms.sidePanel':
      'Muestra toda la experiencia de compañero PAWBIT en el panel lateral de Chrome.',
    'options.perms.notifications':
      'Muestra los recordatorios de cuidado, los avisos de logros y evoluciones y el saludo de inicio opcional.',
    'options.perms.alarms':
      'Programa la sincronización de la mascota cada minuto y la comprobación de recordatorios. Los service workers de MV3 se duermen, así que las alarmas los despiertan brevemente.',
    'options.perms.activeTab':
      'Permite que la ventana emergente use la ventana de la pestaña actual cuando abres el panel lateral o el sitio web.',
    'options.perms.scripting':
      'Inyecta el compañero flotante opcional en una pestaña solo después de activarlo y conceder acceso a los sitios. No se inyecta nada mientras está desactivado.',
    'options.perms.localhost':
      'Permite que la extensión se comunique con el servidor local de la API de PAWBIT. Otra URL de servidor necesita tu permiso o aprobación CORS al guardarla.',
    'options.perms.optionalSiteAccess': 'acceso opcional a sitios',
    'options.perms.optionalSiteAccessDesc':
      'Solo se solicita cuando activas el compañero flotante. Se usa únicamente para mostrar y actualizar el compañero en las páginas que visitas. No se lee, guarda ni envía texto de páginas, formularios, contraseñas, pulsaciones de teclado ni historial de navegación.',
    'options.footer.note':
      'Extensión de Chrome PAWBIT v1.0.0 · Preferencias locales, mascota gestionada por el servidor. Solicitudes de soporte y privacidad:',
    'options.footer.privacy': 'Política de privacidad',
    'options.footer.terms': 'Términos',
    'options.footer.cookies': 'Cookies',
  },
};

export default bundle;
