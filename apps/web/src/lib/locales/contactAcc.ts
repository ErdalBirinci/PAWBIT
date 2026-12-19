import type { LocaleBundle } from '../i18n';
import type { InfoContent } from './info';
import { LEGAL } from '@pawbit/engine';

const MAIL = LEGAL.contactEmail;

export const CONTACT_ACC: Record<'en' | 'fi' | 'tr' | 'de' | 'fr' | 'es', Pick<InfoContent, 'contact' | 'accessibility'>> = {
  en: {
    accessibility: {
      title: 'Accessibility Statement',
      intro: `PAWBIT aims to be usable by everyone, including people with disabilities. Contact for accessibility feedback: ${MAIL}. Last updated: ${LEGAL.updatedAt}.`,
      sections: [
        {
          heading: 'Our commitment',
          body: [
            'We work towards WCAG 2.1 level AA and the European Accessibility Act requirements for digital services. Accessibility is part of ongoing development, not a one-time audit.',
          ],
        },
        {
          heading: 'What is in place',
          body: [
            'The interface uses semantic headings, form labels, ARIA roles for tabs, dialogs and toggles, visible focus styles and keyboard-operable controls. Text and background colours are designed for contrast in dark and light themes, and CSS disables animations when the system reduced-motion setting is on.',
            'The floating Chrome companion offers a keyboard-accessible hide control and respects an exclusion list; the extension popup and side panel use native HTML controls.',
          ],
        },
        {
          heading: 'Known limitations',
          body: [
            'The mini-games rely on rapid keyboard or pointer timing, which can be difficult for some users with motor impairments. Privacy, Terms and Cookie legal documents are published in English for legal accuracy; the rest of the site is available in six languages. An independent screen-reader and contrast audit has not yet been carried out.',
          ],
        },
        {
          heading: 'Feedback and enforcement',
          body: [
            `If a page or game blocks you, e-mail ${MAIL} with the page name, your browser and what happened. We aim to reply within 14 days and to fix confirmed barriers in the next update.`,
            'If you are in the EU and are not satisfied with our reply, you can contact the accessibility enforcement body or the consumer protection authority in your country.',
          ],
        },
      ],
    },
    contact: {
      title: 'Contact',
      intro: `PAWBIT is operated by ${LEGAL.operatorName}. E-mail is the fastest way to reach us for support, privacy, legal and security questions.`,
      sections: [
        {
          heading: 'Support and feedback',
          body: [
            `E-mail: ${MAIL}. We answer support questions within a few days.`,
            'Bug reports: include where it happened, what you clicked and what you expected. Screenshots help. Never send your password or session cookie.',
            'Privacy and data requests: use Settings → Data to export or delete your data directly. For access, correction, objection or guardian requests, e-mail us from your registered address. We reply within 30 days (GDPR) or 45 days (CCPA/CPRA).',
          ],
        },
        {
          heading: 'Legal, moderation and security',
          body: [
            `Terms, privacy, cookies and accessibility questions: ${MAIL}.`,
            `Report illegal content, harassment or a terms violation with the in-app Report button or by e-mail at ${MAIL}. We review reports without undue delay and explain the outcome.`,
            `Security vulnerabilities: report them privately to ${MAIL} with reproduction steps and affected pages before public disclosure. Our security.txt is served at /.well-known/security.txt.`,
          ],
        },
        {
          heading: 'Running your own PAWBIT instance?',
          body: [
            'If you host PAWBIT for others, you are the data controller for that instance. Replace the operator name and contact details on this page and in the Privacy Policy, and make sure they reflect your hosting, backups, providers and retention.',
            'See docs/DEPLOYMENT.md for setup, environment variables and operations.',
          ],
        },
      ],
    },
  },
  fi: {
    accessibility: {
      title: 'Saavutettavuusseloste',
      intro: `PAWBIT pyrkii olemaan kaikkien käytettävissä, myös vammaisten ihmisten. Palautetta saavutettavuudesta: ${MAIL}. Päivitetty viimeksi ${LEGAL.updatedAt}.`,
      sections: [
        {
          heading: 'Sitoumuksemme',
          body: [
            'Tavoittelemme WCAG 2.1 AA -tasoa ja digitaalisten palveluiden eurooppalaisen saavutettavuusdirektiivin vaatimuksia. Saavutettavuus on osa jatkuvaa kehitystä, ei kertaluontoinen tarkastus.',
          ],
        },
        {
          heading: 'Mikä on jo hoidossa',
          body: [
            'Käyttöliittymä käyttää semanttisia otsikoita, lomakeotsikoita, välilehtien, valintaikkunoiden ja kytkinten ARIA-rooleja, näkyviä kohdistustyylejä ja näppäimistöllä käytettäviä säätimiä. Tekstin ja taustan värit on suunniteltu tumman ja vaalean teeman kontrastille, ja CSS poistaa animaatiot, kun järjestelmän liikkeen vähennys -asetus on päällä.',
            'Chromen kelluva kumppani tarjoaa näppäimistöllä käytettävän piilotussäätimen ja noudattaa poissulkulistaa; laajennuksen ponnahdusikkuna ja sivupaneeli käyttävät natiiveja HTML-säätimiä.',
          ],
        },
        {
          heading: 'Tunnetut rajoitteet',
          body: [
            'Minipelit perustuvat nopeaan näppäimistö- tai osoitinajoitukseen, mikä voi olla vaikeaa joillekin liikuntarajoitteisille käyttäjille. Tietosuoja-, käyttöehto- ja evästeselosteet julkaistaan englanniksi oikeudellisen tarkkuuden vuoksi; muu sivusto on kuudella kielellä. Riippumatonta näytönluku- ja kontrastitarkastusta ei ole vielä tehty.',
          ],
        },
        {
          heading: 'Palaute ja valvonta',
          body: [
            `Jos sivu tai peli estää sinua, lähetä sähköpostia osoitteeseen ${MAIL} sivun nimellä, selaimellasi ja kuvauksella siitä, mitä tapahtui. Vastaamme mielellämme 14 päivän kuluessa ja korjaamme vahvistetut esteet seuraavassa päivityksessä.`,
            'Jos olet EU:ssa etkä ole tyytyväinen vastaukseemme, voit ottaa yhteyttä maasi saavutettavuuden valvontaviranomaiseen tai kuluttajansuojaviranomaiseen.',
          ],
        },
      ],
    },
    contact: {
      title: 'Yhteystiedot',
      intro: `PAWBITia ylläpitää ${LEGAL.operatorName}. Sähköposti on nopein tapa tavoittaa meidät tuki-, tietosuoja-, oikeudellisissa ja turvallisuuskysymyksissä.`,
      sections: [
        {
          heading: 'Tuki ja palaute',
          body: [
            `Sähköposti: ${MAIL}. Vastaamme tukikysymyksiin muutaman päivän kuluessa.`,
            'Virheilmoitukset: kerro missä virhe tapahtui, mitä klikkasit ja mitä odotit. Kuvakaappaukset auttavat. Älä koskaan lähetä salasanaasi tai istuntoevästettäsi.',
            'Tietosuoja- ja datapyynnöt: käytä kohtaa Asetukset → Data viedäksesi tai poistaaksesi tietosi suoraan. Käyttöoikeus-, korjaus-, vastustus- tai huoltajapyynnöissä lähetä sähköpostia rekisteröidystä osoitteestasi. Vastaamme 30 päivän (GDPR) tai 45 päivän (CCPA/CPRA) kuluessa.',
          ],
        },
        {
          heading: 'Oikeudelliset asiat, moderointi ja turvallisuus',
          body: [
            `Käyttöehdot, tietosuoja, evästeet ja saavutettavuus: ${MAIL}.`,
            `Ilmoita laittomasta sisällöstä, häirinnästä tai käyttöehtojen rikkomuksesta sovelluksen Ilmoita-painikkeella tai sähköpostitse osoitteeseen ${MAIL}. Käsittelemme ilmoitukset viipymättä ja selitämme lopputuloksen.`,
            `Tietoturva-aukot: ilmoita niistä yksityisesti osoitteeseen ${MAIL} sekä toistamisohjeet ja asiaan liittyvät sivut ennen julkistamista. security.txt-tiedostomme on osoitteessa /.well-known/security.txt.`,
          ],
        },
        {
          heading: 'Ylläpidätkö omaa PAWBIT-instanssia?',
          body: [
            'Jos ylläpidät PAWBITia muille, olet kyseisen instanssin rekisterinpitäjä. Vaihda ylläpitäjän nimi ja yhteystiedot tälle sivulle ja tietosuojaselosteeseen sekä varmista, että ne vastaavat hosting-, varmuuskopiointi-, palveluntarjoaja- ja säilytyskäytäntöjäsi.',
            'Katso asetukset, ympäristömuuttujat ja ylläpito tiedostosta docs/DEPLOYMENT.md.',
          ],
        },
      ],
    },
  },
  tr: {
    accessibility: {
      title: 'Erişilebilirlik Beyanı',
      intro: `PAWBIT, engelli kişiler dâhil herkes tarafından kullanılabilir olmayı hedefler. Erişilebilirlik geri bildirimi için iletişim: ${MAIL}. Son güncelleme: ${LEGAL.updatedAt}.`,
      sections: [
        {
          heading: 'Taahhüdümüz',
          body: [
            'Dijital hizmetler için WCAG 2.1 AA düzeyi ve Avrupa Erişilebilirlik Yasası gerekliliklerine doğru çalışıyoruz. Erişilebilirlik tek seferlik bir denetim değil, sürekli geliştirmenin parçasıdır.',
          ],
        },
        {
          heading: 'Hâlihazırda neler var',
          body: [
            'Arayüz anlamlı başlıklar, form etiketleri, sekmeler, iletişim kutuları ve anahtarlar için ARIA rolleri, görünür odak stilleri ve klavyeyle kullanılabilir kontroller kullanır. Metin ve arka plan renkleri koyu ve açık temalarda kontrast için tasarlanmıştır; sistemde hareketi azalt ayarı açıkken CSS animasyonları devre dışı bırakır.',
            'Chrome’daki yüzen dost, klavyeyle erişilebilir bir gizleme denetimi sunar ve hariç tutma listesine uyar; uzantının açılır penceresi ve yan paneli yerel HTML kontrolleri kullanır.',
          ],
        },
        {
          heading: 'Bilinen sınırlamalar',
          body: [
            'Mini oyunlar hızlı klavye veya işaretçi zamanlamasına dayanır; bu, bazı motor engelli kullanıcılar için zor olabilir. Gizlilik, Kullanım Şartları ve Çerez hukuki belgeleri hukuki doğruluk için İngilizce yayımlanır; sitenin geri kalanı altı dilde sunulur. Bağımsız bir ekran okuyucu ve kontrast denetimi henüz yapılmamıştır.',
          ],
        },
        {
          heading: 'Geri bildirim ve uygulama',
          body: [
            `Bir sayfa veya oyun sizi engelliyorsa sayfa adı, tarayıcınız ve ne olduğuyla birlikte ${MAIL} adresine e-posta gönderin. 14 gün içinde yanıt vermeyi ve doğrulanan engelleri bir sonraki güncellemede düzeltmeyi hedefliyoruz.`,
            'AB’deyseniz ve yanıtımızdan memnun değilseniz ülkenizdeki erişilebilirlik uygulama kurumuna veya tüketici koruma otoritesine başvurabilirsiniz.',
          ],
        },
      ],
    },
    contact: {
      title: 'İletişim',
      intro: `PAWBIT, ${LEGAL.operatorName} tarafından işletilir. Destek, gizlilik, hukuk ve güvenlik sorularında bize ulaşmanın en hızlı yolu e-postadır.`,
      sections: [
        {
          heading: 'Destek ve geri bildirim',
          body: [
            `E-posta: ${MAIL}. Destek sorularına birkaç gün içinde yanıt veriyoruz.`,
            'Hata bildirimleri: nerede olduğunu, neye tıkladığınızı ve ne beklediğinizi ekleyin. Ekran görüntüleri yardımcı olur. Şifrenizi veya oturum çerezinizi asla göndermeyin.',
            'Gizlilik ve veri talepleri: verilerinizi doğrudan dışa aktarmak veya silmek için Ayarlar → Veri bölümünü kullanın. Erişim, düzeltme, itiraz veya veli talepleri için kayıtlı adresinizden e-posta gönderin. 30 gün (GDPR) veya 45 gün (CCPA/CPRA) içinde yanıt veriyoruz.',
          ],
        },
        {
          heading: 'Hukuk, moderasyon ve güvenlik',
          body: [
            `Şartlar, gizlilik, çerezler ve erişilebilirlik soruları: ${MAIL}.`,
            `Yasa dışı içeriği, tacizi veya şart ihlalini uygulamadaki Report düğmesiyle ya da ${MAIL} adresine e-posta ile bildirin. Bildirimleri gecikme olmadan inceler ve sonucu açıklarız.`,
            `Güvenlik açıkları: herkese açık paylaşımdan önce yeniden üretim adımları ve etkilenen sayfalarla birlikte ${MAIL} adresine özel olarak bildirin. security.txt dosyamız /.well-known/security.txt adresinde sunulur.`,
          ],
        },
        {
          heading: 'Kendi PAWBIT örneğinizi mi çalıştırıyorsunuz?',
          body: [
            'PAWBIT’i başkaları için barındırıyorsanız o örnek için veri sorumlusu sizsiniz. Bu sayfadaki ve Gizlilik Politikası’ndaki işletmeci adını ve iletişim bilgilerini değiştirin; barındırma, yedekleme, sağlayıcı ve saklama süreçlerinizi yansıttığından emin olun.',
            'Kurulum, ortam değişkenleri ve işletim için docs/DEPLOYMENT.md dosyasına bakın.',
          ],
        },
      ],
    },
  },
  de: {
    accessibility: {
      title: 'Erklärung zur Barrierefreiheit',
      intro: `PAWBIT soll für alle nutzbar sein, auch für Menschen mit Behinderungen. Kontakt für Feedback zur Barrierefreiheit: ${MAIL}. Zuletzt aktualisiert: ${LEGAL.updatedAt}.`,
      sections: [
        {
          heading: 'Unsere Verpflichtung',
          body: [
            'Wir arbeiten auf WCAG 2.1 Stufe AA und die Anforderungen des Europäischen Barrierefreiheitsgesetzes für digitale Dienste hin. Barrierefreiheit ist Teil der laufenden Entwicklung, kein einmaliges Audit.',
          ],
        },
        {
          heading: 'Was umgesetzt ist',
          body: [
            'Die Oberfläche nutzt semantische Überschriften, Formularbeschriftungen, ARIA-Rollen für Tabs, Dialoge und Schalter, sichtbare Fokus-Stile und per Tastatur bedienbare Steuerelemente. Text- und Hintergrundfarben sind für Kontrast in dunklem und hellem Design ausgelegt, und CSS deaktiviert Animationen, wenn die Systemeinstellung „Bewegung reduzieren“ aktiv ist.',
            'Der schwebende Chrome-Begleiter bietet eine tastaturbedienbare Ausblenden-Schaltfläche und beachtet eine Ausschlussliste; Popup und Seitenpanel der Erweiterung nutzen native HTML-Steuerelemente.',
          ],
        },
        {
          heading: 'Bekannte Einschränkungen',
          body: [
            'Die Minispiele erfordern schnelles Reagieren mit Tastatur oder Zeiger, was für manche Nutzer mit motorischen Einschränkungen schwierig sein kann. Die Rechtstexte Datenschutz, Nutzungsbedingungen und Cookies werden aus rechtlicher Genauigkeit auf Englisch veröffentlicht; der Rest der Website ist in sechs Sprachen verfügbar. Ein unabhängiges Screenreader- und Kontrast-Audit wurde noch nicht durchgeführt.',
          ],
        },
        {
          heading: 'Feedback und Durchsetzung',
          body: [
            `Wenn eine Seite oder ein Spiel dich einschränkt, schreibe an ${MAIL} mit Seitenname, deinem Browser und einer Beschreibung. Wir antworten nach Möglichkeit innerhalb von 14 Tagen und beheben bestätigte Barrieren im nächsten Update.`,
            'Wenn du in der EU bist und mit unserer Antwort nicht zufrieden bist, kannst du dich an die Durchsetzungsstelle für Barrierefreiheit oder die Verbraucherschutzbehörde deines Landes wenden.',
          ],
        },
      ],
    },
    contact: {
      title: 'Kontakt',
      intro: `PAWBIT wird betrieben von ${LEGAL.operatorName}. E-Mail ist der schnellste Weg zu uns bei Support-, Datenschutz-, Rechts- und Sicherheitsfragen.`,
      sections: [
        {
          heading: 'Support und Feedback',
          body: [
            `E-Mail: ${MAIL}. Supportfragen beantworten wir innerhalb weniger Tage.`,
            'Fehlerberichte: nenne Ort, Klick und Erwartung. Screenshots helfen. Sende niemals dein Passwort oder Session-Cookie.',
            'Datenschutz- und Datenanfragen: Nutze Einstellungen → Daten, um deine Daten direkt zu exportieren oder zu löschen. Für Auskunfts-, Berichtigungs-, Widerspruchs- oder Erziehungsberechtigten-Anfragen schreibe uns von deiner registrierten Adresse. Wir antworten innerhalb von 30 Tagen (GDPR) oder 45 Tagen (CCPA/CPRA).',
          ],
        },
        {
          heading: 'Recht, Moderation und Sicherheit',
          body: [
            `Fragen zu Bedingungen, Datenschutz, Cookies und Barrierefreiheit: ${MAIL}.`,
            `Melde illegale Inhalte, Belästigung oder einen Verstoß gegen die Bedingungen über die Melden-Schaltfläche in der App oder per E-Mail an ${MAIL}. Wir prüfen Meldungen ohne unnötige Verzögerung und erklären das Ergebnis.`,
            `Sicherheitslücken: melde sie vertraulich an ${MAIL} mit Reproduktionsschritten und betroffenen Seiten, bevor du sie öffentlich machst. Unsere security.txt wird unter /.well-known/security.txt bereitgestellt.`,
          ],
        },
        {
          heading: 'Betreibst du eine eigene PAWBIT-Instanz?',
          body: [
            'Wenn du PAWBIT für andere hostest, bist du der Datenverantwortliche für diese Instanz. Ersetze Betreibername und Kontaktdaten auf dieser Seite und in der Datenschutzrichtlinie und stelle sicher, dass sie Hosting, Backups, Anbieter und Aufbewahrung widerspiegeln.',
            'Siehe docs/DEPLOYMENT.md für Einrichtung, Umgebungsvariablen und Betrieb.',
          ],
        },
      ],
    },
  },
  fr: {
    accessibility: {
      title: 'Déclaration d’accessibilité',
      intro: `PAWBIT vise à être utilisable par tous, y compris les personnes en situation de handicap. Contact pour les retours d’accessibilité : ${MAIL}. Dernière mise à jour : ${LEGAL.updatedAt}.`,
      sections: [
        {
          heading: 'Notre engagement',
          body: [
            'Nous travaillons vers le niveau AA de WCAG 2.1 et les exigences de l’European Accessibility Act pour les services numériques. L’accessibilité fait partie du développement continu, pas d’un audit ponctuel.',
          ],
        },
        {
          heading: 'Ce qui est en place',
          body: [
            'L’interface utilise des titres sémantiques, des étiquettes de formulaire, des rôles ARIA pour les onglets, dialogues et interrupteurs, des styles de focus visibles et des contrôles utilisables au clavier. Les couleurs de texte et de fond sont conçues pour le contraste dans les thèmes sombre et clair, et le CSS désactive les animations lorsque le réglage système de réduction des mouvements est actif.',
            'Le compagnon flottant Chrome propose un contrôle de masquage accessible au clavier et respecte une liste d’exclusion ; le popup et le panneau latéral de l’extension utilisent des contrôles HTML natifs.',
          ],
        },
        {
          heading: 'Limites connues',
          body: [
            'Les mini-jeux reposent sur une réaction rapide au clavier ou au pointeur, ce qui peut être difficile pour certains utilisateurs ayant des troubles moteurs. Les documents juridiques Confidentialité, Conditions et Cookies sont publiés en anglais pour préserver leur exactitude juridique ; le reste du site est disponible en six langues. Un audit indépendant des lecteurs d’écran et des contrastes n’a pas encore été réalisé.',
          ],
        },
        {
          heading: 'Retours et application',
          body: [
            `Si une page ou un jeu vous bloque, écrivez à ${MAIL} avec le nom de la page, votre navigateur et ce qui s’est passé. Nous visons une réponse sous 14 jours et la correction des obstacles confirmés dans la prochaine mise à jour.`,
            'Si vous êtes dans l’UE et n’êtes pas satisfait de notre réponse, vous pouvez contacter l’organisme d’application de l’accessibilité ou l’autorité de protection des consommateurs de votre pays.',
          ],
        },
      ],
    },
    contact: {
      title: 'Contact',
      intro: `PAWBIT est exploité par ${LEGAL.operatorName}. L’e-mail est le moyen le plus rapide de nous joindre pour le support, la confidentialité, le juridique et la sécurité.`,
      sections: [
        {
          heading: 'Support et retours',
          body: [
            `E-mail : ${MAIL}. Nous répondons aux questions de support en quelques jours.`,
            'Rapports de bugs : indiquez où cela s’est produit, ce que vous avez cliqué et ce que vous attendiez. Les captures d’écran aident. N’envoyez jamais votre mot de passe ni votre cookie de session.',
            'Demandes de confidentialité et de données : utilisez Paramètres → Données pour exporter ou supprimer vos données directement. Pour les demandes d’accès, de rectification, d’opposition ou d’un tuteur, écrivez-nous depuis votre adresse enregistrée. Nous répondons sous 30 jours (RGPD) ou 45 jours (CCPA/CPRA).',
          ],
        },
        {
          heading: 'Juridique, modération et sécurité',
          body: [
            `Questions sur les conditions, la confidentialité, les cookies et l’accessibilité : ${MAIL}.`,
            `Signalez un contenu illégal, du harcèlement ou une violation des conditions avec le bouton Signaler de l’application ou par e-mail à ${MAIL}. Nous examinons les signalements sans délai excessif et expliquons le résultat.`,
            `Vulnérabilités de sécurité : signalez-les en privé à ${MAIL} avec les étapes de reproduction et les pages concernées avant toute divulgation publique. Notre security.txt est servi à /.well-known/security.txt.`,
          ],
        },
        {
          heading: 'Vous hébergez votre propre instance PAWBIT ?',
          body: [
            'Si vous hébergez PAWBIT pour d’autres, vous êtes le responsable du traitement pour cette instance. Remplacez le nom de l’exploitant et les coordonnées sur cette page et dans la Politique de confidentialité, et assurez-vous qu’ils reflètent votre hébergement, vos sauvegardes, vos fournisseurs et votre conservation.',
            'Voir docs/DEPLOYMENT.md pour l’installation, les variables d’environnement et l’exploitation.',
          ],
        },
      ],
    },
  },
  es: {
    accessibility: {
      title: 'Declaración de accesibilidad',
      intro: `PAWBIT pretende ser usable por todas las personas, incluidas las personas con discapacidad. Contacto para comentarios de accesibilidad: ${MAIL}. Última actualización: ${LEGAL.updatedAt}.`,
      sections: [
        {
          heading: 'Nuestro compromiso',
          body: [
            'Trabajamos hacia el nivel AA de WCAG 2.1 y los requisitos de la Ley Europea de Accesibilidad para servicios digitales. La accesibilidad forma parte del desarrollo continuo, no de una auditoría puntual.',
          ],
        },
        {
          heading: 'Qué está en marcha',
          body: [
            'La interfaz usa encabezados semánticos, etiquetas de formulario, roles ARIA para pestañas, diálogos e interruptores, estilos de foco visibles y controles operables con teclado. Los colores de texto y fondo están diseñados para el contraste en temas oscuro y claro, y el CSS desactiva las animaciones cuando está activo el ajuste del sistema de reducir movimiento.',
            'El compañero flotante de Chrome ofrece un control de ocultar accesible por teclado y respeta una lista de exclusión; el popup y el panel lateral de la extensión usan controles HTML nativos.',
          ],
        },
        {
          heading: 'Limitaciones conocidas',
          body: [
            'Los minijuegos dependen de reacciones rápidas con teclado o puntero, lo que puede resultar difícil para algunas personas con discapacidad motriz. Los documentos legales de Privacidad, Términos y Cookies se publican en inglés por precisión jurídica; el resto del sitio está disponible en seis idiomas. Aún no se ha realizado una auditoría independiente de lectores de pantalla y contraste.',
          ],
        },
        {
          heading: 'Comentarios y cumplimiento',
          body: [
            `Si una página o juego te bloquea, escribe a ${MAIL} con el nombre de la página, tu navegador y lo que ocurrió. Procuramos responder en 14 días y corregir las barreras confirmadas en la próxima actualización.`,
            'Si estás en la UE y no estás satisfecho con nuestra respuesta, puedes contactar con el organismo de cumplimiento de accesibilidad o la autoridad de protección al consumidor de tu país.',
          ],
        },
      ],
    },
    contact: {
      title: 'Contacto',
      intro: `PAWBIT está operado por ${LEGAL.operatorName}. El correo electrónico es la vía más rápida para contactarnos por soporte, privacidad, temas legales y seguridad.`,
      sections: [
        {
          heading: 'Soporte y comentarios',
          body: [
            `Correo: ${MAIL}. Respondemos a las preguntas de soporte en unos días.`,
            'Informes de errores: incluye dónde ocurrió, qué hiciste clic y qué esperabas. Las capturas ayudan. Nunca envíes tu contraseña ni tu cookie de sesión.',
            'Solicitudes de privacidad y datos: usa Ajustes → Datos para exportar o eliminar tus datos directamente. Para solicitudes de acceso, rectificación, oposición o de tutor, escríbenos desde tu dirección registrada. Respondemos en 30 días (RGPD) o 45 días (CCPA/CPRA).',
          ],
        },
        {
          heading: 'Legal, moderación y seguridad',
          body: [
            `Preguntas sobre términos, privacidad, cookies y accesibilidad: ${MAIL}.`,
            `Denuncia contenido ilegal, acoso o incumplimiento de los términos con el botón Reportar de la app o por correo a ${MAIL}. Revisamos los reportes sin demora indebida y explicamos el resultado.`,
            `Vulnerabilidades de seguridad: repórtalas en privado a ${MAIL} con pasos de reproducción y páginas afectadas antes de su divulgación pública. Nuestro security.txt se sirve en /.well-known/security.txt.`,
          ],
        },
        {
          heading: '¿Ejecutas tu propia instancia de PAWBIT?',
          body: [
            'Si alojas PAWBIT para otros, eres el responsable del tratamiento de esa instancia. Sustituye el nombre del operador y los datos de contacto en esta página y en la Política de privacidad, y asegúrate de que reflejen tu alojamiento, copias de seguridad, proveedores y conservación.',
            'Consulta docs/DEPLOYMENT.md para la configuración, variables de entorno y operación.',
          ],
        },
      ],
    },
  },
};

export default {} as LocaleBundle;
