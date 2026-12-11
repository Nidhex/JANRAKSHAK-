import {
  AwarenessArticle,
  GuidedFaqItem,
  HelplineItem,
  ReportingChannel,
} from '../types';

/**
 * Centralized Victim Support, Official Reporting, Cyber Awareness & Guided FAQ Directory.
 * Initial target region: India (structured to allow future multi-region configuration).
 * Single source of truth so helplines, URLs, and review dates are easy to verify and update.
 */
export const SUPPORT_REGION = 'India';
export const SUPPORT_LAST_REVIEWED = '2026-12-11';

export const QUICK_EXIT_URL = 'https://www.google.com/';

const ALLOWED_QUICK_EXIT_DESTINATIONS = new Set<string>([
  'https://www.google.com/',
  'https://www.wikipedia.org/',
  'https://www.weather.gov/',
]);

/**
 * Resolve Quick Exit destination safely against a fixed allowlist.
 * Rejects arbitrary URLs or parameters to prevent open-redirect vulnerabilities.
 */
export function resolveQuickExitDestination(candidate?: string | null): string {
  if (candidate && ALLOWED_QUICK_EXIT_DESTINATIONS.has(candidate)) {
    return candidate;
  }
  return QUICK_EXIT_URL;
}

export const HELPLINES: HelplineItem[] = [
  {
    id: 'emergency-112',
    name: 'National Emergency Response Support System (ERSS)',
    nameHi: 'राष्ट्रीय आपातकालीन सहायता प्रणाली (ERSS)',
    number: '112',
    availability: '24/7',
    description:
      'National emergency/police helpline for immediate police, fire, or medical assistance if you face an urgent physical threat or immediate danger.',
    descriptionHi:
      'तत्काल पुलिस, आग या चिकित्सा सहायता के लिए राष्ट्रीय आपातकालीन नंबर, यदि आपको तुरंत शारीरिक खतरा या तात्कालिक संकट है।',
    intendedAudience: 'Anyone in India facing immediate danger or physical threat.',
    intendedAudienceHi: 'भारत में तत्काल खतरे या शारीरिक संकट का सामना कर रहा कोई भी व्यक्ति।',
    officialSourceUrl: 'https://cybercrime.gov.in/Webform/crmcondi.aspx',
    lastReviewed: SUPPORT_LAST_REVIEWED,
    category: 'emergency',
  },
  {
    id: 'cyber-1930',
    name: 'National Cyber Crime Helpline',
    nameHi: 'राष्ट्रीय साइबर अपराध हेल्पलाइन',
    number: '1930',
    availability: '24/7',
    description:
      'Official national helpline for reporting cybercrime, online harassment, financial fraud, and impersonation in India.',
    descriptionHi:
      'भारत में साइबर अपराध, ऑनलाइन उत्पीड़न, वित्तीय धोखाधड़ी और नकली खाते की रिपोर्ट के लिए आधिकारिक राष्ट्रीय हेल्पलाइन।',
    intendedAudience: 'Anyone in India reporting cybercrime or online financial fraud.',
    intendedAudienceHi: 'भारत में साइबर अपराध या ऑनलाइन धोखाधड़ी की रिपोर्ट करने वाले नागरिक।',
    officialSourceUrl: 'https://cybercrime.gov.in/Webform/crmcondi.aspx',
    lastReviewed: SUPPORT_LAST_REVIEWED,
    category: 'cybercrime',
  },
  {
    id: 'childline-1098',
    name: 'Child Helpline (1098)',
    nameHi: 'चाइल्ड हेल्पलाइन (1098)',
    number: '1098',
    availability: '24/7',
    description:
      'Dedicated crisis support for children in crisis, integrated with the national Emergency Response Support System (ERSS-112) under the Ministry of Women and Child Development.',
    descriptionHi:
      'संकट में बच्चों के लिए समर्पित सहायता सेवा, जो महिला एवं बाल विकास मंत्रालय के तहत राष्ट्रीय आपातकालीन प्रणाली (ERSS-112) के साथ एकीकृत है।',
    intendedAudience: 'Children and teenagers in crisis or experiencing online abuse or bullying.',
    intendedAudienceHi: 'संकट में या ऑनलाइन दुर्व्यवहार का सामना कर रहे बच्चे और किशोर।',
    officialSourceUrl: 'https://www.wcd.gov.in/child/child-helpline',
    lastReviewed: SUPPORT_LAST_REVIEWED,
    category: 'women_child',
  },
  {
    id: 'women-181',
    name: 'Women Helpline',
    nameHi: 'महिला हेल्पलाइन',
    number: '181',
    availability: '24/7',
    description:
      'Support, counseling, and referral to police or legal aid for women facing online or offline harassment.',
    descriptionHi:
      'ऑनलाइन या ऑफलाइन उत्पीड़न का सामना कर रही महिलाओं के लिए सहायता, परामर्श और पुलिस/कानूनी सहायता संदर्भ।',
    intendedAudience: 'Women in India seeking support or referral for harassment.',
    intendedAudienceHi: 'उत्पीड़न के लिए सहायता या परामर्श चाहने वाली महिलाएँ।',
    officialSourceUrl: 'https://www.wcd.gov.in/',
    lastReviewed: SUPPORT_LAST_REVIEWED,
    category: 'women_child',
  },
  {
    id: 'telemanas-14416',
    name: 'Tele-MANAS Mental Health Support',
    nameHi: 'टेली-मानस मानसिक स्वास्थ्य सहायता',
    number: '14416',
    availability: '24/7',
    description:
      'Free, confidential mental health counseling by trained professionals across India.',
    descriptionHi:
      'पूरे भारत में प्रशिक्षित विशेषज्ञों द्वारा निःशुल्क और गोपनीय मानसिक स्वास्थ्य परामर्श।',
    intendedAudience: 'Anyone experiencing distress or anxiety from online harassment.',
    intendedAudienceHi: 'ऑनलाइन उत्पीड़न से मानसिक तनाव या चिंता महसूस करने वाला कोई भी व्यक्ति।',
    officialSourceUrl: 'https://telemanas.mohfw.gov.in/',
    lastReviewed: SUPPORT_LAST_REVIEWED,
    category: 'mental_health',
  },
];

