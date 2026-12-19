import type { LocaleBundle } from '../i18n';
import type { InfoContent } from './info';
import { LEGAL } from '@pawbit/engine';

export const ABOUT_HELP: Record<'en' | 'fi' | 'tr' | 'de' | 'fr' | 'es', Pick<InfoContent, 'about' | 'help'>> = {
  en: {
    about: {
      title: 'About PAWBIT',
      intro: 'PAWBIT is a living virtual pet universe for the browser. It mixes classic Tamagotchi care with original pixel-art companions, real simulation, optional AI conversation and a Chrome companion. The tagline says it best: a little friend, a whole new world.',
      sections: [
        {
          heading: 'What makes PAWBIT different',
          body: [
            'Every companion is original. The twelve characters are drawn as hand-written 32×32 sprite grids and rendered by a shared pixel-art engine. They are not emoji, stock images or placeholders.',
            'There is one configurable character engine instead of twelve hard-coded games. Each companion is configuration data: needs, modifiers, favorite foods, sleep schedule, abilities, dialogue style and three evolution branches.',
            'The server is the single authority for pet state, currency and progression. The browser computes a live preview from timestamps, and every action is validated and saved on the server.',
          ],
        },
        {
          heading: 'Built in the open, honestly',
          body: [
            'Features that need external accounts are wired as real integrations with clear states. AI chat falls back to a labelled local persona engine when no provider key is set. Premium checkout returns a clear "not configured" message until Stripe keys are supplied. Email uses console delivery in development and SMTP when the operator configures it.',
            'Nothing in PAWBIT claims to work when it does not. Every unavailable feature explains what is missing.',
          ],
        },
        {
          id: 'community',
          heading: 'Community guidelines',
          body: [
            'PAWBIT is family-friendly. Treat other players, their pets and their rooms with kindness.',
            'Do not use display names, bios, gift notes or postcard captions to harass, threaten, advertise or share personal data. Reports go to moderators through the admin panel; you can also write to ' + LEGAL.contactEmail + '.',
            'AI companions are characters, not people. They are designed to be friendly without encouraging dependency, guilt or spending.',
            'PAWBIT has no public chat and no direct messages. Social features work between friends who accepted each other, and discoverability can be switched off at any time in Settings. Users under 16 start with discoverability switched off.',
          ],
        },
        {
          heading: 'Our promise for pets',
          body: [
            'Companions never die. Needs have floors, offline time is capped at 24 hours, and essential care (food, water, hygiene, sleep and medicine) is never locked behind payment.',
          ],
        },
      ],
    },
    help: {
      title: 'Help center',
      intro: 'Short answers to common questions about playing, chatting, privacy and the Chrome extension.',
      sections: [
        {
          heading: 'Getting started',
          body: [
            'Create an account on the sign-up page, verify your email (optional) and pick any of the twelve companions for free. Name your companion and watch the egg hatch after about 20 seconds.',
            'Use the sidebar to open your companion, feed, play, chat or change its room. Daily quests on the dashboard and quests page award coins and experience. Coins buy food and furniture in the shop.',
          ],
        },
        {
          heading: 'Feeding, health and sleep',
          body: [
            'Feeding uses food from your inventory. Buy more in the food shop. Every companion has favorite and disliked foods that change the reaction. Water and brushing are always free actions.',
            'A companion can become mildly unwell from low health or poor hygiene. Care Drops from the shop cure illness, and Sunny Vitamins raise health a little. Rest and good care help recovery too.',
            'Companions sleep on their own schedule. You can also tuck them in or wake them. While asleep, care actions wait until they wake. Growth continues at night.',
          ],
        },
        {
          heading: 'Mini-games and rewards',
          body: [
            'The arcade has ten playable games. Each round starts a short server session and submits your score at the end. Rewards depend on score, the companion’s energy and its character bonuses.',
            'The server rejects scores that arrive too fast, exceed the game limit or repeat the same session. Daily rewarded games are capped so pets can rest.',
          ],
        },
        {
          heading: 'AI chat and memory',
          id: 'ai',
          body: [
            'Each companion replies in its own voice based on personality, needs, recent activities and saved memories. Memories are created from facts you share (for example your name, favorite things or important dates). You can review and delete every memory on the chat page.',
            'When the server has an AI provider configured, replies come from that provider through a server-side call. Otherwise the built-in local persona engine answers and the chat is labelled as local. Both paths use the same safety moderation. AI output never changes pet stats.',
            'You are always talking to an AI system, not a human. You can turn AI chat off in Settings at any time.',
          ],
        },
        {
          heading: 'Chrome extension setup',
          id: 'extension',
          body: [
            'The extension lives in this project under apps/extension. Build it with npm run build -w @pawbit/extension (or npm run build:extension from the project root). This creates apps/extension/dist with manifest.json and all assets.',
            'Open chrome://extensions in Chrome 116 or newer, turn on Developer mode, choose "Load unpacked" and select apps/extension/dist. Pin PAWBIT to the toolbar. Click the icon to log in with your PAWBIT account and the server address (default http://localhost:8787).',
            'The popup shows your companion and quick actions. The Side Panel button opens the full companion experience inside Chrome. To show the floating companion on websites, open the extension settings, grant the optional site permission and add any sites you want to exclude.',
            'Permissions explained: storage keeps your login token and preferences locally; sidePanel shows the game in Chrome’s side panel; notifications sends care reminders you can mute; alarms schedules background sync about once a minute; activeTab opens the app; scripting is used only to inject the floating companion after you turn it on and grant permission. The extension never reads page content or browsing history. Banking, webmail, wallet and password-manager sites are excluded by default.',
          ],
        },
        {
          heading: 'Moving between devices',
          body: [
            'Your account is the same everywhere. Log in on another browser or on the extension and your pets, inventory, quests and chat history are there. Old sessions can be reviewed and revoked in Settings → Devices & security.',
          ],
        },
      ],
    },
  },
  fi: {
    about: {
      title: 'Tietoa PAWBITista',
      intro: 'PAWBIT on elävä virtuaalilemmikkien maailma selaimellesi. Se yhdistää klassisen Tamagotchi-hoidon omaperäisiin pikseligrafiikkakumppaneihin, oikeaan simulaatioon, valinnaiseen tekoälykeskusteluun ja Chrome-kumppaniin. Tunnuslause kertoo sen parhaiten: pieni ystävä, aivan uusi maailma.',
      sections: [
        {
          heading: 'Mikä tekee PAWBITista erilaisen',
          body: [
            'Jokainen kumppani on omaperäinen. Kaksitoista hahmoa on piirretty käsin 32×32-pikseliruudukoiksi ja renderöidään jaetulla pikseligrafiikkamoottorilla. Ne eivät ole emojeja, stock-kuvia tai paikkamerkkejä.',
            'Kaksitoista kovakoodattua peliä on korvattu yhdellä konfiguroitavalla hahmomoottorilla. Jokainen kumppani on asetustietoa: tarpeet, muuntimet, lempiruoat, uniaikataulu, kyvyt, puhetyyli ja kolme evoluutioreittiä.',
            'Palvelin on ainoa lemmikin tilan, valuutan ja edistyksen auktoriteetti. Selain laskee reaaliaikaisen esikatselun aikaleimoista, ja jokainen toiminto validoidaan ja tallennetaan palvelimella.',
          ],
        },
        {
          heading: 'Rakennettu avoimesti ja rehellisesti',
          body: [
            'Ulkoisia tilejä tarvitsevat ominaisuudet on kytketty oikeiksi integraatioiksi, joiden tilat näkyvät selvästi. Tekoälykeskustelu siirtyy merkittyyn paikalliseen persoonamoottoriin, jos palveluntarjoajan avainta ei ole asetettu. Premium-kassa näyttää selvän "ei määritetty" -viestin, kunnes Stripe-avaimet annetaan. Sähköposti käyttää kehityksessä konsolilähetystä ja SMTP:tä, kun ylläpitäjä määrittää sen.',
            'Mikään PAWBITissa ei väitä toimivansa, jos se ei toimi. Jokainen puuttuva ominaisuus kertoo, mitä puuttuu.',
          ],
        },
        {
          id: 'community',
          heading: 'Yhteisön säännöt',
          body: [
            'PAWBIT on koko perheelle sopiva. Kohtele muita pelaajia, heidän lemmikkejään ja huoneitaan ystävällisesti.',
            'Älä käytä näyttönimiä, esittelytekstejä, lahjaviestejä tai postikorttien kuvatekstejä härnäämiseen, uhkailuun, mainontaan tai henkilötietojen jakamiseen. Ilmoitukset menevät moderaattoreille ylläpitopaneelin kautta; voit myös kirjoittaa osoitteeseen ' + LEGAL.contactEmail + '.',
            'Tekoälykumppanit ovat hahmoja, eivät ihmisiä. Ne on suunniteltu ystävällisiksi kannustamatta riippuvuuteen, syyllisyyteen tai rahankäyttöön.',
            'PAWBITissa ei ole julkista chatia eikä yksityisviestejä. Sosiaaliset ominaisuudet toimivat toisensa hyväksyneiden ystävien kesken, ja löydettävyyden voi poistaa päältä milloin tahansa Asetuksissa. Alle 16-vuotiailla löydettävyys on aluksi pois päältä.',
          ],
        },
        {
          heading: 'Lupauksemme lemmikeille',
          body: [
            'Kumppanit eivät koskaan kuole. Tarpeilla on lattiat, offline-aika on rajattu 24 tuntiin eikä välttämätöntä hoitoa (ruoka, vesi, hygienia, uni ja lääke) lukita koskaan maksun taakse.',
          ],
        },
      ],
    },
    help: {
      title: 'Ohjekeskus',
      intro: 'Lyhyitä vastauksia yleisiin kysymyksiin pelaamisesta, keskustelusta, tietosuojasta ja Chrome-laajennuksesta.',
      sections: [
        {
          heading: 'Alkuun pääseminen',
          body: [
            'Luo tili rekisteröitymissivulla, vahvista sähköpostisi (valinnainen) ja valitse mikä tahansa kahdestatoista kumppanista ilmaiseksi. Nimeä kumppanisi ja katso, kun muna kuoriutuu noin 20 sekunnin kuluttua.',
            'Avaa kumppanisi sivupalkista, ruoki, pelaa, juttele tai vaihda sen huonetta. Päivittäiset tehtävät hallintapaneelissa ja tehtäväsivulla antavat kolikoita ja kokemusta. Kolikoilla ostetaan ruokaa ja huonekaluja kaupasta.',
          ],
        },
        {
          heading: 'Ruokinta, terveys ja uni',
          body: [
            'Ruokinta käyttää varastossasi olevaa ruokaa. Osta lisää ruokakaupasta. Jokaisella kumppanilla on lempi- ja inhokkiruoat, jotka muuttavat reaktiota. Vesi ja harjaus ovat aina ilmaisia toimintoja.',
            'Kumppani voi sairastua lievästi heikon terveyden tai huonon hygienian takia. Kaupan Care Drops parantaa sairauden ja Sunny Vitamins nostaa hieman terveyttä. Myös lepo ja hyvä hoito auttavat toipumaan.',
            'Kumppanit nukkuvat oman aikataulunsa mukaan. Voit myös peitellä ne ja herättää ne. Nukkuessa hoitotoiminnot odottavat heräämistä. Kasvu jatkuu yöllä.',
          ],
        },
        {
          heading: 'Minipelit ja palkinnot',
          body: [
            'Arcadiessa on kymmenen pelattavaa peliä. Jokainen kierros aloittaa lyhyen palvelinistunnon ja lähettää pisteesi lopussa. Palkinnot riippuvat pisteistä, kumppanin energiasta ja hahmokohtaisista bonuksista.',
            'Palvelin hylkää liian nopeasti saapuvat, pelin rajan ylittävät tai saman istunnon toistavat pisteet. Päivittäisiä palkittuja pelejä on rajoitettu, jotta lemmikit saavat levätä.',
          ],
        },
        {
          heading: 'Tekoälykeskustelu ja muisti',
          id: 'ai',
          body: [
            'Jokainen kumppani vastaa omalla äänellään persoonallisuutensa, tarpeidensa, viimeaikaisten tekemistensä ja tallennettujen muistojen perusteella. Muistot syntyvät jakamistasi faktoista (esimerkiksi nimi, lempiasiat tai tärkeät päivämäärät). Voit tarkastella ja poistaa jokaisen muiston chat-sivulla.',
            'Kun palvelimelle on määritetty tekoälyn tarjoaja, vastaukset tulevat siltä palvelinpuolen kutsun kautta. Muuten vastaa sisäänrakennettu paikallinen persoonamoottori, ja keskustelu on merkitty paikalliseksi. Molemmat polut käyttävät samaa turvallisuusmoderointia. Tekoälyn tuotos ei koskaan muuta lemmikin tilastoja.',
            'Puhut aina tekoälyjärjestelmälle, et ihmiselle. Voit sammuttaa tekoälykeskustelun Asetuksista milloin tahansa.',
          ],
        },
        {
          heading: 'Chrome-laajennuksen asetukset',
          id: 'extension',
          body: [
            'Laajennus sijaitsee tässä projektissa kansiossa apps/extension. Rakenna se komennolla npm run build -w @pawbit/extension (tai npm run build:extension projektin juuresta). Tämä luo kansioon apps/extension/dist tiedoston manifest.json ja kaikki resurssit.',
            'Avaa Chrome 116:ssa tai uudemmassa chrome://extensions, kytke kehittäjätila päälle, valitse "Load unpacked" ja valitse apps/extension/dist. Kiinnitä PAWBIT työkalupalkkiin. Kirjaudu sisään PAWBIT-tililläsi ja palvelinosoitteella (oletus http://localhost:8787) klikkaamalla kuvaketta.',
            'Ponnahdusikkuna näyttää kumppanisi ja pikatoiminnot. Side Panel -painike avaa koko kumppanikokemuksen Chromen sisällä. Näyttääksesi kelluvan kumppanin verkkosivuilla avaa laajennuksen asetukset, myönnä valinnainen sivusto-oikeus ja lisää sivustot, jotka haluat jättää pois.',
            'Käyttöoikeudet: storage säilyttää kirjautumistunnuksesi ja asetuksesi paikallisesti; sidePanel näyttää pelin Chromen sivupaneelissa; notifications lähettää hoitomuistutuksia, jotka voit mykistää; alarms ajastaa taustasynkronoinnin noin minuutin välein; activeTab avaa sovelluksen; scripting injektoi kelluvan kumppanin vain, kun olet ottanut sen käyttöön ja myöntänyt luvan. Laajennus ei koskaan lue sivun sisältöä tai selaushistoriaa. Pankki-, verkkoposti-, lompakko- ja salasananhallintasivustot on jätetty oletuksena pois.',
          ],
        },
        {
          heading: 'Laitteiden välillä siirtyminen',
          body: [
            'Tilisi on sama kaikkialla. Kirjaudu toisessa selaimessa tai laajennuksessa, niin lemmikkisi, varastosi, tehtäväsi ja keskusteluhistoriasi ovat siellä. Vanhat istunnot voi tarkastaa ja perua kohdasta Asetukset → Laitteet ja turvallisuus.',
          ],
        },
      ],
    },
  },
  tr: {
    about: {
      title: 'PAWBIT Hakkında',
      intro: 'PAWBIT, tarayıcın için yaşayan bir sanal evcil hayvan evrenidir. Klasik Tamagotchi bakımını özgün piksel sanatı dostlarla, gerçek simülasyonla, isteğe bağlı yapay zekâ sohbetiyle ve bir Chrome dostuyla birleştirir. Sloganı en iyi anlatır: küçük bir dost, koca yeni bir dünya.',
      sections: [
        {
          heading: 'PAWBIT’i farklı kılan ne?',
          body: [
            'Her dost özgündür. On iki karakter elle çizilmiş 32×32 piksel ızgaraları olarak tasarlanır ve ortak bir piksel sanatı motoruyla işlenir. Emoji, stok görsel veya yer tutucu değillerdir.',
            'On iki sabit kodlu oyun yerine tek bir yapılandırılabilir karakter motoru vardır. Her dost yapılandırma verisidir: ihtiyaçlar, değiştiriciler, sevilen yiyecekler, uyku düzeni, yetenekler, konuşma tarzı ve üç evrim yolu.',
            'Evcil hayvan durumu, para birimi ve ilerleme için tek yetkili sunucudur. Tarayıcı zaman damgalarından canlı bir önizleme hesaplar; her işlem sunucuda doğrulanır ve kaydedilir.',
          ],
        },
        {
          heading: 'Açıkça ve dürüstçe geliştirildi',
          body: [
            'Dış hesaplar gerektiren özellikler, durumları açıkça görünen gerçek entegrasyonlar olarak bağlanır. Sağlayıcı anahtarı yoksa yapay zekâ sohbeti etiketli yerel kişilik motoruna geçer. Stripe anahtarları verilene kadar Premium ödeme açık bir "yapılandırılmadı" mesajı döndürür. E-posta geliştirmede konsola, işletmeci yapılandırdığında SMTP’ye yazar.',
            'PAWBIT’te hiçbir şey çalışmadığı hâlde çalışıyor gibi görünmez. Kullanılamayan her özellik neyin eksik olduğunu açıklar.',
          ],
        },
        {
          id: 'community',
          heading: 'Topluluk kuralları',
          body: [
            'PAWBIT aile dostudur. Diğer oyunculara, onların dostlarına ve odalarına nazik davran.',
            'Görünen adları, biyografileri, hediye notlarını veya kartpostal başlıklarını taciz, tehdit, reklam ya da kişisel veri paylaşmak için kullanma. Bildirimler yönetim paneli üzerinden moderatörlere gider; ayrıca ' + LEGAL.contactEmail + ' adresine yazabilirsin.',
            'Yapay zekâ dostları insan değil, karakterdir. Bağımlılığı, suçluluk duygusunu veya harcamayı teşvik etmeden arkadaş canlısı olacak şekilde tasarlanmıştır.',
            'PAWBIT’te herkese açık sohbet ve doğrudan mesaj yoktur. Sosyal özellikler birbirini kabul etmiş arkadaşlar arasında çalışır; keşfedilebilirlik Ayarlar’dan her zaman kapatılabilir. 16 yaşından küçük kullanıcılarda keşfedilebilirlik başlangıçta kapalıdır.',
          ],
        },
        {
          heading: 'Dostlarımıza sözümüz',
          body: [
            'Dostlar asla ölmez. İhtiyaçların alt sınırı vardır, çevrimdışı süre 24 saatle sınırlıdır ve temel bakım (yiyecek, su, hijyen, uyku ve ilaç) asla ödeme ardına kilitlenmez.',
          ],
        },
      ],
    },
    help: {
      title: 'Yardım merkezi',
      intro: 'Oyun, sohbet, gizlilik ve Chrome uzantısı hakkında sık sorulan sorulara kısa yanıtlar.',
      sections: [
        {
          heading: 'Başlangıç',
          body: [
            'Kayıt sayfasında hesap oluştur, e-postanı doğrula (isteğe bağlı) ve on iki dosttan istediğini ücretsiz seç. Dostuna isim ver ve yumurtanın yaklaşık 20 saniye sonra çatlamasını izle.',
            'Dostunu açmak, beslemek, oynamak, sohbet etmek veya odasını değiştirmek için kenar çubuğunu kullan. Panodaki ve görevler sayfasındaki günlük görevler altın ve deneyim kazandırır. Altınlarla mağazadan yiyecek ve mobilya alınır.',
          ],
        },
        {
          heading: 'Besleme, sağlık ve uyku',
          body: [
            'Besleme, envanterindeki yiyecekleri kullanır. Mağazadan daha fazla alabilirsin. Her dostun tepkiyi değiştiren sevdiği ve sevmediği yiyecekler vardır. Su ve fırçalama her zaman ücretsiz eylemlerdir.',
            'Düşük sağlık veya kötü hijyen nedeniyle dostun hafifçe rahatsızlanabilir. Mağazadaki Care Drops hastalığı iyileştirir, Sunny Vitamins ise sağlığı biraz artırır. Dinlenme ve iyi bakım da iyileşmeye yardımcı olur.',
            'Dostlar kendi programlarına göre uyur. Onları yatırabilir veya uyandırabilirsin. Uyurken bakım eylemleri uyanmalarını bekler. Gelişim gece de devam eder.',
          ],
        },
        {
          heading: 'Mini oyunlar ve ödüller',
          body: [
            'Oyuncu salonunda on oynanabilir oyun vardır. Her tur kısa bir sunucu oturumu başlatır ve sonunda puanını gönderir. Ödüller puana, dostun enerjisine ve karakter bonuslarına bağlıdır.',
            'Sunucu çok hızlı gelen, oyun sınırını aşan veya aynı oturumu tekrarlayan puanları reddeder. Dostlar dinlenebilsin diye günlük ödüllü oyunlar sınırlıdır.',
          ],
        },
        {
          heading: 'Yapay zekâ sohbeti ve hafıza',
          id: 'ai',
          body: [
            'Her dost kişiliğine, ihtiyaçlarına, son etkinliklerine ve kayıtlı anılarına göre kendi sesiyle yanıt verir. Anılar paylaştığın gerçeklerden oluşur (örneğin adın, sevdiğin şeyler veya önemli tarihler). Sohbet sayfasında her anıyı inceleyip silebilirsin.',
            'Sunucuda yapay zekâ sağlayıcısı yapılandırılmışsa yanıtlar sunucu tarafı çağrıyla ondan gelir. Aksi hâlde yerleşik yerel kişilik motoru yanıtlar ve sohbet yerel olarak etiketlenir. İki yol da aynı güvenlik moderasyonunu kullanır. Yapay zekâ çıktısı dost istatistiklerini asla değiştirmez.',
            'Her zaman bir insanla değil, yapay zekâ sistemiyle konuşuyorsun. Yapay zekâ sohbetini Ayarlar’dan istediğin zaman kapatabilirsin.',
          ],
        },
        {
          heading: 'Chrome uzantısı kurulumu',
          id: 'extension',
          body: [
            'Uzantı bu projede apps/extension altında yer alır. npm run build -w @pawbit/extension (veya proje kökünden npm run build:extension) ile derle. Bu, manifest.json ve tüm varlıklarla apps/extension/dist klasörünü oluşturur.',
            'Chrome 116 veya üstünde chrome://extensions sayfasını aç, Geliştirici modunu aç, "Load unpacked" seç ve apps/extension/dist klasörünü seç. PAWBIT’i araç çubuğuna sabitle. PAWBIT hesabın ve sunucu adresiyle (varsayılan http://localhost:8787) giriş yapmak için simgesine tıkla.',
            'Açılır pencere dostunu ve hızlı eylemleri gösterir. Side Panel düğmesi tüm dost deneyimini Chrome içinde açar. Yüzen dostu web sitelerinde göstermek için uzantı ayarlarını aç, isteğe bağlı site iznini ver ve hariç tutmak istediğin siteleri ekle.',
            'İzinlerin açıklaması: storage giriş jetonunu ve tercihlerini yerel olarak saklar; sidePanel oyunu Chrome’un yan panelinde gösterir; notifications susturulabilen bakım hatırlatıcıları gönderir; alarms arka plan senkronizasyonunu yaklaşık dakikada bir planlar; activeTab uygulamayı açar; scripting yalnızca sen açıp izin verdikten sonra yüzen dostu eklemek için kullanılır. Uzantı sayfa içeriğini veya gezinme geçmişini asla okumaz. Bankacılık, web postası, cüzdan ve parola yöneticisi siteleri varsayılan olarak hariçtir.',
          ],
        },
        {
          heading: 'Cihazlar arasında geçiş',
          body: [
            'Hesabın her yerde aynıdır. Başka bir tarayıcıda veya uzantıda giriş yap; dostların, envanterin, görevlerin ve sohbet geçmişin oradadır. Eski oturumları Ayarlar → Cihazlar ve güvenlik bölümünden inceleyip iptal edebilirsin.',
          ],
        },
      ],
    },
  },
  de: {
    about: {
      title: 'Über PAWBIT',
      intro: 'PAWBIT ist ein lebendiges virtuelles Haustier-Universum für den Browser. Es verbindet klassische Tamagotchi-Pflege mit eigenen Pixel-Art-Gefährten, echter Simulation, optionalem KI-Gespräch und einem Chrome-Begleiter. Der Slogan sagt es am besten: ein kleiner Freund, eine ganz neue Welt.',
      sections: [
        {
          heading: 'Was PAWBIT anders macht',
          body: [
            'Jeder Gefährte ist einzigartig. Die zwölf Charaktere sind handgezeichnete 32×32-Sprite-Raster und werden von einer gemeinsamen Pixel-Art-Engine gerendert. Sie sind keine Emojis, Stockbilder oder Platzhalter.',
            'Es gibt eine konfigurierbare Charakter-Engine statt zwölf fest programmierter Spiele. Jeder Gefährte ist Konfigurationsdaten: Bedürfnisse, Modifikatoren, Lieblingsspeisen, Schlafplan, Fähigkeiten, Dialogstil und drei Entwicklungswege.',
            'Der Server ist die einzige Instanz für Tierzustand, Währung und Fortschritt. Der Browser berechnet eine Live-Vorschau aus Zeitstempeln, und jede Aktion wird auf dem Server geprüft und gespeichert.',
          ],
        },
        {
          heading: 'Offen und ehrlich entwickelt',
          body: [
            'Funktionen, die externe Konten benötigen, sind als echte Integrationen mit klaren Zuständen angebunden. Der KI-Chat fällt auf eine gekennzeichnete lokale Persona-Engine zurück, wenn kein Anbieterschlüssel gesetzt ist. Der Premium-Checkout zeigt eine klare „nicht konfiguriert“-Meldung, bis Stripe-Schlüssel vorliegen. E-Mail nutzt in der Entwicklung Konsolenausgabe und SMTP, wenn der Betreiber es konfiguriert.',
            'Nichts in PAWBIT gibt vor zu funktionieren, wenn es das nicht tut. Jede nicht verfügbare Funktion erklärt, was fehlt.',
          ],
        },
        {
          id: 'community',
          heading: 'Community-Richtlinien',
          body: [
            'PAWBIT ist familienfreundlich. Behandle andere Spieler, ihre Tiere und ihre Zimmer freundlich.',
            'Nutze Anzeigenamen, Bios, Geschenknotizen oder Postkarten-Bildtexte nicht für Belästigung, Drohungen, Werbung oder zum Teilen persönlicher Daten. Meldungen gehen über das Admin-Panel an Moderatoren; du kannst auch an ' + LEGAL.contactEmail + ' schreiben.',
            'KI-Gefährten sind Charaktere, keine Menschen. Sie sind freundlich gestaltet, ohne Abhängigkeit, Schuldgefühle oder Ausgaben zu fördern.',
            'PAWBIT hat keinen öffentlichen Chat und keine Direktnachrichten. Soziale Funktionen gelten zwischen Freunden, die sich gegenseitig angenommen haben, und die Auffindbarkeit kann jederzeit in den Einstellungen ausgeschaltet werden. Nutzer unter 16 starten mit ausgeschalteter Auffindbarkeit.',
          ],
        },
        {
          heading: 'Unser Versprechen für Tiere',
          body: [
            'Gefährten sterben nie. Bedürfnisse haben Mindestwerte, Offline-Zeit ist auf 24 Stunden begrenzt und wesentliche Pflege (Futter, Wasser, Hygiene, Schlaf und Medizin) ist nie kostenpflichtig.',
          ],
        },
      ],
    },
    help: {
      title: 'Hilfe-Center',
      intro: 'Kurze Antworten auf häufige Fragen zu Spiel, Chat, Datenschutz und Chrome-Erweiterung.',
      sections: [
        {
          heading: 'Erste Schritte',
          body: [
            'Erstelle ein Konto auf der Registrierungsseite, bestätige deine E-Mail (optional) und wähle einen der zwölf Gefährten kostenlos. Benenne deinen Gefährten und sieh zu, wie das Ei nach etwa 20 Sekunden schlüpft.',
            'Öffne deinen Gefährten über die Seitenleiste, füttere, spiele, chatte oder ändere sein Zimmer. Tägliche Quests im Dashboard und auf der Quest-Seite geben Münzen und Erfahrung. Mit Münzen kaufst du Futter und Möbel im Shop.',
          ],
        },
        {
          heading: 'Fütterung, Gesundheit und Schlaf',
          body: [
            'Beim Füttern wird Futter aus deinem Inventar verwendet. Kaufe mehr im Futtershop. Jeder Gefährte hat Lieblings- und unbeliebte Speisen, die die Reaktion verändern. Wasser und Bürsten sind immer kostenlose Aktionen.',
            'Ein Gefährte kann durch niedrige Gesundheit oder schlechte Hygiene leicht erkranken. Care Drops aus dem Shop heilen Krankheit, Sunny Vitamins heben die Gesundheit etwas. Ruhe und gute Pflege helfen ebenfalls bei der Genesung.',
            'Gefährten schlafen nach ihrem eigenen Zeitplan. Du kannst sie auch zudecken oder wecken. Im Schlaf warten Pflegeaktionen, bis sie aufwachen. Das Wachstum läuft auch nachts weiter.',
          ],
        },
        {
          heading: 'Minispiele und Belohnungen',
          body: [
            'Die Arcade hat zehn spielbare Spiele. Jede Runde startet eine kurze Server-Sitzung und übermittelt am Ende deinen Punktestand. Belohnungen hängen von Punktestand, Energie des Gefährten und Charakterboni ab.',
            'Der Server lehnt Punkte ab, die zu schnell eintreffen, das Spiellimit überschreiten oder dieselbe Sitzung wiederholen. Täglich belohnte Spiele sind begrenzt, damit Tiere sich ausruhen können.',
          ],
        },
        {
          heading: 'KI-Chat und Erinnerung',
          id: 'ai',
          body: [
            'Jeder Gefährte antwortet in eigener Stimme auf Basis von Persönlichkeit, Bedürfnissen, letzten Aktivitäten und gespeicherten Erinnerungen. Erinnerungen entstehen aus Fakten, die du teilst (zum Beispiel dein Name, Lieblingsdinge oder wichtige Daten). Du kannst jede Erinnerung auf der Chat-Seite prüfen und löschen.',
            'Wenn auf dem Server ein KI-Anbieter konfiguriert ist, kommen Antworten über einen serverseitigen Aufruf von dort. Sonst antwortet die eingebaute lokale Persona-Engine und der Chat ist als lokal gekennzeichnet. Beide Wege nutzen dieselbe Sicherheitsmoderation. KI-Ausgaben ändern nie Tierstatistiken.',
            'Du sprichst immer mit einem KI-System, nicht mit einem Menschen. Du kannst den KI-Chat jederzeit in den Einstellungen ausschalten.',
          ],
        },
        {
          heading: 'Chrome-Erweiterung einrichten',
          id: 'extension',
          body: [
            'Die Erweiterung liegt in diesem Projekt unter apps/extension. Baue sie mit npm run build -w @pawbit/extension (oder npm run build:extension im Projektstamm). Das erzeugt apps/extension/dist mit manifest.json und allen Dateien.',
            'Öffne chrome://extensions in Chrome 116 oder neuer, aktiviere den Entwicklermodus, wähle „Load unpacked“ und wähle apps/extension/dist. Hefte PAWBIT an die Symbolleiste. Klicke auf das Symbol, um dich mit deinem PAWBIT-Konto und der Serveradresse (Standard http://localhost:8787) anzumelden.',
            'Das Popup zeigt deinen Gefährten und Schnellaktionen. Die Side-Panel-Schaltfläche öffnet das volle Erlebnis in Chrome. Um den schwebenden Gefährten auf Websites anzuzeigen, öffne die Erweiterungseinstellungen, erteile die optionale Website-Berechtigung und füge auszuschließende Seiten hinzu.',
            'Berechtigungen: storage speichert Anmeldetoken und Einstellungen lokal; sidePanel zeigt das Spiel im Seitenpanel von Chrome; notifications sendet stummschaltbare Pflegeerinnerungen; alarms plant die Hintergrund-Synchronisierung etwa einmal pro Minute; activeTab öffnet die App; scripting wird nur verwendet, um den schwebenden Gefährten einzuschleusen, nachdem du ihn aktiviert und erlaubt hast. Die Erweiterung liest nie Seiteninhalte oder Browserverlauf. Banking-, Webmail-, Wallet- und Passwortmanager-Seiten sind standardmäßig ausgeschlossen.',
          ],
        },
        {
          heading: 'Gerätewechsel',
          body: [
            'Dein Konto ist überall gleich. Melde dich in einem anderen Browser oder in der Erweiterung an, und deine Tiere, dein Inventar, deine Quests und dein Chatverlauf sind da. Alte Sitzungen kannst du in Einstellungen → Geräte & Sicherheit prüfen und widerrufen.',
          ],
        },
      ],
    },
  },
  fr: {
    about: {
      title: 'À propos de PAWBIT',
      intro: 'PAWBIT est un univers vivant de compagnons virtuels pour votre navigateur. Il mêle les soins classiques d’un Tamagotchi à des compagnons pixel-art originaux, une vraie simulation, des conversations IA facultatives et un compagnon Chrome. Le slogan le dit le mieux : un petit ami, tout un nouveau monde.',
      sections: [
        {
          heading: 'Ce qui rend PAWBIT différent',
          body: [
            'Chaque compagnon est original. Les douze personnages sont dessinés sous forme de grilles de sprites 32×32 écrites à la main et rendues par un moteur pixel-art commun. Ce ne sont ni des emojis, ni des images de banque, ni des espaces réservés.',
            'Un seul moteur de personnage configurable remplace douze jeux codés en dur. Chaque compagnon est une donnée de configuration : besoins, modificateurs, plats préférés, horaire de sommeil, capacités, style de dialogue et trois branches d’évolution.',
            'Le serveur est la seule autorité pour l’état des compagnons, la monnaie et la progression. Le navigateur calcule un aperçu en direct à partir des horodatages, et chaque action est validée et enregistrée côté serveur.',
          ],
        },
        {
          heading: 'Développé ouvertement et honnêtement',
          body: [
            'Les fonctions nécessitant des comptes externes sont branchées comme de vraies intégrations aux états clairs. Le chat IA bascule vers un moteur de persona local étiqueté si aucune clé de fournisseur n’est configurée. Le paiement Premium affiche un message clair « non configuré » tant que les clés Stripe ne sont pas fournies. Les e-mails passent par la console en développement et par SMTP quand l’exploitant le configure.',
            'Rien dans PAWBIT ne prétend fonctionner si ce n’est pas le cas. Chaque fonction indisponible explique ce qui manque.',
          ],
        },
        {
          id: 'community',
          heading: 'Règles de la communauté',
          body: [
            'PAWBIT convient à toute la famille. Traitez les autres joueurs, leurs compagnons et leurs chambres avec bienveillance.',
            'N’utilisez pas les noms affichés, biographies, notes de cadeaux ou légendes de cartes postales pour harceler, menacer, faire de la publicité ou partager des données personnelles. Les signalements vont aux modérateurs via le panneau d’administration ; vous pouvez aussi écrire à ' + LEGAL.contactEmail + '.',
            'Les compagnons IA sont des personnages, pas des personnes. Ils sont conçus pour être amicaux sans encourager la dépendance, la culpabilité ou les dépenses.',
            'PAWBIT n’a ni chat public ni messages directs. Les fonctions sociales fonctionnent entre amis qui se sont acceptés, et la visibilité peut être désactivée à tout moment dans Paramètres. Les utilisateurs de moins de 16 ans commencent avec la visibilité désactivée.',
          ],
        },
        {
          heading: 'Notre promesse pour les compagnons',
          body: [
            'Les compagnons ne meurent jamais. Les besoins ont un plancher, le temps hors ligne est plafonné à 24 heures et les soins essentiels (nourriture, eau, hygiène, sommeil et médicaments) ne sont jamais payants.',
          ],
        },
      ],
    },
    help: {
      title: 'Centre d’aide',
      intro: 'Des réponses courtes aux questions fréquentes sur le jeu, le chat, la confidentialité et l’extension Chrome.',
      sections: [
        {
          heading: 'Premiers pas',
          body: [
            'Créez un compte sur la page d’inscription, vérifiez votre e-mail (facultatif) et choisissez l’un des douze compagnons gratuitement. Donnez-lui un nom et regardez l’œuf éclore au bout d’environ 20 secondes.',
            'Utilisez la barre latérale pour ouvrir votre compagnon, le nourrir, jouer, discuter ou changer sa chambre. Les quêtes quotidiennes du tableau de bord et de la page Quêtes rapportent des pièces et de l’expérience. Les pièces achètent nourriture et meubles dans la boutique.',
          ],
        },
        {
          heading: 'Nourriture, santé et sommeil',
          body: [
            'Le repas utilise la nourriture de votre inventaire. Achetez-en plus à la boutique de nourriture. Chaque compagnon a des plats préférés et détestés qui changent sa réaction. L’eau et le brossage sont toujours gratuits.',
            'Un compagnon peut tomber légèrement malade à cause d’une faible santé ou d’une mauvaise hygiène. Les Care Drops de la boutique soignent la maladie et les Sunny Vitamins augmentent un peu la santé. Le repos et de bons soins aident aussi à la guérison.',
            'Les compagnons dorment selon leur propre horaire. Vous pouvez aussi les border ou les réveiller. Pendant le sommeil, les soins attendent leur réveil. La croissance continue la nuit.',
          ],
        },
        {
          heading: 'Mini-jeux et récompenses',
          body: [
            'L’arcade compte dix jeux jouables. Chaque manche démarre une courte session serveur et envoie votre score à la fin. Les récompenses dépendent du score, de l’énergie du compagnon et de ses bonus de personnage.',
            'Le serveur rejette les scores reçus trop vite, dépassant la limite du jeu ou répétant la même session. Les jeux récompensés quotidiens sont plafonnés pour que les compagnons se reposent.',
          ],
        },
        {
          heading: 'Chat IA et mémoire',
          id: 'ai',
          body: [
            'Chaque compagnon répond avec sa propre voix selon sa personnalité, ses besoins, ses activités récentes et ses souvenirs enregistrés. Les souvenirs sont créés à partir des faits que vous partagez (par exemple votre prénom, vos goûts ou des dates importantes). Vous pouvez consulter et supprimer chaque souvenir sur la page de chat.',
            'Quand un fournisseur d’IA est configuré sur le serveur, les réponses viennent de lui par un appel côté serveur. Sinon, le moteur de persona local intégré répond et le chat est marqué comme local. Les deux parcours utilisent la même modération de sécurité. La sortie de l’IA ne modifie jamais les statistiques des compagnons.',
            'Vous parlez toujours à un système d’IA, pas à un humain. Vous pouvez désactiver le chat IA à tout moment dans Paramètres.',
          ],
        },
        {
          heading: 'Installer l’extension Chrome',
          id: 'extension',
          body: [
            'L’extension se trouve dans ce projet sous apps/extension. Compilez-la avec npm run build -w @pawbit/extension (ou npm run build:extension depuis la racine du projet). Cela crée apps/extension/dist avec manifest.json et toutes les ressources.',
            'Ouvrez chrome://extensions dans Chrome 116 ou plus récent, activez le mode Développeur, choisissez « Load unpacked » et sélectionnez apps/extension/dist. Épinglez PAWBIT à la barre d’outils. Cliquez sur l’icône pour vous connecter avec votre compte PAWBIT et l’adresse du serveur (par défaut http://localhost:8787).',
            'Le popup affiche votre compagnon et des actions rapides. Le bouton Side Panel ouvre l’expérience complète dans Chrome. Pour afficher le compagnon flottant sur les sites, ouvrez les paramètres de l’extension, accordez l’autorisation facultative et ajoutez les sites à exclure.',
            'Autorisations : storage conserve localement le jeton de connexion et les préférences ; sidePanel affiche le jeu dans le panneau latéral de Chrome ; notifications envoie des rappels de soins que vous pouvez couper ; alarms planifie la synchronisation en arrière-plan environ une fois par minute ; activeTab ouvre l’application ; scripting sert uniquement à injecter le compagnon flottant après activation et autorisation. L’extension ne lit jamais le contenu des pages ni l’historique de navigation. Les sites bancaires, de webmail, de portefeuille et de gestionnaire de mots de passe sont exclus par défaut.',
          ],
        },
        {
          heading: 'Changer d’appareil',
          body: [
            'Votre compte est le même partout. Connectez-vous sur un autre navigateur ou dans l’extension : vos compagnons, votre inventaire, vos quêtes et votre historique de chat sont là. Les anciennes sessions peuvent être consultées et révoquées dans Paramètres → Appareils et sécurité.',
          ],
        },
      ],
    },
  },
  es: {
    about: {
      title: 'Acerca de PAWBIT',
      intro: 'PAWBIT es un universo vivo de mascotas virtuales para tu navegador. Combina el cuidado clásico de Tamagotchi con compañeros originales de pixel art, simulación real, conversación opcional con IA y un compañero para Chrome. El lema lo dice mejor: un pequeño amigo, todo un mundo nuevo.',
      sections: [
        {
          heading: 'Qué hace diferente a PAWBIT',
          body: [
            'Cada compañero es original. Los doce personajes están dibujados como cuadrículas de sprites de 32×32 hechas a mano y se renderizan con un motor de pixel art compartido. No son emojis, imágenes de stock ni marcadores de posición.',
            'Hay un solo motor de personajes configurable en lugar de doce juegos programados a medida. Cada compañero son datos de configuración: necesidades, modificadores, comidas favoritas, horario de sueño, habilidades, estilo de diálogo y tres ramas de evolución.',
            'El servidor es la única autoridad sobre el estado de las mascotas, la moneda y el progreso. El navegador calcula una vista previa en directo a partir de las marcas de tiempo, y cada acción se valida y guarda en el servidor.',
          ],
        },
        {
          heading: 'Construido con transparencia y honestidad',
          body: [
            'Las funciones que necesitan cuentas externas están conectadas como integraciones reales con estados claros. El chat con IA recurre a un motor de personaje local etiquetado cuando no hay clave de proveedor. El pago Premium muestra un mensaje claro de «no configurado» hasta que se faciliten las claves de Stripe. El correo usa la consola en desarrollo y SMTP cuando el operador lo configura.',
            'Nada en PAWBIT afirma funcionar si no lo hace. Cada función no disponible explica qué falta.',
          ],
        },
        {
          id: 'community',
          heading: 'Normas de la comunidad',
          body: [
            'PAWBIT es para toda la familia. Trata con amabilidad a los demás jugadores, sus mascotas y sus habitaciones.',
            'No uses los nombres visibles, biografías, notas de regalo ni pies de tarjeta postal para acosar, amenazar, anunciar o compartir datos personales. Los reportes llegan a moderación desde el panel de administración; también puedes escribir a ' + LEGAL.contactEmail + '.',
            'Los compañeros de IA son personajes, no personas. Están diseñados para ser amistosos sin fomentar la dependencia, la culpa ni el gasto.',
            'PAWBIT no tiene chat público ni mensajes directos. Las funciones sociales funcionan entre amigos que se han aceptado, y la visibilidad se puede desactivar en cualquier momento en Ajustes. Los usuarios menores de 16 años empiezan con la visibilidad desactivada.',
          ],
        },
        {
          heading: 'Nuestra promesa con las mascotas',
          body: [
            'Los compañeros nunca mueren. Las necesidades tienen un mínimo, el tiempo desconectado está limitado a 24 horas y el cuidado esencial (comida, agua, higiene, sueño y medicina) nunca está bloqueado tras un pago.',
          ],
        },
      ],
    },
    help: {
      title: 'Centro de ayuda',
      intro: 'Respuestas breves a preguntas frecuentes sobre juego, chat, privacidad y la extensión de Chrome.',
      sections: [
        {
          heading: 'Primeros pasos',
          body: [
            'Crea una cuenta en la página de registro, verifica tu correo (opcional) y elige gratis cualquiera de los doce compañeros. Ponle nombre y mira cómo el huevo eclosiona a los 20 segundos aproximadamente.',
            'Usa la barra lateral para abrir a tu compañero, alimentarlo, jugar, charlar o cambiar su habitación. Las misiones diarias del panel y de la página Misiones dan monedas y experiencia. Con las monedas se compra comida y mobiliario en la tienda.',
          ],
        },
        {
          heading: 'Alimentación, salud y sueño',
          body: [
            'Alimentar usa comida de tu inventario. Compra más en la tienda de comida. Cada compañero tiene comidas favoritas y que no le gustan, que cambian su reacción. El agua y el cepillado son siempre gratis.',
            'Un compañero puede sentirse algo indispuesto por poca salud o mala higiene. Las Care Drops de la tienda curan la enfermedad y las Sunny Vitamins suben un poco la salud. El descanso y los buenos cuidados también ayudan a recuperarse.',
            'Los compañeros duermen según su propio horario. También puedes arroparlos o despertarlos. Mientras duermen, las acciones de cuidado esperan a que se despierten. El crecimiento sigue durante la noche.',
          ],
        },
        {
          heading: 'Minijuegos y recompensas',
          body: [
            'La arcade tiene diez juegos jugables. Cada ronda inicia una breve sesión en el servidor y envía tu puntuación al final. Las recompensas dependen de la puntuación, la energía del compañero y sus bonificaciones de personaje.',
            'El servidor rechaza puntuaciones que llegan demasiado rápido, superan el límite del juego o repiten la misma sesión. Los juegos con recompensa diaria tienen tope para que las mascotas descansen.',
          ],
        },
        {
          heading: 'Chat con IA y memoria',
          id: 'ai',
          body: [
            'Cada compañero responde con su propia voz según su personalidad, necesidades, actividades recientes y recuerdos guardados. Los recuerdos se crean a partir de datos que compartes (por ejemplo tu nombre, cosas favoritas o fechas importantes). Puedes revisar y borrar cada recuerdo en la página de chat.',
            'Si el servidor tiene configurado un proveedor de IA, las respuestas llegan de él mediante una llamada del servidor. Si no, responde el motor local de personaje integrado y el chat se etiqueta como local. Ambas rutas usan la misma moderación de seguridad. La salida de la IA nunca cambia las estadísticas de la mascota.',
            'Siempre hablas con un sistema de IA, no con una persona. Puedes desactivar el chat con IA en cualquier momento en Ajustes.',
          ],
        },
        {
          heading: 'Configurar la extensión de Chrome',
          id: 'extension',
          body: [
            'La extensión está en este proyecto dentro de apps/extension. Compílala con npm run build -w @pawbit/extension (o npm run build:extension desde la raíz del proyecto). Esto crea apps/extension/dist con manifest.json y todos los recursos.',
            'Abre chrome://extensions en Chrome 116 o posterior, activa el modo Desarrollador, elige «Load unpacked» y selecciona apps/extension/dist. Fija PAWBIT en la barra de herramientas. Haz clic en el icono para iniciar sesión con tu cuenta PAWBIT y la dirección del servidor (por defecto http://localhost:8787).',
            'El popup muestra a tu compañero y acciones rápidas. El botón Side Panel abre toda la experiencia dentro de Chrome. Para mostrar el compañero flotante en sitios web, abre los ajustes de la extensión, concede el permiso opcional de sitio y añade los sitios que quieras excluir.',
            'Permisos explicados: storage guarda localmente tu token de sesión y preferencias; sidePanel muestra el juego en el panel lateral de Chrome; notifications envía recordatorios de cuidado que puedes silenciar; alarms programa la sincronización en segundo plano aproximadamente cada minuto; activeTab abre la aplicación; scripting solo se usa para inyectar el compañero flotante después de activarlo y conceder permiso. La extensión nunca lee el contenido de las páginas ni el historial de navegación. Los sitios de banca, correo web, billeteras y gestores de contraseñas se excluyen por defecto.',
          ],
        },
        {
          heading: 'Cambiar de dispositivo',
          body: [
            'Tu cuenta es la misma en todas partes. Inicia sesión en otro navegador o en la extensión y tendrás allí tus mascotas, inventario, misiones e historial de chat. Las sesiones antiguas se pueden revisar y revocar en Ajustes → Dispositivos y seguridad.',
          ],
        },
      ],
    },
  },
};

export default {} as LocaleBundle;
