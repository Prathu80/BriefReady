/** Offline rules only. No Gemini call is made here. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blocking, commitmentFlags } from '../src/lib/commitment.ts';
import { describeLanguage, keepsFacts } from '../src/lib/i18n.ts';

const LANG: [string, string][] = [
  ['We need a booking website.', 'English'],
  ['हमें एक वेबसाइट चाहिए।', 'हिन्दी'], ['ग्राहक ऑनलाइन ऑर्डर कर सकें', 'हिन्दी'],
  ['आम्हाला एक वेबसाइट पाहिजे.', 'मराठी'], ['ग्राहकांना ऑर्डर करता यावी', 'मराठी'],
  ['हमें login और payment dashboard चाहिए', 'हिन्दी'], ['आम्हाला admin panel आणि UPI payment हवे', 'मराठी'],
  ['Customers should book online, और हमें reminder भी चाहिए', 'Mixed English and हिन्दी'],
  ['Please build a salon site, आम्हाला बुकिंग पाहिजे', 'Mixed English and मराठी'],
  ['Humein ek website chahiye', 'Mixed'],
];
for (const [t, want] of LANG) test(`language: ${t}`, () => assert.equal(describeLanguage(t), want));

const HEDGED = ['शायद ब्लॉग जोड़ेंगे', 'अगर बजट रहा तो चैट', 'ऐप बाद में बनाएँगे', 'गैलरी जरूरी नहीं है', 'हो सकता है पेमेंट चाहिए', 'मंज़ूरी के बाद SMS',
  'कदाचित ब्लॉग जोडू', 'जर बजेट असेल तर चॅट', 'ॲप भविष्यात हवे', 'गॅलरी आवश्यक नाही', 'शक्य असल्यास SMS', 'पेमेंट नंतर पाहू', 'Payment शायद later'];
for (const t of HEDGED) test(`not confirmed: ${t}`, () => assert.ok(blocking(commitmentFlags(t, t)).length > 0));

const FIRM = ['हमें ऑनलाइन बुकिंग चाहिए', 'भुगतान नहीं चाहिए', 'आम्हाला ऑनलाइन बुकिंग पाहिजे', 'पेमेंट नको', 'डिलिव्हरीनंतर देखभाल हवी'];
for (const t of FIRM) test(`firm: ${t}`, () => assert.deepEqual(blocking(commitmentFlags(t, t)), []));

const FACTS: [string, string, boolean][] = [
  ['Budget ₹25,000', 'बजट ₹25,000 है', true], ['Budget ₹25,000', 'बजट ₹२५,००० है', true], ['Budget ₹25,000', 'बजट ₹20,000 है', false],
  ['Use UPI', 'UPI वापरा', true], ['Use UPI', 'यूपीआई वापरें', false], ['Pay $50', '50 भरें', false], ['5 pages in 5 days', '5 दिन में पेज', false],
];
for (const [a, b, ok] of FACTS) test(`facts: ${a} -> ${b}`, () => assert.equal(keepsFacts(a, b), ok));