export const REPORTING_CHANNELS: ReportingChannel[] = [
  {
    id: 'ncrp-portal',
    name: 'National Cyber Crime Reporting Portal',
    nameHi: 'राष्ट्रीय साइबर अपराध रिपोर्टिंग पोर्टल',
    url: 'https://cybercrime.gov.in/',
    description:
      'Official Government of India portal to file online cyberbullying, stalking, non-consensual image sharing, and cybercrime complaints.',
    descriptionHi:
      'ऑनलाइन साइबरबुलिंग, पीछा करने, बिना सहमति तस्वीर साझा करने और साइबर अपराध की शिकायत दर्ज करने का आधिकारिक भारत सरकार पोर्टल।',
    intendedAudience: 'Victims or complainants reporting cybercrime in India.',
    officialSourceUrl: 'https://cybercrime.gov.in/Webform/crmcondi.aspx',
    lastReviewed: SUPPORT_LAST_REVIEWED,
    type: 'official_portal',
  },
  {
    id: 'ncw-portal',
    name: 'National Commission for Women (NCW) Online Complaint',
    nameHi: 'राष्ट्रीय महिला आयोग (NCW) ऑनलाइन शिकायत',
    url: 'https://ncwapps.nic.in/',
    description:
      'File complaints related to online harassment, non-consensual sharing of images, or abuse against women.',
    descriptionHi:
      'महिलाओं के विरुद्ध ऑनलाइन उत्पीड़न, बिना सहमति तस्वीर साझा करने या दुर्व्यवहार की शिकायत दर्ज करें।',
    intendedAudience: 'Women reporting online or offline harassment in India.',
    officialSourceUrl: 'https://ncwapps.nic.in/',
    lastReviewed: SUPPORT_LAST_REVIEWED,
    type: 'official_portal',
  },
  {
    id: 'cert-in',
    name: 'CERT-In Incident Reporting',
    nameHi: 'CERT-In घटना रिपोर्टिंग',
    url: 'https://www.cert-in.org.in/',
    description:
      'Report severe account compromise, phishing campaigns, or technical cybersecurity incidents.',
    descriptionHi:
      'गंभीर खाता हैकिंग, फ़िशिंग या तकनीकी साइबर सुरक्षा घटनाओं की रिपोर्ट करें।',
    intendedAudience: 'Individuals and organizations reporting technical cyber incidents.',
    officialSourceUrl: 'https://www.cert-in.org.in/',
    lastReviewed: SUPPORT_LAST_REVIEWED,
    type: 'official_portal',
  },
];

export const OFFICIAL_REPORTING_CHECKLIST: { en: string; hi: string }[] = [
  {
    en: 'Full screenshots showing messages, usernames/handles, and visible dates/times.',
    hi: 'संदेश, यूज़रनेम/हैंडल और तारीख/समय दिखाने वाले पूरे स्क्रीनशॉट।',
  },
  {
    en: 'Relevant usernames, phone numbers, and exact profile URLs.',
    hi: 'संबंधित यूज़रनेम, फ़ोन नंबर और सटीक प्रोफ़ाइल लिंक (URL)।',
  },
  {
    en: 'Incident dates, approximate times, and platform names.',
    hi: 'घटना की तारीखें, अनुमानित समय और प्लेटफ़ॉर्म के नाम।',
  },
  {
    en: 'Your downloaded JANRAKSHAK PDF evidence report and complaint reference (if created).',
    hi: 'आपकी डाउनलोड की गई JANRAKSHAK PDF साक्ष्य रिपोर्ट और शिकायत संदर्भ संख्या (यदि बनी हो)।',
  },
  {
    en: 'Original unedited files kept separately from cropped or annotated copies.',
    hi: 'क्रॉप या संपादित प्रतियों से अलग रखे गए मूल बिना बदले हुए फ़ाइलें।',
  },
];

