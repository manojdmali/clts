// Invented officers for the demonstration, so that every district has someone at each step of a case.
// The names belong to nobody. They are left out when the system is built with VITE_DEMO_MODE=off.

import type { District, RoleId, User } from '../store/types.ts'

type Name = [en: string, hi: string]

const FIRST: Name[] = [
  ['Rakesh', 'राकेश'], ['Seema', 'सीमा'], ['Manish', 'मनीष'], ['Rekha', 'रेखा'], ['Ashok', 'अशोक'], ['Neelam', 'नीलम'], ['Santosh', 'संतोष'],
  ['Archana', 'अर्चना'], ['Dinesh', 'दिनेश'], ['Vandana', 'वंदना'], ['Mukesh', 'मुकेश'], ['Kiran', 'किरण'], ['Sanjay', 'संजय'], ['Pushpa', 'पुष्पा'],
  ['Ajay', 'अजय'], ['Shobha', 'शोभा'], ['Pankaj', 'पंकज'], ['Madhuri', 'माधुरी'], ['Alok', 'आलोक'], ['Bharti', 'भारती'], ['Naveen', 'नवीन'],
  ['Ranjana', 'रंजना'], ['Umesh', 'उमेश'], ['Poonam', 'पूनम'], ['Satish', 'सतीश'], ['Usha', 'उषा'], ['Birendra', 'बीरेंद्र'], ['Kalpana', 'कल्पना'],
  ['Hemant', 'हेमंत'], ['Sarita', 'सरिता'], ['Nitesh', 'नीतेश'], ['Mamta', 'ममता'], ['Prakash', 'प्रकाश'], ['Anupama', 'अनुपमा'], ['Gopal', 'गोपाल'],
  ['Shalini', 'शालिनी'], ['Kundan', 'कुंदन'],
]
const LAST: Name[] = [
  ['Verma', 'वर्मा'], ['Jha', 'झा'], ['Yadav', 'यादव'], ['Mishra', 'मिश्रा'], ['Paswan', 'पासवान'], ['Gupta', 'गुप्ता'],
  ['Choudhary', 'चौधरी'], ['Srivastava', 'श्रीवास्तव'], ['Mandal', 'मंडल'], ['Thakur', 'ठाकुर'], ['Ranjan', 'रंजन'],
]
const FIRST_B: Name[] = [
  ['Shabnam', 'शबनम'], ['Arif', 'आरिफ़'], ['Nasreen', 'नसरीन'], ['Faisal', 'फ़ैसल'], ['Rukhsana', 'रुख़साना'], ['Tariq', 'तारिक़'], ['Zeenat', 'ज़ीनत'],
]
const LAST_B: Name[] = [['Ansari', 'अंसारी'], ['Alam', 'आलम'], ['Hussain', 'हुसैन'], ['Ahmad', 'अहमद'], ['Akhtar', 'अख़्तर']]

/** The two lists have no common factor in length, so a pair repeats only after all of them have been used. */
function nameAt(index: number): Name {
  const other = index % 9 === 8
  const at = other ? Math.floor(index / 9) : index
  const [first, last] = other ? [FIRST_B, LAST_B] : [FIRST, LAST]
  const a = first[at % first.length]!
  const b = last[at % last.length]!
  return [`${a[0]} ${b[0]}`, `${a[1]} ${b[1]}`]
}

const POSTS: Array<{ role: RoleId; key: string; post: Name }> = [
  { role: 'leo', key: 'leo', post: ['Labour Enforcement Officer', 'श्रम प्रवर्तन पदाधिकारी'] },
  { role: 'ls', key: 'ls', post: ['Labour Superintendent', 'श्रम अधीक्षक'] },
  { role: 'cwc', key: 'cwc', post: ['Chairperson, Child Welfare Committee', 'अध्यक्ष, बाल कल्याण समिति'] },
  { role: 'cci', key: 'cci', post: ['Superintendent, child care institution', 'अधीक्षक, बाल देखभाल संस्था'] },
  { role: 'dcpu', key: 'dcpu', post: ['District Child Protection Officer', 'जिला बाल संरक्षण पदाधिकारी'] },
  { role: 'nodal_education', key: 'edu', post: ['Education nodal officer', 'शिक्षा नोडल पदाधिकारी'] },
  { role: 'nodal_health', key: 'health', post: ['Health nodal officer', 'स्वास्थ्य नोडल पदाधिकारी'] },
  { role: 'nodal_social', key: 'sw', post: ['Social welfare nodal officer', 'समाज कल्याण नोडल पदाधिकारी'] },
]

/** One officer for each post of each district, except where the main demo accounts already have one. */
export function sampleOfficers(districts: District[], main: User[]): User[] {
  const taken = new Set(main.map((item) => `${item.role}:${item.districtId}`))
  return districts
    .flatMap((district) => POSTS.map((post) => ({ district, ...post })))
    .map(({ district, role, key, post }, index): User => {
      const [name, nameHi] = nameAt(index)
      return {
        id: `${key}-${district.id}`,
        username: `${key}.${district.id.replace(/_/g, '-')}`,
        password: 'demo123',
        name,
        nameHi,
        role,
        districtId: district.id,
        posting: `${post[0]}, ${district.name}`,
        postingHi: `${post[1]}, ${district.nameHi}`,
        phone: String(9800002001 + index),
        ...(role === 'cci' ? { institutionId: `cci-${district.id}` } : {}),
        active: true,
        sample: true,
      }
    })
    .filter((item) => !taken.has(`${item.role}:${item.districtId}`))
}
