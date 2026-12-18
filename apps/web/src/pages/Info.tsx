import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Heart, Mail, PawPrint } from 'lucide-react';
import { LEGAL } from '@pawbit/engine';
import { PublicFooter, PublicHeader } from '../components/PublicChrome';
import { useApp } from '../lib/store';

type Kind = 'about' | 'help' | 'privacy' | 'terms' | 'cookies' | 'accessibility' | 'contact';

const MAIL = LEGAL.contactEmail;

const CONTENT: Record<Kind, { title: string; intro: string; sections: { id?: string; heading: string; body: string[] }[] }> = {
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
          'Do not use display names, bios, gift notes or postcard captions to harass, threaten, advertise or share personal data. Reports go to moderators through the admin panel; you can also write to ' + MAIL + '.',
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
          'The mini-games rely on rapid keyboard or pointer timing, which can be difficult for some users with motor impairments. Some long-form pages are only in English. An independent screen-reader and contrast audit has not yet been carried out.',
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
};

export default function Info({ kind }: { kind: Kind }) {
  const { hash } = useLocation();
  const { me } = useApp();
  const page = CONTENT[kind];
  const adoptHref = me ? '/adopt' : '/register';

  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.replace('#', ''));
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      else window.scrollTo(0, 0);
    } else {
      window.scrollTo(0, 0);
    }
  }, [hash, kind]);

  return (
    <div style={{ background: 'var(--bg)' }} className="min-h-screen flex flex-col">
      <PublicHeader />
      <main className="flex-1 pt-[112px] pb-20">
        <div className="pw-container max-w-3xl">
          <p className="pw-eyebrow mb-3 flex items-center gap-1.5">
            <PawPrint size={14} /> PAWBIT
          </p>
          <h1 className="font-display font-semibold text-4xl md:text-5xl">{page.title}</h1>
          <p className="pw-muted text-lg mt-4 leading-relaxed">{page.intro}</p>
          <p className="text-xs pw-faint mt-3">
            Operator: {LEGAL.operatorName} · Contact: <a href={`mailto:${MAIL}`} className="underline text-[var(--lav)]">{MAIL}</a> · Last updated {LEGAL.updatedAt}
          </p>

          <div className="mt-10 space-y-5">
            {page.sections.map((s) => (
              <section key={s.heading} id={s.id} className="pw-card p-5 sm:p-7 scroll-mt-24">
                <h2 className="font-display font-semibold text-2xl mb-3">{s.heading}</h2>
                <div className="space-y-3">
                  {s.body.map((p, i) => (
                    <p key={i} className="pw-muted leading-relaxed text-[15px]">
                      {p}
                    </p>
                  ))}
                </div>
              </section>
            ))}
          </div>

          {kind === 'contact' && (
            <div className="pw-card p-5 mt-5 text-sm pw-muted flex flex-wrap items-center gap-3">
              <a href={`mailto:${MAIL}`} className="pw-btn pw-btn-sm">
                <Mail size={14} /> {MAIL}
              </a>
              <Link to="/privacy" className="underline text-[var(--lav)]">Privacy Policy</Link>
              <Link to="/terms" className="underline text-[var(--lav)]">Terms of Service</Link>
              <Link to="/cookies" className="underline text-[var(--lav)]">Cookie Policy</Link>
              <Link to="/accessibility" className="underline text-[var(--lav)]">Accessibility</Link>
              <Link to="/help" className="underline text-[var(--lav)]">Help center</Link>
            </div>
          )}

          <div className="pw-card mt-10 p-6 flex flex-col sm:flex-row items-center justify-between gap-4" style={{ background: 'linear-gradient(120deg, rgba(139,108,255,.22), rgba(255,143,184,.14))' }}>
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-2xl grid place-items-center" style={{ background: 'var(--surface-3)' }}>
                <Heart size={20} className="text-[var(--pink)]" />
              </span>
              <div>
                <p className="font-display font-semibold text-lg leading-tight">Ready to adopt a companion?</p>
                <p className="pw-muted text-sm">Your first one is free.</p>
              </div>
            </div>
            <Link to={adoptHref} className="pw-btn shrink-0">
              {me ? 'Adopt a companion' : 'Adopt Your First Pet'} <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