export const PRESERVATION_STEPS: string[] = [
  'Take clear, full-screen screenshots showing the message, username/handle, and date/time whenever possible.',
  'Save profile URLs or account IDs before blocking the person, as blocked or deleted accounts can be harder to trace later.',
  'Avoid cropping out context or editing original screenshots. Keep the original file intact alongside any notes.',
  'Write down what happened in your own words while details are fresh, including approximate dates and platforms.',
  'Do not engage or retaliate with the harasser; use platform mute, restrict, or block controls after saving evidence.',
];

export const PRESERVATION_STEPS_HI: string[] = [
  'जहाँ संभव हो, संदेश, यूज़रनेम और तारीख/समय दिखाते हुए पूरा स्क्रीनशॉट लें।',
  'किसी को ब्लॉक करने से पहले प्रोफ़ाइल लिंक या खाता आईडी सहेज लें, क्योंकि ब्लॉक करने के बाद उन्हें ढूँढना कठिन हो सकता है।',
  'मूल स्क्रीनशॉट को क्रॉप या संपादित न करें; मूल फ़ाइल को सुरक्षित रखें।',
  'जब विवरण ताज़ा हों, तब अपने शब्दों में लिख लें कि क्या हुआ, कब हुआ और किस प्लेटफ़ॉर्म पर हुआ।',
  'परेशान करने वाले से बहस या जवाब न दें; साक्ष्य सहेजने के बाद ब्लॉक या म्यूट विकल्प का उपयोग करें।',
];

export const CYBER_SAFETY_CHECKLIST: string[] = [
  'Turn on two-factor authentication (2FA) on your email, phone, and social media accounts.',
  'Review privacy settings so only trusted people can message you, tag you, or view your contact details.',
  'Check connected apps and active login sessions, and sign out of unrecognized devices.',
  'Share what is happening with a trusted family member, friend, counselor, or legal advisor.',
];

export const CYBER_SAFETY_CHECKLIST_HI: string[] = [
  'अपने ईमेल, फ़ोन और सोशल मीडिया खातों पर टू-फैक्टर ऑथेंटिकेशन (2FA) चालू करें।',
  'गोपनीयता सेटिंग्स की समीक्षा करें ताकि केवल भरोसेमंद लोग ही आपको संदेश भेज सकें या टैग कर सकें।',
  'जुड़े हुए ऐप्स और सक्रिय लॉगिन सत्र जांचें, और अनजान डिवाइस से लॉग आउट करें।',
  'जो हो रहा है उसे किसी भरोसेमंद परिवारजन, मित्र, काउंसलर या सलाहकार के साथ साझा करें।',
];

