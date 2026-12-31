export const LANGS = { en: 'English', hi: 'हिन्दी', mr: 'मराठी' } as const;
export type Lang = keyof typeof LANGS;

const TECH = new Set('website app login signup admin dashboard online offline payment upi api otp sms email whatsapp android ios web page blog chat search booking order cart gst pdf qr google maps react database server hosting domain logo design mobile user panel software'.split(' '));
const HI = 'है हैं और चाहिए नहीं हमें हमारे हमारी के की का को में लिए हो होगा होगी करें करना सके यह या भी से पर कि अगर लेकिन सकें सकते कर'.split(' ');
const MR = 'आहे आहेत आणि पाहिजे नाही नाहीत आम्हाला आमच्या आमची साठी मध्ये हवे हवी हवा करा करता नको असावे असेल हे या पण किंवा जर शकतात शकतील'.split(' ');
const ROMAN = /\b(chahiye|humein|mujhe|hai|hain|nahi|nahin|aur|hamein|karna|aahe|ahe|pahije|ani|amhala|nako|shayad|kadachit)\b/gi;
/** Heuristic: marker words and endings. It returns 'unknown' rather than guess between Hindi and Marathi. */
export function detectLanguage(t: string): Lang | 'mixed' | 'unknown' {
  const deva = t.normalize('NFC').match(/[\u0900-\u097F]+/g) ?? [], latin = t.match(/[A-Za-z]+/g) ?? [];
  if (!deva.length) return (t.match(ROMAN)?.length ?? 0) >= 2 ? 'mixed' : latin.length ? 'en' : 'unknown';
  let hi = 0, mr = 0;
  for (const w of deva) {
    if (HI.includes(w)) hi += 2;
    if (MR.includes(w)) mr += 2;
    if (/ळ|ऱ|(ण्यासाठी|च्या|मध्ये|साठी|ावे|ांना|ांनी)$/.test(w)) mr += 1;
    if (/(ेंगे|ेगा|ेगी|ाएँ|ाएं|ओं)$/.test(w)) hi += 1;
  }
  // Common technical words inside a Hindi or Marathi sentence do not make it mixed.
  if (latin.filter((w) => !TECH.has(w.toLowerCase().replace(/s$/, ''))).length >= 2) return 'mixed';
  return mr > hi ? 'mr' : hi > mr ? 'hi' : 'unknown';
}
export function describeLanguage(t: string) {
  const d = detectLanguage(t);
  if (d !== 'mixed') return d === 'unknown' ? 'Not detected' : LANGS[d];
  const other = detectLanguage(t.replace(/[A-Za-z]+/g, ' '));
  return other === 'hi' || other === 'mr' ? `Mixed English and ${LANGS[other]}` : 'Mixed';
}

const Q: Record<string, [string, string]> = {
  roles: ['किस तरह के उपयोगकर्ता होंगे, और हर एक क्या कर सकेगा?', 'कोणत्या प्रकारचे वापरकर्ते असतील आणि प्रत्येकजण काय करू शकेल?'],
  maintenance: ['डिलीवरी के बाद रखरखाव कौन करेगा, और सहायता कब तक चाहिए?', 'डिलिव्हरीनंतर देखभाल कोण करेल आणि सहाय्य किती काळ हवे?'],
  acceptance: ['काम को मंज़ूरी देने के लिए आप कौन सी जाँच करेंगे? दो-तीन बताइए।', 'काम मंजूर करण्यासाठी तुम्ही कोणत्या तपासण्या कराल? दोन-तीन सांगा.'],
  done: ['प्रोजेक्ट पूरा मानने से पहले क्या सौंपा जाना चाहिए, और अंतिम मंज़ूरी कौन देगा?', 'प्रकल्प पूर्ण मानण्यापूर्वी काय सुपूर्द करावे आणि अंतिम मंजुरी कोण देईल?'],
  objective: ['इस प्रोजेक्ट से आपको मुख्य रूप से क्या परिणाम चाहिए?', 'या प्रकल्पातून तुम्हाला मुख्य कोणता परिणाम हवा आहे?'],
  audience: ['इसका मुख्य उपयोग कौन करेगा?', 'याचा मुख्य वापर कोण करेल?'],
  pages: ['आपको कौन से पेज या स्क्रीन चाहिए?', 'तुम्हाला कोणती पेज किंवा स्क्रीन हवी आहेत?'],
  features: ['लोग इसमें क्या कर सकें? ज़रूरी काम बताइए।', 'लोकांना यात काय करता आले पाहिजे? आवश्यक कामे सांगा.'],
  content: ['टेक्स्ट, चित्र और लोगो कौन देगा, और कब तक?', 'मजकूर, चित्रे आणि लोगो कोण देईल आणि कधीपर्यंत?'],
  design: ['क्या आप पसंदीदा डिज़ाइन के दो-तीन उदाहरण और ब्रांड के रंग बता सकते हैं?', 'आवडत्या डिझाइनची दोन-तीन उदाहरणे आणि ब्रँडचे रंग सांगू शकता का?'],
  authentication: ['क्या उपयोगकर्ताओं को अकाउंट चाहिए? वे साइन इन कैसे करेंगे?', 'वापरकर्त्यांना अकाउंट हवे आहे का? ते साइन इन कसे करतील?'],
  payment: ['क्या इसमें पैसे लिए जाएँगे? कौन से भुगतान तरीके?', 'यातून पैसे घेतले जातील का? कोणत्या पेमेंट पद्धती?'],
  integrations: ['क्या इसे किसी और सेवा या मौजूदा सिस्टम से जोड़ना है?', 'हे दुसऱ्या सेवेशी किंवा सध्याच्या सिस्टमशी जोडायचे आहे का?'],
  technology: ['कोई प्लेटफ़ॉर्म या तकनीक ज़रूरी है?', 'कोणते प्लॅटफॉर्म किंवा तंत्रज्ञान वापरणे आवश्यक आहे का?'],
  hosting: ['डोमेन, होस्टिंग या स्टोर अकाउंट कौन देगा और भुगतान कौन करेगा?', 'डोमेन, होस्टिंग किंवा स्टोअर अकाउंट कोण देईल आणि पैसे कोण भरेल?'],
  security: ['कौन सी निजी जानकारी रखी जाएगी और उसे कौन देख सकता है?', 'कोणती वैयक्तिक माहिती साठवली जाईल आणि ती कोण पाहू शकेल?'],
  budget: ['हम किस बजट सीमा में योजना बनाएँ?', 'आम्ही कोणत्या बजेट मर्यादेत नियोजन करावे?'],
  timeline: ['यह किस तारीख तक तैयार होना चाहिए, और क्या तारीख पक्की है?', 'हे कोणत्या तारखेपर्यंत तयार हवे, आणि ती तारीख निश्चित आहे का?'],
};
/** Built-in translation for unedited standard questions only; anything else needs Gemini. */
export const standardQuestion = (id: string, text: string, original: string | undefined, lang: Lang) =>
  lang !== 'en' && text === original ? Q[id.replace('q:', '')]?.[lang === 'hi' ? 0 : 1] : undefined;
