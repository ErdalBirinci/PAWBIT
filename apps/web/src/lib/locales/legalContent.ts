import type { LocaleBundle, Locale } from '../i18n';
import type { InfoContent, InfoPage } from './info';
import { LEGAL } from '@pawbit/engine';

const MAIL = LEGAL.contactEmail;

const LEGAL_EN: Pick<InfoContent, 'privacy' | 'terms' | 'cookies'> = {
  privacy: {
    title: 'Privacy Policy',
    intro: `How PAWBIT handles personal data. Controller: ${LEGAL.operatorName}, operating PAWBIT as an independent developer. Contact for every privacy request: ${MAIL}. Last updated: ${LEGAL.updatedAt} (version ${LEGAL.privacyVersion}).`,
    sections: [
      {
        id: 'controller',
        heading: 'Who is responsible for your data',
        body: [
          `PAWBIT is operated by ${LEGAL.operatorName} ("PAWBIT", "we"). For this deployment the operator is the data controller for account and game data. Contact: ${MAIL}.`,
          'If you use a PAWBIT instance hosted by another operator, that operator is the controller and can answer requests about that instance. The same applies to self-hosted copies.',
          'We do not have a Data Protection Officer because our processing does not meet the mandatory DPO threshold. Privacy requests go directly to the contact address above.',
        ],
      },
      {
        id: 'data',
        heading: 'Data we store and why',
        body: [
          'Account data: email address, display name, a salted scrypt password hash, role, email verification state, language, theme, time zone, age group and consent record (which policy version you accepted and when, plus guardian consent if you are 13 to 15).',
          'Game data: your companions (names, stats, care history, evolution history), inventory, coins and gems, transaction ledger, quests, achievements, game scores, diary entries, chat messages, saved memories, habitat layout, outfits, friends, visits, gifts and postcards.',
          'Session and security data: a hashed session token, device name, browser user agent string, timestamps and expiry. The raw token exists only in your cookie or extension storage. We use this data to keep you signed in and to stop abuse (legitimate interest, Art. 6(1)(f) GDPR).',
          'Optional product analytics: event names and small properties (for example "game_completed", game id, score), stored on our own server. Off by default. We use it only with your consent (Art. 6(1)(a) GDPR), which you can withdraw in Settings → Privacy.',
          'Product e-mails: occasional news about features and seasonal events, only if you opt in. Account-critical e-mails (verification, password reset) are transactional and always triggered by your request.',
          'Age group: we ask for your age group at sign-up to apply child-protection rules. We do not store a birth date or government ID.',
        ],
      },
      {
        id: 'legal-bases',
        heading: 'Legal bases (GDPR / UK GDPR)',
        body: [
          'Contract (Art. 6(1)(b)): creating your account and running the game, pets, social features and purchases.',
          'Legal obligation (Art. 6(1)(c)): keeping transaction and tax records where we are required to do so, and keeping consent records.',
          'Legitimate interests (Art. 6(1)(f)): account security, fraud and abuse prevention, moderation of reports, service reliability and debugging. We balance these against your rights.',
          'Consent (Art. 6(1)(a)): optional analytics, product e-mails, optional AI chat (when you send a message to an AI-enabled pet) and optional voice features. You can withdraw consent at any time; withdrawal does not affect earlier processing.',
          'Children (Art. 8): users must be at least 13. In countries where digital consent age is higher (for example 16 in many EU member states and the UK), users aged 13 to 15 need a parent or guardian to accept these policies on their behalf.',
        ],
      },
      {
        id: 'cookies',
        heading: 'Cookies, local storage and consent',
        body: [
          'Strictly necessary: one first-party session cookie, pawbit_session, HttpOnly, SameSite=Lax, Secure on HTTPS, valid for 30 days. It keeps you signed in and is exempt from consent rules because the service cannot work without it.',
          'Functional browser storage: pawbit-theme, pawbit-locale and game high-score values in localStorage. These stay on your device, are not sent to other parties and only remember your preferences.',
          'Optional analytics: first-party only, off by default, only after you switch it on in Settings → Privacy. You can switch it off again at any time. We do not use advertising cookies, cross-site trackers, pixels, device fingerprinting or third-party analytics.',
          'We honour Global Privacy Control (GPC) and Do Not Track signals by design: we do not sell or share personal data, so there is nothing to opt out of.',
          'The website loads all fonts, scripts and styles from its own server. No font CDN or third-party script receives your IP address.',
          'Full details are on the Cookie Policy page (/cookies).',
        ],
      },
      {
        id: 'sharing',
        heading: 'Sharing, providers and international transfers',
        body: [
          'We do not sell your personal data and do not share it for cross-context behavioural advertising. No advertising networks or data brokers receive data.',
          'Hosting operator: stores the database and runs the server on our behalf (processor).',
          'Stripe: processes Premium payments and billing portals. Stripe receives your e-mail address and payment details you enter there; we never see your full card number (controller/independent controller for payment data).',
          'AI provider (if configured): receives only the chat message you send and the context needed for a reply (pet persona, relevant memories, recent conversation). The key stays on the server. If no provider is configured, messages stay on our server and the local persona engine replies.',
          'E-mail provider (if SMTP is configured): receives your e-mail address and the message content to deliver transactional e-mails.',
          'Chrome Web Store / Google: if you install the extension through the store, Google processes the installation under its own policies. We receive aggregate store statistics only.',
          'Where a provider is outside your country, transfers rely on European Commission Standard Contractual Clauses, the EU–US Data Privacy Framework where the provider is certified, or equivalent safeguards required by local law. You can ask us for a copy of the applicable safeguards by e-mail.',
        ],
      },
      {
        id: 'ai',
        heading: 'AI processing and transparency (EU AI Act Art. 50)',
        body: [
          'You always know when you are using AI: chat replies are labelled with their source (external AI provider or the built-in local persona engine) and the chat screen states that you are talking to an AI character.',
          'AI replies are generated content, not statements from a human. They never change pet stats, currency or account settings. They may be inaccurate or odd and are not medical, legal or safety advice.',
          'Our design rules tell the model to be age-appropriate, avoid emotional dependency or guilt, avoid pretending to be human and avoid spending pressure. Output is filtered by the server.',
          'We do not use your chat content to train AI models. Check the privacy policy of the configured AI provider for its retention terms; chat messages can also be deleted at any time with "clear chat" or account deletion.',
          'AI chat is off by default for users under 16. Optional voice features use your browser speech APIs or your system speech synthesis.',
        ],
      },
      {
        id: 'retention',
        heading: 'How long we keep data',
        body: [
          'Account, pets, inventory, memories, diary and social data: kept until you delete your account. Deleting an account removes these records immediately.',
          'Chat messages: kept until you clear the chat, delete the account or delete individual memories. Memories are capped at 200 per pet.',
          'Sessions: expire after 30 days; revoked or expired sessions are removed by our retention job. Verification and reset tokens are removed after use and expiry.',
          'Game sessions: removed about one day after expiry. Optional analytics events: deleted after 180 days (or immediately when you withdraw consent on request). Read notifications: deleted after 365 days. Admin audit log: kept for 2 years for accountability, then deleted.',
          'Payment and tax records: kept for the period required by applicable tax and accounting law.',
          'Backups: rotated by the operator; deleted data leaves backups on the normal backup rotation cycle.',
        ],
      },
      {
        id: 'rights',
        heading: 'Your rights in your country',
        body: [
          'GDPR / UK GDPR (EEA, UK, Switzerland): you can ask for access, correction, deletion, restriction, portability, objection, and you can withdraw consent at any time. You can complain to your data protection authority (in the UK, the ICO; in Turkey, the KVKK). Swiss users can also ask for disclosure of data transfers to the FDPIC.',
          'US state privacy laws (California CCPA/CPRA, Colorado, Connecticut, Virginia, Utah, Texas, Oregon, Montana and similar laws): you have the right to know, access, delete, correct and receive a portable copy of personal information, and to opt out of sale or sharing for targeted advertising. We do not sell or share personal information, use no targeted advertising, collect no sensitive personal information for inference and do not discriminate against you for exercising your rights. We do not knowingly collect personal information from children under 13. You may use an authorised agent; we will verify your identity (for example by a signed request or confirmation from the account’s e-mail).',
          'Canada (PIPEDA, Quebec Law 25): access, correction, withdrawal of consent and complaint to the Privacy Commissioner; for Quebec, we provide information about automated decision-making — none is used for decisions with legal effects.',
          'Brazil (LGPD): access, correction, anonymisation, portability, deletion, information about sharing and the right to withdraw consent.',
          'Australia and New Zealand (Privacy Act 1988 / Privacy Act 2020): access, correction, complaint to the OAIC or OPC; we do not sell personal data.',
          'Japan (APPI), South Korea (PIPA), South Africa (POPIA), India (DPDP Act), China (PIPL), Singapore (PDPA) and other jurisdictions: you can request access, correction, deletion or a copy of your data, withdraw consent and contact the local authority. We do not sell personal data. Cross-border transfers are made only as described above and under the safeguards in those laws.',
          'Turkey (KVKK Art. 11): you can ask whether data is processed, for its scope and purpose to be explained, for correction or deletion, for transfers abroad to be listed, and you can object to results against your rights. Apply to the contact e-mail above first; you may then complain to the KVKK.',
          `How to exercise rights: e-mail ${MAIL} from your registered address or use Settings → Data to export or delete your account yourself. We answer within 30 days (GDPR) or 45 days (CCPA/CPRA), and may ask for reasonable identity verification. There is no fee for a first request.`,
        ],
      },
      {
        id: 'children',
        heading: 'Children’s privacy (COPPA, AADC, GDPR Art. 8)',
        body: [
          'PAWBIT accounts are for people aged 13 and older. We block sign-ups for users under 13 and delete accounts if we learn they belong to a child under 13.',
          'Users aged 13 to 15 need a parent or guardian to agree to these policies when they sign up. We meet the US FTC COPPA rules by not collecting data from under-13s; where US state child-safety laws require similar protections for older minors, those users receive the strongest privacy defaults: discoverability off, optional analytics off, product e-mails off and AI chat off until they choose to enable it.',
          'Parents and guardians can contact ' + MAIL + ' to review, correct or delete a child’s data and to withdraw consent. We do not use children’s data for advertising or sale, and we do not show behavioural ads to any user.',
        ],
      },
      {
        id: 'security',
        heading: 'Security and changes',
        body: [
          'Passwords are hashed with scrypt and never stored in plain text. Session tokens are stored hashed. Ownership is checked on the server for every request. Rate limits, CSRF protection, restrictive security headers and a Content-Security-Policy protect the service.',
          'We may update this policy. We publish the version date at the top and, for significant changes, notify you in the app or by e-mail before they take effect.',
          'Contact for privacy, data protection or accessibility questions: ' + MAIL + '.',
        ],
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    intro: `Rules for using PAWBIT. Operator: ${LEGAL.operatorName}. Contact: ${MAIL}. Last updated: ${LEGAL.updatedAt} (version ${LEGAL.termsVersion}). By creating an account you agree to these Terms and you confirm that you have read the Privacy Policy.`,
    sections: [
      {
        id: 'eligibility',
        heading: '1. Eligibility and your account',
        body: [
          'You must be at least 13 years old to create an account. If you are 13 to 15, a parent or legal guardian must agree to these Terms and the Privacy Policy for you. If you are 16 or 17, you confirm that you may use the service under the laws of your country; a guardian may manage the account.',
          'You are responsible for your account and password. Use a strong password and tell us at ' + MAIL + ' if you believe your account is compromised. Do not share an account in a way that misrepresents who is using it.',
          'You must provide a valid e-mail address for password recovery and account notices. You can delete your account at any time from Settings → Data & account.',
        ],
      },
      {
        heading: '2. Fair play and acceptable use',
        body: [
          'Do not cheat: do not automate gameplay to gain rewards, submit fake scores, modify API requests, overload the server or try to access other players’ data.',
          'Do not abuse other players through names, bios, messages, gift notes or postcards. Harassment, threats, hateful content, spam and sharing others’ private information are not allowed.',
          'You must not upload illegal content, malware, or content that infringes others’ rights. You must not use PAWBIT to break the law, including child-safety, privacy or consumer-protection laws.',
          'Virtual items, pets and characters have no cash value. Do not try to sell or trade accounts, coins, gems or items outside the game.',
        ],
      },
      {
        id: 'content',
        heading: '3. Your content and moderation (EU Digital Services Act)',
        body: [
          'Display names, bios, gift notes, postcards, reports and chat messages you submit stay yours. You grant PAWBIT a non-exclusive licence to host, display and process them only to run the service.',
          'PAWBIT is a small service. We do not use automated decision-making that has legal or similarly significant effects on you. Reports are reviewed by the operator.',
          'Notice and action: any player can report a postcard, profile, gift or message with the Report button. You can also notify us about illegal content at ' + MAIL + '. Reports are reviewed without undue delay. We explain the outcome and the reason to the reporter and the affected user unless the law or safety requires otherwise.',
          'Appeals: if we restrict your content or account, you can appeal by e-mail to ' + MAIL + '. You may also use the standards body or court remedies available in your country, and EU users may contact an out-of-court dispute settlement body or the EU platform complaint route. There is no public chat, no direct messages and no advertising on PAWBIT.',
          'We remove or restrict content that breaks these Terms or the law and may suspend accounts that repeatedly break them.',
        ],
      },
      {
        id: 'membership',
        heading: '4. Virtual items, Premium membership and payment',
        body: [
          'Coins, gems, items and outfits are virtual game content with no cash value. They cannot be exchanged, sold or transferred outside the game features. We may change game balance or features with a version update; paid features are described on the Membership page before purchase.',
          'Premium is an optional recurring monthly subscription shown at checkout (currently 4.99 USD per month unless your storefront shows a different local price). It renews automatically each month until you cancel. The price, currency and applicable taxes at checkout apply.',
          'You can cancel at any time in the billing portal (Membership → Manage billing). Cancellation stops future charges and Premium stays active until the end of the paid period already paid for. Purchases are handled by Stripe, and Stripe’s receipts are the proof of payment.',
          'EU / UK consumer rights: you have a 14-day right to withdraw from a distance contract. Because Premium unlocks digital content immediately, you agree that the service starts right away and you keep your withdrawal right for the unused period; if you cancel within 14 days we refund the unused part. Mandatory consumer rights in your country are not affected. Nothing in these Terms limits rights you have under mandatory consumer law.',
          'United States and other auto-renewal laws: the subscription terms, price and cancellation process are shown clearly before you pay. You can cancel online at any time. California, New York and similar laws give you the right to cancel without a fee.',
          'Core care, health, sleep, recovery and all ten mini-games are always free. We never lock essential pet care behind payment.',
        ],
      },
      {
        id: 'ai',
        heading: '5. AI companions and transparency',
        body: [
          'Companion conversations are generated by software, not by a human. The chat screen labels the source of each reply (external AI provider or local persona engine). You are interacting with an AI system (EU AI Act Art. 50).',
          'AI replies may be inaccurate or odd. They are not medical, legal, financial or safety advice. Use good judgement, and contact the emergency services or a professional if you need real help.',
          'The AI cannot change your game data, cannot make purchases and does not replace professional care. PAWBIT is entertainment.',
        ],
      },
      {
        id: 'accessibility',
        heading: '6. Accessibility',
        body: [
          'We aim to meet WCAG 2.1 level AA and the European Accessibility Act expectations for consumer digital services: keyboard access, visible focus, labels for controls, reduced-motion support, sufficient colour contrast and clear text.',
          'If you cannot use a feature, write to ' + MAIL + '. We welcome accessibility reports and will work to fix barriers. Our Accessibility Statement explains known limits and how to request help.',
        ],
      },
      {
        heading: '7. Availability, changes and termination',
        body: [
          'The service is provided as available, without a promise of uninterrupted access. Features may change or be withdrawn, especially features that depend on external providers.',
          'We may update these Terms and will change the version date above. For significant changes we notify you in the app or by e-mail at least 14 days before they take effect. Continued use after a change means you accept the updated terms; you can delete your account if you disagree.',
          'You may stop using PAWBIT and delete your account at any time. We may limit or close accounts that break these Terms, threaten the service or harm other players, and we will explain the reason on request.',
        ],
      },
      {
        heading: '8. Liability, law and disputes',
        body: [
          'PAWBIT is provided "as is" for entertainment. Nothing in these Terms excludes or limits liability that cannot be excluded under mandatory law (for example liability for death, personal injury, fraud or mandatory consumer rights in your country).',
          'These Terms are governed by the laws applicable at the operator’s place of residence, without depriving you of the protection of mandatory consumer law in your country of residence. You may bring a claim before the courts of your country of residence.',
          'EU consumers can contact us at ' + MAIL + ' before going to court, or use the European Consumer Centre network. We reply to complaints within 14 days.',
          'If any part of these Terms is found unenforceable, the rest stays in effect.',
        ],
      },
    ],
  },
  cookies: {
    title: 'Cookie Policy',
    intro: `Which cookies and browser storage PAWBIT uses and why. Contact: ${MAIL}. Last updated: ${LEGAL.updatedAt} (version ${LEGAL.cookiesVersion}).`,
    sections: [
      {
        heading: 'Strictly necessary (always on)',
        body: [
          'pawbit_session — first-party session cookie set by our server after you sign in. It is HttpOnly, SameSite=Lax, Secure on HTTPS and lasts up to 30 days. It keeps you signed in. This cookie is necessary to provide the service you requested, so it does not need consent.',
        ],
      },
      {
        heading: 'Functional browser storage (stays on your device)',
        body: [
          'localStorage keys pawbit-theme and pawbit-locale remember your theme and language. Game high-score values store your best local score. These values never leave your browser unless you send them in a request, and they are not used for tracking.',
          'The Chrome extension stores your session token, server address, cached pet data and preferences in chrome.storage.local on your device.',
        ],
      },
      {
        heading: 'Optional analytics (off by default, needs your consent)',
        body: [
          'If you switch on Settings → Privacy → Product analytics, the web app sends a small set of allow-listed event names (for example page view, game started, help opened) with short properties to our own server. No third-party analytics, advertising or social-media cookies are used anywhere.',
          'Opt-in events are stored for at most 180 days. You can switch analytics off at any time in Settings; we then stop collecting and stop sending events immediately.',
        ],
      },
      {
        heading: 'What we never use',
        body: [
          'No advertising or retargeting cookies, no cross-site tracking pixels, no social login widgets, no device fingerprinting and no data brokers. The site loads fonts and scripts only from its own origin.',
          'We honour Global Privacy Control and Do Not Track because we do not sell or share personal data.',
        ],
      },
    ],
  },
};

interface LegalMeta {
  privacy: { title: string; intro: string; notice: string; headings: string[] };
  terms: { title: string; intro: string; notice: string; headings: string[] };
  cookies: { title: string; intro: string; notice: string; headings: string[] };
}

const LEGAL_META: Record<Locale, LegalMeta> = {
  en: {
    privacy: { title: LEGAL_EN.privacy.title, intro: LEGAL_EN.privacy.intro, notice: '', headings: LEGAL_EN.privacy.sections.map((s) => s.heading) },
    terms: { title: LEGAL_EN.terms.title, intro: LEGAL_EN.terms.intro, notice: '', headings: LEGAL_EN.terms.sections.map((s) => s.heading) },
    cookies: { title: LEGAL_EN.cookies.title, intro: LEGAL_EN.cookies.intro, notice: '', headings: LEGAL_EN.cookies.sections.map((s) => s.heading) },
  },
  fi: {
    privacy: {
      title: 'Tietosuojaseloste',
      intro: `Miten PAWBIT käsittelee henkilötietoja. Rekisterinpitäjä: ${LEGAL.operatorName}, joka ylläpitää PAWBITia itsenäisenä kehittäjänä. Yhteystieto kaikkiin tietosuojapyyntöihin: ${MAIL}. Päivitetty viimeksi ${LEGAL.updatedAt} (versio ${LEGAL.privacyVersion}).`,
      notice: `Tämä oikeudellinen asiakirja julkaistaan englanniksi, jotta sen oikeudellinen merkitys säilyy tarkasti. Jos sinulla on kysyttävää omalla kielelläsi, ota yhteyttä osoitteeseen ${MAIL}.`,
      headings: [
        'Kuka vastaa tiedoistasi',
        'Mitä tietoja tallennamme ja miksi',
        'Oikeusperusteet (GDPR / UK GDPR)',
        'Evästeet, paikallinen tallennus ja suostumus',
        'Jakaminen, palveluntarjoajat ja kansainväliset siirrot',
        'Tekoälykäsittely ja läpinäkyvyys (EU:n tekoälyasetus 50 art.)',
        'Kuinka kauan säilytämme tietoja',
        'Oikeutesi maassasi',
        'Lasten yksityisyys (COPPA, AADC, GDPR 8 art.)',
        'Turvallisuus ja muutokset',
      ],
    },
    terms: {
      title: 'Käyttöehdot',
      intro: `Säännöt PAWBITin käyttöön. Ylläpitäjä: ${LEGAL.operatorName}. Yhteystiedot: ${MAIL}. Päivitetty viimeksi ${LEGAL.updatedAt} (versio ${LEGAL.termsVersion}). Luomalla tilin hyväksyt nämä ehdot ja vahvistat lukeneesi tietosuojaselosteen.`,
      notice: `Tämä oikeudellinen asiakirja julkaistaan englanniksi, jotta sen oikeudellinen merkitys säilyy tarkasti. Jos sinulla on kysyttävää omalla kielelläsi, ota yhteyttä osoitteeseen ${MAIL}.`,
      headings: [
        '1. Kelpoisuus ja tilisi',
        '2. Reilu peli ja hyväksyttävä käyttö',
        '3. Sisältösi ja moderointi (EU:n digipalvelusäädös)',
        '4. Virtuaalitavarat, Premium-jäsenyys ja maksu',
        '5. Tekoälykumppanit ja läpinäkyvyys',
        '6. Saavutettavuus',
        '7. Saatavuus, muutokset ja päättäminen',
        '8. Vastuu, laki ja riidat',
      ],
    },
    cookies: {
      title: 'Evästekäytäntö',
      intro: `Mitkä evästeet ja selaintallennuksen PAWBIT ottaa käyttöön ja miksi. Yhteystiedot: ${MAIL}. Päivitetty viimeksi ${LEGAL.updatedAt} (versio ${LEGAL.cookiesVersion}).`,
      notice: `Tämä oikeudellinen asiakirja julkaistaan englanniksi, jotta sen oikeudellinen merkitys säilyy tarkasti. Jos sinulla on kysyttävää omalla kielelläsi, ota yhteyttä osoitteeseen ${MAIL}.`,
      headings: [
        'Ehdottoman välttämättömät (aina päällä)',
        'Toiminnallinen selaintallennus (pysyy laitteellasi)',
        'Valinnainen analytiikka (oletuksena pois, vaatii suostumuksesi)',
        'Mitä emme koskaan käytä',
      ],
    },
  },
  tr: {
    privacy: {
      title: 'Gizlilik Politikası',
      intro: `PAWBIT’in kişisel verileri nasıl işlediği. Veri sorumlusu: PAWBIT’i bağımsız geliştirici olarak işleten ${LEGAL.operatorName}. Tüm gizlilik talepleri için iletişim: ${MAIL}. Son güncelleme: ${LEGAL.updatedAt} (sürüm ${LEGAL.privacyVersion}).`,
      notice: `Bu hukuki belge, hukuki anlamı tam olarak korunması için İngilizce yayımlanmaktadır. Kendi dilinizde sorularınız için ${MAIL} adresine yazabilirsiniz.`,
      headings: [
        'Verilerinden kim sorumlu',
        'Sakladığımız veriler ve nedenleri',
        'Hukuki dayanaklar (GDPR / UK GDPR)',
        'Çerezler, yerel depolama ve onay',
        'Paylaşım, sağlayıcılar ve uluslararası aktarımlar',
        'Yapay zekâ işleme ve şeffaflık (AB Yapay Zekâ Yasası md. 50)',
        'Verileri ne kadar süre saklıyoruz',
        'Ülkenizdeki haklarınız',
        'Çocukların gizliliği (COPPA, AADC, GDPR md. 8)',
        'Güvenlik ve değişiklikler',
      ],
    },
    terms: {
      title: 'Kullanım Şartları',
      intro: `PAWBIT’i kullanma kuralları. İşletmeci: ${LEGAL.operatorName}. İletişim: ${MAIL}. Son güncelleme: ${LEGAL.updatedAt} (sürüm ${LEGAL.termsVersion}). Hesap oluşturarak bu Şartları kabul eder ve Gizlilik Politikası’nı okuduğunuzu onaylarsınız.`,
      notice: `Bu hukuki belge, hukuki anlamı tam olarak korunması için İngilizce yayımlanmaktadır. Kendi dilinizde sorularınız için ${MAIL} adresine yazabilirsiniz.`,
      headings: [
        '1. Uygunluk ve hesabınız',
        '2. Adil oyun ve kabul edilebilir kullanım',
        '3. İçeriğiniz ve moderasyon (AB Dijital Hizmetler Yasası)',
        '4. Sanal eşyalar, Premium üyelik ve ödeme',
        '5. Yapay zekâ dostları ve şeffaflık',
        '6. Erişilebilirlik',
        '7. Kullanılabilirlik, değişiklikler ve sona erdirme',
        '8. Sorumluluk, hukuk ve uyuşmazlıklar',
      ],
    },
    cookies: {
      title: 'Çerez Politikası',
      intro: `PAWBIT’in hangi çerezleri ve tarayıcı depolamasını neden kullandığı. İletişim: ${MAIL}. Son güncelleme: ${LEGAL.updatedAt} (sürüm ${LEGAL.cookiesVersion}).`,
      notice: `Bu hukuki belge, hukuki anlamı tam olarak korunması için İngilizce yayımlanmaktadır. Kendi dilinizde sorularınız için ${MAIL} adresine yazabilirsiniz.`,
      headings: [
        'Kesinlikle gerekli (her zaman açık)',
        'İşlevsel tarayıcı depolaması (cihazında kalır)',
        'İsteğe bağlı analitik (varsayılan olarak kapalı, onayın gerekir)',
        'Asla kullanmadıklarımız',
      ],
    },
  },
  de: {
    privacy: {
      title: 'Datenschutzerklärung',
      intro: `Wie PAWBIT personenbezogene Daten verarbeitet. Verantwortlicher: ${LEGAL.operatorName}, der PAWBIT als unabhängiger Entwickler betreibt. Kontakt für alle Datenschutzanfragen: ${MAIL}. Zuletzt aktualisiert: ${LEGAL.updatedAt} (Version ${LEGAL.privacyVersion}).`,
      notice: `Dieses Rechtsdokument wird auf Englisch veröffentlicht, um seine genaue rechtliche Bedeutung zu wahren. Bei Fragen in deiner Sprache kontaktiere bitte ${MAIL}.`,
      headings: [
        'Wer für deine Daten verantwortlich ist',
        'Welche Daten wir speichern und warum',
        'Rechtsgrundlagen (GDPR / UK GDPR)',
        'Cookies, lokaler Speicher und Einwilligung',
        'Weitergabe, Anbieter und internationale Übermittlungen',
        'KI-Verarbeitung und Transparenz (EU-KI-Verordnung Art. 50)',
        'Wie lange wir Daten aufbewahren',
        'Deine Rechte in deinem Land',
        'Datenschutz für Kinder (COPPA, AADC, GDPR Art. 8)',
        'Sicherheit und Änderungen',
      ],
    },
    terms: {
      title: 'Nutzungsbedingungen',
      intro: `Regeln für die Nutzung von PAWBIT. Betreiber: ${LEGAL.operatorName}. Kontakt: ${MAIL}. Zuletzt aktualisiert: ${LEGAL.updatedAt} (Version ${LEGAL.termsVersion}). Mit der Kontoerstellung stimmst du diesen Bedingungen zu und bestätigst, die Datenschutzerklärung gelesen zu haben.`,
      notice: `Dieses Rechtsdokument wird auf Englisch veröffentlicht, um seine genaue rechtliche Bedeutung zu wahren. Bei Fragen in deiner Sprache kontaktiere bitte ${MAIL}.`,
      headings: [
        '1. Teilnahmeberechtigung und dein Konto',
        '2. Faires Spiel und zulässige Nutzung',
        '3. Deine Inhalte und Moderation (EU-Digital-Services-Gesetz)',
        '4. Virtuelle Gegenstände, Premium-Mitgliedschaft und Zahlung',
        '5. KI-Gefährten und Transparenz',
        '6. Barrierefreiheit',
        '7. Verfügbarkeit, Änderungen und Kündigung',
        '8. Haftung, Recht und Streitigkeiten',
      ],
    },
    cookies: {
      title: 'Cookie-Richtlinie',
      intro: `Welche Cookies und welchen Browser-Speicher PAWBIT warum nutzt. Kontakt: ${MAIL}. Zuletzt aktualisiert: ${LEGAL.updatedAt} (Version ${LEGAL.cookiesVersion}).`,
      notice: `Dieses Rechtsdokument wird auf Englisch veröffentlicht, um seine genaue rechtliche Bedeutung zu wahren. Bei Fragen in deiner Sprache kontaktiere bitte ${MAIL}.`,
      headings: [
        'Unbedingt erforderlich (immer aktiv)',
        'Funktioneller Browser-Speicher (bleibt auf deinem Gerät)',
        'Optionale Analyse (standardmäßig aus, braucht deine Einwilligung)',
        'Was wir nie verwenden',
      ],
    },
  },
  fr: {
    privacy: {
      title: 'Politique de confidentialité',
      intro: `Comment PAWBIT traite les données personnelles. Responsable : ${LEGAL.operatorName}, qui exploite PAWBIT en tant que développeur indépendant. Contact pour toute demande de confidentialité : ${MAIL}. Dernière mise à jour : ${LEGAL.updatedAt} (version ${LEGAL.privacyVersion}).`,
      notice: `Ce document juridique est publié en anglais afin de préserver sa portée juridique exacte. Pour toute question dans votre langue, écrivez à ${MAIL}.`,
      headings: [
        'Qui est responsable de vos données',
        'Données stockées et pourquoi',
        'Bases légales (RGPD / UK GDPR)',
        'Cookies, stockage local et consentement',
        'Partage, prestataires et transferts internationaux',
        'Traitement par IA et transparence (règlement IA de l’UE, art. 50)',
        'Durée de conservation des données',
        'Vos droits dans votre pays',
        'Confidentialité des enfants (COPPA, AADC, RGPD art. 8)',
        'Sécurité et modifications',
      ],
    },
    terms: {
      title: 'Conditions d’utilisation',
      intro: `Règles d’utilisation de PAWBIT. Exploitant : ${LEGAL.operatorName}. Contact : ${MAIL}. Dernière mise à jour : ${LEGAL.updatedAt} (version ${LEGAL.termsVersion}). En créant un compte, vous acceptez ces Conditions et confirmez avoir lu la Politique de confidentialité.`,
      notice: `Ce document juridique est publié en anglais afin de préserver sa portée juridique exacte. Pour toute question dans votre langue, écrivez à ${MAIL}.`,
      headings: [
        '1. Éligibilité et votre compte',
        '2. Jeu équitable et utilisation acceptable',
        '3. Votre contenu et la modération (règlement européen sur les services numériques)',
        '4. Objets virtuels, abonnement Premium et paiement',
        '5. Compagnons IA et transparence',
        '6. Accessibilité',
        '7. Disponibilité, modifications et résiliation',
        '8. Responsabilité, droit et litiges',
      ],
    },
    cookies: {
      title: 'Politique de cookies',
      intro: `Quels cookies et stockages du navigateur PAWBIT utilise et pourquoi. Contact : ${MAIL}. Dernière mise à jour : ${LEGAL.updatedAt} (version ${LEGAL.cookiesVersion}).`,
      notice: `Ce document juridique est publié en anglais afin de préserver sa portée juridique exacte. Pour toute question dans votre langue, écrivez à ${MAIL}.`,
      headings: [
        'Strictement nécessaires (toujours actifs)',
        'Stockage fonctionnel du navigateur (reste sur votre appareil)',
        'Analytique facultative (désactivée par défaut, nécessite votre consentement)',
        'Ce que nous n’utilisons jamais',
      ],
    },
  },
  es: {
    privacy: {
      title: 'Política de privacidad',
      intro: `Cómo trata PAWBIT los datos personales. Responsable: ${LEGAL.operatorName}, que opera PAWBIT como desarrollador independiente. Contacto para cualquier solicitud de privacidad: ${MAIL}. Última actualización: ${LEGAL.updatedAt} (versión ${LEGAL.privacyVersion}).`,
      notice: `Este documento legal se publica en inglés para preservar su significado jurídico exacto. Si tienes preguntas en tu idioma, escribe a ${MAIL}.`,
      headings: [
        'Quién es responsable de tus datos',
        'Datos que almacenamos y por qué',
        'Bases jurídicas (RGPD / UK GDPR)',
        'Cookies, almacenamiento local y consentimiento',
        'Cesión, proveedores y transferencias internacionales',
        'Tratamiento con IA y transparencia (Reglamento de IA de la UE, art. 50)',
        'Cuánto tiempo conservamos los datos',
        'Tus derechos en tu país',
        'Privacidad infantil (COPPA, AADC, RGPD art. 8)',
        'Seguridad y cambios',
      ],
    },
    terms: {
      title: 'Términos del servicio',
      intro: `Normas para usar PAWBIT. Operador: ${LEGAL.operatorName}. Contacto: ${MAIL}. Última actualización: ${LEGAL.updatedAt} (versión ${LEGAL.termsVersion}). Al crear una cuenta aceptas estos Términos y confirmas que has leído la Política de privacidad.`,
      notice: `Este documento legal se publica en inglés para preservar su significado jurídico exacto. Si tienes preguntas en tu idioma, escribe a ${MAIL}.`,
      headings: [
        '1. Elegibilidad y tu cuenta',
        '2. Juego limpio y uso aceptable',
        '3. Tu contenido y la moderación (Reglamento de Servicios Digitales de la UE)',
        '4. Objetos virtuales, membresía Premium y pago',
        '5. Compañeros de IA y transparencia',
        '6. Accesibilidad',
        '7. Disponibilidad, cambios y terminación',
        '8. Responsabilidad, ley y disputas',
      ],
    },
    cookies: {
      title: 'Política de cookies',
      intro: `Qué cookies y almacenamiento del navegador usa PAWBIT y por qué. Contacto: ${MAIL}. Última actualización: ${LEGAL.updatedAt} (versión ${LEGAL.cookiesVersion}).`,
      notice: `Este documento legal se publica en inglés para preservar su significado jurídico exacto. Si tienes preguntas en tu idioma, escribe a ${MAIL}.`,
      headings: [
        'Estrictamente necesarias (siempre activas)',
        'Almacenamiento funcional del navegador (permanece en tu dispositivo)',
        'Analítica opcional (desactivada por defecto, requiere tu consentimiento)',
        'Lo que nunca usamos',
      ],
    },
  },
};

function localizePage(base: InfoPage, meta: { title: string; intro: string; notice: string; headings: string[] }): InfoPage {
  return {
    title: meta.title,
    intro: meta.intro,
    notice: meta.notice || undefined,
    sections: base.sections.map((s, i) => ({ ...s, heading: meta.headings[i] || s.heading })),
  };
}

export const LEGAL_PAGES: Record<Locale, Pick<InfoContent, 'privacy' | 'terms' | 'cookies'>> = Object.fromEntries(
  (Object.keys(LEGAL_META) as Locale[]).map((loc) => {
    const meta = LEGAL_META[loc];
    return [
      loc,
      {
        privacy: localizePage(LEGAL_EN.privacy, meta.privacy),
        terms: localizePage(LEGAL_EN.terms, meta.terms),
        cookies: localizePage(LEGAL_EN.cookies, meta.cookies),
      },
    ];
  }),
) as Record<Locale, Pick<InfoContent, 'privacy' | 'terms' | 'cookies'>>;

export default {} as LocaleBundle;
