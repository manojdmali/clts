import fs from 'node:fs'

const src = fs.readFileSync(new URL('./CLTS_Portal.html', import.meta.url), 'utf8')
let html = src

const swaps = [
  ['Rescue figures published on the state child-protection portal, beside the records of this demonstration.', 'Rescue figures published on the state child-protection portal, beside the case records.'],
  ['The live cases you open after sign-in are demonstration records in this browser, kept separate from those published figures.', 'The cases you open after sign-in are kept separate from those published figures.'],
  ['Children in this demonstration', 'Children on record'],
  ['This demonstration', 'Case records'],
  ['No live case in this demonstration.', 'No case is open in this district.'],
  ['Case counts are demonstration records.', 'Case counts follow the records in the system.'],
  ['Demonstration for the Government of Bihar. Records stay in this browser.', 'Labour Resources and Migrant Workers Welfare Department, Government of Bihar.'],
  ['In this demonstration, cards exist for the cases whose committee approved one.', 'A card can be checked after the committee has approved it.'],
  ['In this demonstration, tips are stored in this browser only.', 'The district office can follow the reference.'],
  ['राज्य बाल संरक्षण पोर्टल पर प्रकाशित बचाव आँकड़े, इस प्रदर्शन के अभिलेखों के साथ।', 'राज्य बाल संरक्षण पोर्टल पर प्रकाशित बचाव आँकड़े, मामले के अभिलेखों के साथ।'],
  ['साइन-इन के बाद जो मामले खुलते हैं वे इस ब्राउज़र के प्रदर्शन अभिलेख हैं, प्रकाशित आँकड़ों से अलग।', 'साइन-इन के बाद जो मामले खुलते हैं वे प्रकाशित आँकड़ों से अलग हैं।'],
  ['इस प्रदर्शन में बच्चे', 'अभिलेख पर बच्चे'],
  ['यह प्रदर्शन', 'मामले के अभिलेख'],
  ['इस प्रदर्शन में कोई सक्रिय मामला नहीं।', 'इस जिले में कोई मामला खुला नहीं है।'],
  ['मामलों की संख्या प्रदर्शन अभिलेख है।', 'मामलों की संख्या प्रणाली के अभिलेखों के अनुसार है।'],
  ['बिहार सरकार के लिए प्रदर्शन। अभिलेख इसी ब्राउज़र में रहते हैं।', 'श्रम संसाधन एवं प्रवासी श्रमिक कल्याण विभाग, बिहार सरकार।'],
  ['इस प्रदर्शन में कार्ड उन्हीं मामलों के हैं जिनमें समिति ने स्वीकृति दी है।', 'समिति की स्वीकृति के बाद कार्ड की जाँच हो सकती है।'],
  ['इस प्रदर्शन में सूचनाएँ केवल इसी ब्राउज़र में रहती हैं।', 'जिला कार्यालय संदर्भ का अनुसरण कर सकता है।'],
  ['प्रदर्शन मामले', 'मामले'],
  ["pCases: 'Demo cases'", "pCases: 'Cases'"],
  [
    "const SIGN_IN_URL = location.protocol === 'file:' ? 'http://localhost:5173/login' : '/login';",
    "const APP_BASE = location.pathname.replace(/[^/]*$/, '');\n    const SIGN_IN_URL = APP_BASE + 'login';\n    function openApp(path) { (window.top || window).location.href = APP_BASE + path; }",
  ],
  [
    "if ('signin' in el.dataset) { e.preventDefault(); window.location.href = SIGN_IN_URL; }",
    "if ('signin' in el.dataset) { e.preventDefault(); openApp('login'); }",
  ],
  [
    "$('#cardForm').addEventListener('submit', (e) => { e.preventDefault(); runCheck($('#cardId'), $('#cardResult')); });",
    "$('#cardForm').addEventListener('submit', (e) => { e.preventDefault(); const id = $('#cardId').value.trim(); if (!id) { runCheck($('#cardId'), $('#cardResult')); return; } openApp('verify/' + encodeURIComponent(id.toUpperCase())); });",
  ],
  [
    "$('#dialogForm').addEventListener('submit', (e) => { e.preventDefault(); runCheck($('#dialogId'), $('#dialogResult')); });",
    "$('#dialogForm').addEventListener('submit', (e) => { e.preventDefault(); const id = $('#dialogId').value.trim(); if (!id) { runCheck($('#dialogId'), $('#dialogResult')); return; } openApp('verify/' + encodeURIComponent(id.toUpperCase())); });",
  ],
]

for (const [from, to] of swaps) {
  if (!html.includes(from)) {
    console.error('missing:', from.slice(0, 80))
    process.exitCode = 1
  }
  html = html.split(from).join(to)
}

const out = new URL('../clts-poc/public/portal.html', import.meta.url)
fs.writeFileSync(out, html)
console.log('wrote', out.pathname, html.length)