export const STANDARD_KEYS = Object.keys(Q);

const digits = (s: string) => s.replace(/[०-९]/g, (d) => String('०१२३४५६७८९'.indexOf(d))).replace(/(\d),(?=\d)/g, '$1');
/** Numbers and product or technical names must survive translation. It cannot check meaning. */
export function keepsFacts(original: string, translated: string) {
  const t = digits(translated);
  const must = digits(original).match(/\d+|\b[A-Z]{2,}\b|\b[A-Z]?[a-z]+[A-Z]\w*\b|[₹$€%]/g) ?? [];
  return must.every((m) => t.split(m).length >= must.filter((x) => x === m).length + 1);
}

export const UI = {
  en: { title: 'Project clarification', q: 'Questions', original: 'Your original message', known: 'What we have recorded', answer: 'Your answer', more: 'Additional requirement', fix: 'Correction needed', confirm: 'This looks right', send: 'Send', sent: 'Sent for review', mine: 'What you sent', status: 'Status', comment: 'Comment', approve: 'Ask for approval (add a short note)', reject: 'Ask for rejection (give a reason)' },
  hi: { title: 'प्रोजेक्ट स्पष्टीकरण', q: 'प्रश्न', original: 'आपका मूल संदेश', known: 'हमने क्या दर्ज किया है', answer: 'आपका उत्तर', more: 'अतिरिक्त आवश्यकता', fix: 'सुधार चाहिए', confirm: 'यह सही है', send: 'भेजें', sent: 'समीक्षा के लिए भेज दिया', mine: 'आपने क्या भेजा', status: 'स्थिति', comment: 'टिप्पणी', approve: 'मंज़ूरी का अनुरोध (छोटा नोट लिखें)', reject: 'अस्वीकार करने का अनुरोध (कारण लिखें)' },
  mr: { title: 'प्रकल्प स्पष्टीकरण', q: 'प्रश्न', original: 'तुमचा मूळ संदेश', known: 'आम्ही काय नोंदवले आहे', answer: 'तुमचे उत्तर', more: 'अतिरिक्त आवश्यकता', fix: 'दुरुस्ती हवी', confirm: 'हे बरोबर आहे', send: 'पाठवा', sent: 'तपासणीसाठी पाठवले', mine: 'तुम्ही काय पाठवले', status: 'स्थिती', comment: 'टिप्पणी', approve: 'मंजुरीची विनंती (छोटी टीप लिहा)', reject: 'नाकारण्याची विनंती (कारण लिहा)' },
};
export const STATUS = { draft: 'Draft', awaiting: 'Awaiting client response', review: 'Under developer review', changes: 'Changes requested', approved: 'Approved', rejected: 'Rejected' } as const;

/** Splits long text at line breaks (or spaces) so each part fits one translation request. */
export function chunks(text: string, max = 7500) {
  const out: string[] = [];
  let rest = text;
  while (rest.length > max) {
    let at = rest.lastIndexOf('\n', max);
    if (at < max / 2) at = rest.lastIndexOf(' ', max);
    if (at < max / 2) at = max;
    out.push(rest.slice(0, at));
    rest = rest.slice(at).replace(/^\s/, '');
  }
  return rest ? [...out, rest] : out;
}