export const AWARENESS_ARTICLES: AwarenessArticle[] = [
  {
    id: 'preserve-online-evidence',
    title: 'How to preserve online evidence',
    titleHi: 'ऑनलाइन साक्ष्य कैसे सुरक्षित रखें',
    summary:
      'Learn how to keep original digital records intact before messages are deleted or accounts disappear.',
    summaryHi:
      'संदेश हटने या खाता बंद होने से पहले मूल डिजिटल रिकॉर्ड को सुरक्षित रखने का तरीका जानें।',
    steps: [
      'Save full screenshots, chat exports, or downloaded pages as soon as it is safe to do so.',
      'Record the account username, display name, and full profile link before blocking.',
      'Upload original, unedited files into JANRAKSHAK so a SHA-256 fingerprint is recorded.',
      'Note the date, time, and platform where each item appeared.',
    ],
    stepsHi: [
      'जब सुरक्षित हो, तुरंत पूरे स्क्रीनशॉट, चैट एक्सपोर्ट या संबंधित विवरण सहेज लें।',
      'ब्लॉक करने से पहले खाते का यूज़रनेम और पूरा प्रोफ़ाइल लिंक लिख लें।',
      'मूल, बिना बदलाव की फ़ाइल को JANRAKSHAK में अपलोड करें ताकि SHA-256 फ़िंगरप्रिंट दर्ज हो जाए।',
      'प्रत्येक साक्ष्य की तारीख, समय और प्लेटफ़ॉर्म का नाम नोट करें।',
    ],
    precautions: [
      'Do not edit, filter, or crop original evidence files.',
      'Keep backups in a private location only you control.',
    ],
    precautionsHi: [
      'मूल साक्ष्य फ़ाइलों में कोई बदलाव या क्रॉप न करें।',
      'केवल अपने नियंत्रण वाले निजी स्थान पर ही बैकअप रखें।',
    ],
    officialLinks: [
      {
        label: 'National Cyber Crime Reporting Portal',
        labelHi: 'राष्ट्रीय साइबर अपराध रिपोर्टिंग पोर्टल',
        url: 'https://cybercrime.gov.in/',
      },
    ],
    lastReviewed: SUPPORT_LAST_REVIEWED,
  },
  {
    id: 'take-useful-screenshots',
    title: 'How to take and save useful screenshots',
    titleHi: 'उपयोगी स्क्रीनशॉट कैसे लें और सहेजें',
    summary:
      'Clear screenshots include context such as sender details, timestamps, and surrounding messages.',
    summaryHi:
      'अच्छे स्क्रीनशॉट में भेजने वाले की जानकारी, समय और आसपास के संदेश भी दिखाई देते हैं।',
    steps: [
      'Capture the full screen rather than zooming in on only one sentence.',
      'Make sure the sender username, phone number, or group name is visible.',
      'If a conversation is long, take overlapping screenshots in order.',
      'Also capture the abuser profile page showing their URL or handle.',
    ],
    stepsHi: [
      'केवल एक वाक्य ज़ूम करने के बजाय पूरी स्क्रीन का स्क्रीनशॉट लें।',
      'सुनिश्चित करें कि भेजने वाले का यूज़रनेम, फ़ोन नंबर या समूह का नाम दिखे।',
      'यदि बातचीत लंबी है, तो क्रम से जुड़े हुए स्क्रीनशॉट लें।',
      'प्रोफ़ाइल पेज का भी स्क्रीनशॉट लें जिसमें लिंक या हैंडल दिखे।',
    ],
    precautions: [
      'Avoid drawing arrows or hiding parts on the original screenshot; keep an untouched copy.',
    ],
    precautionsHi: [
      'मूल स्क्रीनशॉट पर निशान न बनाएँ या कुछ न छिपाएँ; एक अनछुई प्रति अलग रखें।',
    ],
    officialLinks: [],
    lastReviewed: SUPPORT_LAST_REVIEWED,
  },
  {
    id: 'protect-social-privacy',
    title: 'How to protect social media privacy',
    titleHi: 'सोशल मीडिया गोपनीयता कैसे सुरक्षित करें',
    summary:
      'Simple privacy adjustments can reduce unwanted contact and limit what strangers can view.',
    summaryHi:
      'सरल गोपनीयता सेटिंग्स से अनचाहे संपर्क और अजनबियों द्वारा देखी जाने वाली जानकारी को कम किया जा सकता है।',
    steps: [
      'Switch personal accounts to private where supported.',
      'Limit who can send direct messages, comment on posts, or add you to groups.',
      'Turn on two-factor authentication (2FA) using an authenticator app or secure method.',
      'Hide your phone number and email address from public profile views.',
    ],
    stepsHi: [
      'जहाँ उपलब्ध हो, अपने व्यक्तिगत खातों को प्राइवेट करें।',
      'सीमित करें कि कौन आपको सीधे संदेश भेज सकता है, टिप्पणी कर सकता है या समूहों में जोड़ सकता है।',
      'टू-फैक्टर ऑथेंटिकेशन (2FA) चालू करें।',
      'प्रोफ़ाइल से अपना फ़ोन नंबर और ईमेल पता छिपाएँ।',
    ],
    precautions: [
      'Review active login sessions regularly and remove unknown devices.',
    ],
    precautionsHi: [
      'समय-समय पर सक्रिय लॉगिन सत्र जांचें और अनजान डिवाइस हटाएँ।',
    ],
    officialLinks: [
      {
        label: 'Instagram Help Center',
        labelHi: 'Instagram सहायता केंद्र',
        url: 'https://help.instagram.com/',
      },
      {
        label: 'WhatsApp Help Center',
        labelHi: 'WhatsApp सहायता केंद्र',
        url: 'https://faq.whatsapp.com/',
      },
    ],
    lastReviewed: SUPPORT_LAST_REVIEWED,
  },
  {
    id: 'block-unwanted-accounts',
    title: 'How to block unwanted accounts',
    titleHi: 'अनचाहे खातों को ब्लॉक कैसे करें',
    summary:
      'Blocking stops further contact on a platform, but save your evidence first.',
    summaryHi:
      'ब्लॉक करने से उस प्लेटफ़ॉर्म पर आगे का संपर्क रुकता है, लेकिन पहले अपने साक्ष्य सहेज लें।',
    steps: [
      'Save screenshots and copy the account username or profile URL first.',
      'Open the account profile or chat options and select Block or Restrict.',
      'If they create new accounts, continue saving evidence without replying.',
    ],
    stepsHi: [
      'पहले स्क्रीनशॉट सहेजें और खाते का यूज़रनेम या प्रोफ़ाइल लिंक कॉपी कर लें।',
      'प्रोफ़ाइल या चैट विकल्प खोलकर Block या Restrict चुनें।',
      'यदि वे नए खाते बनाएँ, तो जवाब दिए बिना साक्ष्य सहेजना जारी रखें।',
    ],
    precautions: [
      'Blocking may hide past chat threads on some apps, so preserve screenshots before blocking.',
    ],
    precautionsHi: [
      'कुछ ऐप्स में ब्लॉक करने के बाद पुरानी चैट छिप सकती है, इसलिए पहले स्क्रीनशॉट सहेज लें।',
    ],
    officialLinks: [
      {
        label: 'Facebook Help Center',
        labelHi: 'Facebook सहायता केंद्र',
        url: 'https://www.facebook.com/help/',
      },
      {
        label: 'Telegram FAQ',
        labelHi: 'Telegram सहायता (FAQ)',
        url: 'https://telegram.org/faq',
      },
    ],
    lastReviewed: SUPPORT_LAST_REVIEWED,
  },
  {
    id: 'report-abusive-accounts',
    title: 'How to report abusive accounts',
    titleHi: 'दुर्व्यवहार करने वाले खातों की रिपोर्ट कैसे करें',
    summary:
      'Use official in-app reporting tools and, for serious abuse or threats, official national reporting channels.',
    summaryHi:
      'ऐप के अंदर आधिकारिक रिपोर्ट विकल्प और गंभीर मामलों में राष्ट्रीय रिपोर्टिंग पोर्टल का उपयोग करें।',
    steps: [
      'Save evidence in JANRAKSHAK before reporting in case the content is removed.',
      'Use the official Report option inside Instagram, WhatsApp, Facebook, or Telegram.',
      'For threats, impersonation, non-consensual images, or severe harassment, report at cybercrime.gov.in or call 1930.',
    ],
    stepsHi: [
      'यदि सामग्री हटाई जाती है, तो उससे पहले JANRAKSHAK में साक्ष्य सहेज लें।',
      'Instagram, WhatsApp, Facebook या Telegram के अंदर आधिकारिक Report विकल्प का उपयोग करें।',
      'धमकी, नकली पहचान, या गंभीर उत्पीड़न के लिए cybercrime.gov.in पर रिपोर्ट करें या 1930 पर कॉल करें।',
    ],
    precautions: [
      'Only use official platform help pages and government .gov.in/.nic.in portals.',
    ],
    precautionsHi: [
      'केवल आधिकारिक प्लेटफ़ॉर्म सहायता पृष्ठों और सरकारी पोर्टलों का ही उपयोग करें।',
    ],
    officialLinks: [
      {
        label: 'National Cyber Crime Reporting Portal',
        labelHi: 'राष्ट्रीय साइबर अपराध रिपोर्टिंग पोर्टल',
        url: 'https://cybercrime.gov.in/',
      },
      {
        label: 'Instagram Help Center',
        labelHi: 'Instagram सहायता केंद्र',
        url: 'https://help.instagram.com/',
      },
      {
        label: 'WhatsApp Help Center',
        labelHi: 'WhatsApp सहायता केंद्र',
        url: 'https://faq.whatsapp.com/',
      },
    ],
    lastReviewed: SUPPORT_LAST_REVIEWED,
  },
  {
    id: 'recognize-scams-links',
    title: 'How to recognize suspicious links and scams',
    titleHi: 'संदिग्ध लिंक और धोखाधड़ी को कैसे पहचानें',
    summary:
      'Harassers and scammers often use fake login pages, urgent threats, or unknown links to steal accounts.',
    summaryHi:
      'धोखेबाज़ अक्सर खाते चुराने के लिए नकली लॉगिन पेज, डराने वाले संदेश या अनजान लिंक भेजते हैं।',
    steps: [
      'Check the exact website domain carefully before clicking or entering any password.',
      'Be cautious of messages claiming your account will be deleted unless you click a link immediately.',
      'Never share one-time passwords (OTP), verification codes, or recovery links with anyone.',
    ],
    stepsHi: [
      'किसी भी लिंक पर क्लिक करने या पासवर्ड डालने से पहले वेबसाइट का सही पता (डोमेन) ध्यान से देखें।',
      'ऐसे संदेशों से सावधान रहें जो तुरंत लिंक पर क्लिक न करने पर खाता बंद होने की धमकी देते हैं।',
      'किसी के साथ भी OTP, सत्यापन कोड या रिकवरी लिंक साझा न करें।',
    ],
    precautions: [
      'If you accidentally clicked a suspicious link, change your password immediately and enable 2FA.',
    ],
    precautionsHi: [
      'यदि आपने गलती से किसी संदिग्ध लिंक पर क्लिक कर दिया है, तो तुरंत पासवर्ड बदलें और 2FA चालू करें।',
    ],
    officialLinks: [
      {
        label: 'CERT-In Official Website',
        labelHi: 'CERT-In आधिकारिक वेबसाइट',
        url: 'https://www.cert-in.org.in/',
      },
    ],
    lastReviewed: SUPPORT_LAST_REVIEWED,
  },
  {
    id: 'protect-personal-info',
    title: 'How to protect personal information',
    titleHi: 'व्यक्तिगत जानकारी को कैसे सुरक्षित रखें',
    summary:
      'Reduce the risk of doxxing by limiting where your address, phone number, school, or workplace appear.',
    summaryHi:
      'अपना पता, फ़ोन नंबर, स्कूल या कार्यस्थल की जानकारी सीमित रखकर डॉक्सिंग के जोखिम को कम करें।',
    steps: [
      'Search your name or handle occasionally to see what public information appears.',
      'Remove home address, phone number, or daily location tags from public posts.',
      'Use separate, strong passwords for email, banking, and social accounts.',
    ],
    stepsHi: [
      'यह देखने के लिए कभी-कभी अपना नाम खोजें कि कौन सी जानकारी सार्वजनिक दिख रही है।',
      'सार्वजनिक पोस्ट से घर का पता, फ़ोन नंबर या रोज़ाना की लोकेशन टैग हटाएँ।',
      'ईमेल, बैंकिंग और सोशल मीडिया के लिए अलग-अलग मजबूत पासवर्ड उपयोग करें।',
    ],
    precautions: [
      'If private photos or personal details are shared without consent, preserve evidence immediately and seek help.',
    ],
    precautionsHi: [
      'यदि आपकी निजी तस्वीरें या जानकारी बिना सहमति साझा की जाती है, तो तुरंत साक्ष्य सहेजें और सहायता लें।',
    ],
    officialLinks: [],
    lastReviewed: SUPPORT_LAST_REVIEWED,
  },
  {
    id: 'prepare-before-complaint',
    title: 'What to prepare before making a complaint',
    titleHi: 'शिकायत दर्ज करने से पहले क्या तैयार रखें',
    summary:
      'Having organized dates, screenshots, account links, and a clear summary makes filing a complaint much easier.',
    summaryHi:
      'व्यवस्थित तारीखें, स्क्रीनशॉट, खाते के लिंक और स्पष्ट सारांश होने से शिकायत दर्ज करना आसान होता है।',
    steps: [
      'Create an incident in JANRAKSHAK and upload your preserved screenshots or chat exports.',
      'Build the incident timeline and record suspicious usernames or profile URLs.',
      'Generate a PDF evidence report and prepare a complaint draft in Incident Details.',
      'Keep your PDF report and original files ready when visiting cybercrime.gov.in or contacting 1930.',
    ],
    stepsHi: [
      'JANRAKSHAK में एक घटना बनाएँ और अपने स्क्रीनशॉट या चैट एक्सपोर्ट अपलोड करें।',
      'घटनाक्रम (Timeline) बनाएँ और संदिग्ध यूज़रनेम या प्रोफ़ाइल लिंक दर्ज करें।',
      'PDF साक्ष्य रिपोर्ट बनाएँ और घटना विवरण में शिकायत का मसौदा तैयार करें।',
      'cybercrime.gov.in पर जाते समय या 1930 पर कॉल करते समय अपनी PDF रिपोर्ट और मूल फ़ाइलें तैयार रखें।',
    ],
    precautions: [
      'JANRAKSHAK helps you prepare records, but you must review and submit any complaint yourself.',
    ],
    precautionsHi: [
      'JANRAKSHAK आपको रिकॉर्ड तैयार करने में मदद करता है, लेकिन शिकायत की समीक्षा और सबमिट आपको स्वयं करना होता है।',
    ],
    officialLinks: [
      {
        label: 'National Cyber Crime Reporting Portal',
        labelHi: 'राष्ट्रीय साइबर अपराध रिपोर्टिंग पोर्टल',
        url: 'https://cybercrime.gov.in/',
      },
    ],
    lastReviewed: SUPPORT_LAST_REVIEWED,
  },
];

export const GUIDED_FAQ_ITEMS: GuidedFaqItem[] = [
  {
    id: 'faq-save-evidence',
    question: 'How do I save evidence?',
    questionHi: 'मैं साक्ष्य कैसे सहेजूँ?',
    answer:
      'Open "Save Evidence", choose an incident (or create a new one first), select the platform where it happened, and upload your screenshot, PDF, or text chat export. JANRAKSHAK stores the original file privately and records a SHA-256 fingerprint.',
    answerHi:
      '"साक्ष्य सुरक्षित करें" खोलें, एक घटना चुनें (या पहले नई घटना बनाएँ), प्लेटफ़ॉर्म चुनें, और अपना स्क्रीनशॉट, PDF या टेक्स्ट चैट अपलोड करें। JANRAKSHAK मूल फ़ाइल को निजी रूप से सहेजता है और SHA-256 फ़िंगरप्रिंट दर्ज करता है।',
    followUpIds: ['faq-preserve-screenshots', 'faq-download-report'],
    relatedRoute: { label: 'Go to Save Evidence', labelHi: 'साक्ष्य सुरक्षित करें पर जाएँ', to: '/evidence/upload' },
  },
  {
    id: 'faq-preserve-screenshots',
    question: 'How do I preserve screenshots?',
    questionHi: 'मैं स्क्रीनशॉट को सही तरीके से कैसे सहेजूँ?',
    answer:
      'Take full-screen screenshots that show the sender username, message text, and date/time. Keep the original unedited file rather than cropping or drawing over it, and upload it to JANRAKSHAK before blocking the sender.',
    answerHi:
      'पूरे स्क्रीन का स्क्रीनशॉट लें जिसमें भेजने वाले का यूज़रनेम, संदेश और तारीख/समय दिखे। मूल फ़ाइल को क्रॉप या संपादित न करें, और सामने वाले को ब्लॉक करने से पहले इसे JANRAKSHAK में अपलोड कर लें।',
    followUpIds: ['faq-block-account', 'faq-save-evidence'],
    relatedRoute: {
      label: 'Read Screenshot Guide',
      labelHi: 'स्क्रीनशॉट मार्गदर्शिका पढ़ें',
      to: '/support/awareness/take-useful-screenshots',
    },
  },
  {
    id: 'faq-threats',
    question: 'What should I do if someone threatens me?',
    questionHi: 'यदि कोई मुझे धमकी दे तो मुझे क्या करना चाहिए?',
    answer:
      'Your physical safety comes first. If you are in immediate danger, call 112 (Emergency) right away or tell a trusted adult, friend, or family member. When safe, save screenshots of the threats without replying, and consider calling 1930 or reporting on cybercrime.gov.in.',
    answerHi:
      'आपकी शारीरिक सुरक्षा सबसे पहले है। यदि आप तुरंत खतरे में हैं, तो अभी 112 पर कॉल करें या किसी भरोसेमंद व्यक्ति को बताएँ। सुरक्षित होने पर बिना जवाब दिए धमकियों के स्क्रीनशॉट सहेजें, और 1930 या cybercrime.gov.in पर रिपोर्ट करने पर विचार करें।',
    followUpIds: ['faq-emergency-support', 'faq-report-cyberbullying'],
    relatedRoute: {
      label: 'Open Emergency Safety Mode',
      labelHi: 'आपातकालीन सुरक्षा मोड खोलें',
      to: '/support/emergency',
    },
    showEmergencyPrompt: true,
  },
  {
    id: 'faq-report-cyberbullying',
    question: 'How do I report cyberbullying?',
    questionHi: 'मैं साइबरबुलिंग की रिपोर्ट कैसे करूँ?',
    answer:
      'In India, you can report online harassment through the official National Cyber Crime Reporting Portal (https://cybercrime.gov.in/) or by calling 1930. You can also report abusive accounts inside the social media app. JANRAKSHAK helps you prepare your PDF evidence report, but you submit the complaint yourself.',
    answerHi:
      'भारत में आप आधिकारिक राष्ट्रीय साइबर अपराध रिपोर्टिंग पोर्टल (https://cybercrime.gov.in/) पर या 1930 पर कॉल करके रिपोर्ट कर सकते हैं। आप ऐप के अंदर भी खाते की रिपोर्ट कर सकते हैं। JANRAKSHAK आपकी PDF रिपोर्ट तैयार करता है, लेकिन शिकायत आपको स्वयं जमा करनी होती है।',
    followUpIds: ['faq-prepare-complaint', 'faq-download-report'],
    relatedRoute: {
      label: 'View Official Reporting Info',
      labelHi: 'आधिकारिक रिपोर्टिंग जानकारी देखें',
      to: '/support',
    },
  },
  {
    id: 'faq-block-account',
    question: 'How do I block an unwanted account?',
    questionHi: 'मैं अनचाहे खाते को ब्लॉक कैसे करूँ?',
    answer:
      'Before blocking, take screenshots and copy the account username and profile URL so you do not lose the details. Then use the platform Block or Restrict option in Instagram, WhatsApp, Facebook, or Telegram.',
    answerHi:
      'ब्लॉक करने से पहले स्क्रीनशॉट लें और यूज़रनेम तथा प्रोफ़ाइल लिंक सहेज लें। फिर Instagram, WhatsApp, Facebook या Telegram में Block या Restrict विकल्प का उपयोग करें।',
    followUpIds: ['faq-preserve-screenshots', 'faq-protect-info'],
    relatedRoute: {
      label: 'Read Blocking Guide',
      labelHi: 'ब्लॉक करने की मार्गदर्शिका पढ़ें',
      to: '/support/awareness/block-unwanted-accounts',
    },
  },
  {
    id: 'faq-prepare-complaint',
    question: 'How do I prepare a complaint?',
    questionHi: 'मैं शिकायत का मसौदा कैसे तैयार करूँ?',
    answer:
      'Open your incident in "My Incidents", check your timeline and suspicious account records, and use the Guided Complaint Preparation section on the Incident Details page. You can draft and save your complaint text and track your own filing status manually.',
    answerHi:
      '"मेरी घटनाएँ" में अपनी घटना खोलें, घटनाक्रम और संदिग्ध खाते जांचें, और घटना विवरण पेज पर मार्गदर्शित शिकायत तैयारी अनुभाग का उपयोग करें। आप अपना मसौदा सहेज सकते हैं और स्थिति मैन्युअल रूप से ट्रैक सकते हैं।',
    followUpIds: ['faq-download-report', 'faq-report-cyberbullying'],
    relatedRoute: { label: 'Go to My Incidents', labelHi: 'मेरी घटनाएँ पर जाएँ', to: '/incidents' },
  },
  {
    id: 'faq-impersonation',
    question: 'What should I do if someone is impersonating me?',
    questionHi: 'यदि कोई मेरी नकली पहचान (Impersonation) बना रहा है तो क्या करूँ?',
    answer:
      'Take screenshots of the fake profile, its URL, and any posts or messages it sent. Report the fake account directly on the platform, warn close contacts if needed, and save all records in a JANRAKSHAK incident before reporting on cybercrime.gov.in.',
    answerHi:
      'नकली प्रोफ़ाइल, उसके लिंक और संदेशों के स्क्रीनशॉट लें। प्लेटफ़ॉर्म पर नकली खाते की रिपोर्ट करें, ज़रूरत हो तो करीबी लोगों को सतर्क करें, और cybercrime.gov.in पर रिपोर्ट करने से पहले JANRAKSHAK में सभी साक्ष्य सहेज लें।',
    followUpIds: ['faq-save-evidence', 'faq-report-cyberbullying'],
    relatedRoute: { label: 'Create Incident', labelHi: 'नई घटना बनाएँ', to: '/incidents/new' },
  },
  {
    id: 'faq-protect-info',
    question: 'How can I protect my personal information?',
    questionHi: 'मैं अपनी व्यक्तिगत जानकारी कैसे सुरक्षित रखूँ?',
    answer:
      'Turn on two-factor authentication (2FA), set social media profiles to private, hide your phone number and email from public view, and review active login sessions regularly.',
    answerHi:
      'टू-फैक्टर ऑथेंटिकेशन (2FA) चालू करें, सोशल मीडिया प्रोफ़ाइल को प्राइवेट रखें, अपना फ़ोन नंबर और ईमेल छिपाएँ, और सक्रिय लॉगिन सत्र नियमित जांचें।',
    followUpIds: ['faq-block-account', 'faq-preserve-screenshots'],
    relatedRoute: {
      label: 'Read Privacy Guide',
      labelHi: 'गोपनीयता मार्गदर्शिका पढ़ें',
      to: '/support/awareness/protect-personal-info',
    },
  },
  {
    id: 'faq-download-report',
    question: 'How do I download my evidence report?',
    questionHi: 'मैं अपनी साक्ष्य रिपोर्ट कैसे डाउनलोड करूँ?',
    answer:
      'Go to "Reports", select your incident and the evidence items you want to include, preview the summary, and click "Generate PDF Evidence Report". Once generated, use the Download button next to the report.',
    answerHi:
      '"रिपोर्ट" पर जाएँ, अपनी घटना और शामिल किए जाने वाले साक्ष्य चुनें, और "PDF साक्ष्य रिपोर्ट बनाएँ" पर क्लिक करें। तैयार होने पर रिपोर्ट के पास दिए गए डाउनलोड बटन का उपयोग करें।',
    followUpIds: ['faq-prepare-complaint', 'faq-report-cyberbullying'],
    relatedRoute: { label: 'Go to Reports', labelHi: 'रिपोर्ट पर जाएँ', to: '/reports' },
  },
  {
    id: 'faq-emergency-support',
    question: 'How can I find emergency support?',
    questionHi: 'मैं आपातकालीन सहायता कैसे पा सकता/सकती हूँ?',
    answer:
      'Open Emergency Safety Mode anytime from the top or sidebar "Emergency Help" button. You will find direct links for 112 (Emergency), 1930 (Cybercrime Helpline), and 1098 (Child Helpline, integrated with ERSS-112).',
    answerHi:
      'ऊपर या साइडबार में दिए गए "आपातकालीन सहायता" बटन से कभी भी आपातकालीन सुरक्षा मोड खोलें। वहाँ आपको 112 (आपातकाल), 1930 (साइबर अपराध हेल्पलाइन) और 1098 (चाइल्ड हेल्पलाइन) के सीधे लिंक मिलेंगे।',
    followUpIds: ['faq-threats', 'faq-report-cyberbullying'],
    relatedRoute: {
      label: 'Open Emergency Safety Mode',
      labelHi: 'आपातकालीन सुरक्षा मोड खोलें',
      to: '/support/emergency',
    },
    showEmergencyPrompt: true,
  },
];

export const EVIDENCE_PLATFORMS: string[] = [
  'Instagram',
  'WhatsApp',
  'Facebook',
  'Telegram',
  'Email',
  'Other',
];

export const SUPPORTED_PLATFORMS: string[] = [
  'Instagram',
  'WhatsApp',
  'X (Twitter)',
  'Facebook',
  'Telegram',
  'YouTube',
  'Email',
  'SMS / Phone',
  'Other',
];
