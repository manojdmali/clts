export type ResourceGroup = 'acts' | 'orders' | 'guides'

export interface PortalItem {
  en: string
  hi: string
}

export interface ResourceItem extends PortalItem {
  id: string
  group: ResourceGroup
}

export const publishedStats: { value: string; en: string; hi: string }[] = [
  { value: '11,204', en: 'Children rescued', hi: 'बचाए गए बच्चे' },
  { value: '5,629', en: 'Investigations going on', hi: 'जाँच जारी' },
  { value: '4,475', en: 'Entitlement cards generated', hi: 'हकदारी कार्ड बने' },
]

export const purposes: PortalItem[] = [
  { en: 'Rescue the child and produce them before the committee within 24 hours.', hi: 'बच्चे को बचाएँ और 24 घंटे के अंदर समिति के समक्ष प्रस्तुत करें।' },
  { en: 'Keep one case record from the rescue memo to the entitlement card.', hi: 'बचाव ज्ञापन से हकदारी कार्ड तक एक ही अभिलेख रखें।' },
  { en: 'Open school, health care, shelter, and compensation for the child.', hi: 'बच्चे के लिए विद्यालय, स्वास्थ्य, आश्रय और मुआवज़ा खोलें।' },
  { en: 'Follow the child after the order so the benefit is not lost.', hi: 'आदेश के बाद बच्चे का अनुवर्तन करें ताकि लाभ छूट न जाए।' },
]

export const objectives: PortalItem[] = [
  { en: 'Give a regular update on the rehabilitation of released children.', hi: 'रिहा बच्चों के पुनर्वास की नियमित जानकारी दें।' },
  { en: 'Watch child-labour trends and the conditions that push children into work.', hi: 'बाल श्रम की प्रवृत्ति और उन परिस्थितियों पर नज़र रखें जो बच्चे को काम में धकेलती हैं।' },
  { en: 'Use the entitlement card to find missing benefits for the child and the family.', hi: 'हकदारी कार्ड से बच्चे और परिवार के छूटे लाभ पहचानें।' },
  { en: 'Track each rescued child with one case ID for the committee, care, and investigation.', hi: 'हर बचाए बच्चे को एक पहचान संख्या से समिति, देखभाल और जाँच तक ट्रैक करें।' },
  { en: 'Keep identifiable details with only the officers who need them.', hi: 'पहचान वाले विवरण केवल उन्हीं अधिकारियों को दें जिन्हें जरूरत है।' },
]

export const departments: PortalItem[] = [
  { en: 'Labour — enforce the law and restore the rescued child.', hi: 'श्रम — कानून लागू करें और बचाए बच्चे को बहाल करें।' },
  { en: 'Rural development — safety-net work and housing for the family.', hi: 'ग्रामीण विकास — परिवार के लिए रोजगार और आवास की सुरक्षा।' },
  { en: 'Revenue and land reforms — land rights of the family.', hi: 'राजस्व एवं भूमि सुधार — परिवार के भूमि अधिकार।' },
  { en: 'Health — care after hazardous work, trauma, and infection.', hi: 'स्वास्थ्य — खतरनाक काम, आघात और संक्रमण के बाद देखभाल।' },
  { en: 'Education — schooling that fits a child who was working.', hi: 'शिक्षा — काम कर रहे बच्चे के अनुकूल स्कूली शिक्षा।' },
  { en: 'Social welfare — shelter and care through its own schemes.', hi: 'समाज कल्याण — अपनी योजनाओं से आश्रय और देखभाल।' },
  { en: 'Food and civil supplies — ration cards and food schemes.', hi: 'खाद्य एवं नागरिक आपूर्ति — राशन कार्ड और खाद्यान्न योजनाएँ।' },
]

export const partners: PortalItem[] = [
  { en: 'Bihar Child Labour Commission', hi: 'बिहार बाल श्रम आयोग' },
  { en: 'Bihar Education Project Council', hi: 'बिहार शिक्षा परियोजना परिषद' },
  { en: 'UNICEF', hi: 'यूनिसेफ' },
  { en: 'Non-government organisations, trade unions, and the media', hi: 'गैर-सरकारी संस्थाएँ, श्रमिक संघ और मीडिया' },
]

export const indicators: { count: string; en: string; hi: string; points: PortalItem[] }[] = [
  {
    count: '71',
    en: 'Juvenile Justice Boards',
    hi: 'किशोर न्याय बोर्ड',
    points: [
      { en: 'Members, sittings, and training', hi: 'सदस्य, बैठक और प्रशिक्षण' },
      { en: 'Legal aid, probation, and social investigation', hi: 'विधिक सहायता, परिवीक्षा और सामाजिक अन्वेषण' },
      { en: 'Pendency and final orders', hi: 'लंबित मामले और अंतिम आदेश' },
    ],
  },
  {
    count: '85',
    en: 'Child Welfare Committees',
    hi: 'बाल कल्याण समितियाँ',
    points: [
      { en: 'Sittings, lawyers, and counsellors', hi: 'बैठक, अधिवक्ता और परामर्शदाता' },
      { en: 'Disposal and the nature of the order', hi: 'निपटान और आदेश का प्रकार' },
      { en: 'Children declared free for adoption', hi: 'गोद लेने के लिए मुक्त घोषित बच्चे' },
    ],
  },
  {
    count: '88',
    en: 'Child care institutions',
    hi: 'बाल देखभाल संस्थाएँ',
    points: [
      { en: 'Children in residence and staff', hi: 'रुकने वाले बच्चे और कर्मचारी' },
      { en: 'Rooms, files, and sitting space', hi: 'कक्ष, पत्रावली और बैठक स्थान' },
      { en: 'Bedding, toilets, clothing, and footwear', hi: 'बिस्तर, शौचालय, कपड़े और जूते' },
    ],
  },
]

export const resources: ResourceItem[] = [
  ['JJ Act 2015', 'किशोर न्याय अधिनियम, 2015'],
  ['Bihar JJ Rules 2017', 'बिहार किशोर न्याय नियमावली, 2017'],
  ['JJ Act amendment 2021', 'किशोर न्याय संशोधन, 2021'],
  ['Child and Adolescent Labour Act, 1986', 'बाल एवं किशोर श्रम अधिनियम, 1986'],
  ['Right to Education', 'शिक्षा का अधिकार'],
  ['POCSO Act 2012', 'पोक्सो अधिनियम, 2012'],
  ['POCSO Rules 2020', 'पोक्सो नियमावली, 2020'],
  ['Immoral Traffic (Prevention) Act, 1956', 'अनैतिक व्यापार (निवारण) अधिनियम, 1956'],
  ['Prohibition of Child Marriage Act, 2006', 'बाल विवाह निषेध अधिनियम, 2006'],
  ['National Food Security Act, 2013', 'राष्ट्रीय खाद्य सुरक्षा अधिनियम, 2013'],
  ['Mission Vatsalya', 'मिशन वात्सल्य'],
  ['Parvarish guideline', 'पारवरिश दिशानिर्देश'],
  ['Sponsorship guideline, Bihar 2018', 'प्रायोजन दिशानिर्देश, बिहार 2018'],
  ['State action plan for child labour', 'बाल श्रम के लिए राज्य कार्य योजना'],
  ['Missing child standard procedure', 'गुम बच्चे की मानक प्रक्रिया'],
  ['Labour department building-worker scheme', 'श्रम विभाग की भवन-निर्माण श्रमिक योजना'],
].map(([en, hi], index) => ({ id: `act-${index}`, group: 'acts' as const, en, hi }))

const orders: [string, string][] = [
  ['Circular based on the Bachpan Bachao Andolan case', 'बचपन बचाओ आंदोलन मामले पर आधारित परिपत्र'],
  ['Compendium on human trafficking', 'मानव तस्करी संकलन'],
  ['Standard procedure on trafficking of children', 'बच्चों की तस्करी की मानक प्रक्रिया'],
  ['Joint order of Labour and Social Welfare on meetings', 'बैठकों पर श्रम और समाज कल्याण का संयुक्त आदेश'],
]

const guides: [string, string][] = [
  ['Labour enforcement officer', 'श्रम प्रवर्तन पदाधिकारी'],
  ['Labour superintendent', 'श्रम अधीक्षक'],
  ['Child Welfare Committee', 'बाल कल्याण समिति'],
  ['Child care institution', 'बाल देखभाल संस्था'],
  ['District child protection unit', 'जिला बाल संरक्षण इकाई'],
  ['Labour Commissioner', 'श्रम आयुक्त'],
  ['State Child Protection Society', 'राज्य बाल संरक्षण सोसाइटी'],
]

export const resourceList: ResourceItem[] = [
  ...resources,
  ...orders.map(([en, hi], index) => ({ id: `order-${index}`, group: 'orders' as const, en, hi })),
  ...guides.map(([en, hi], index) => ({ id: `guide-${index}`, group: 'guides' as const, en, hi })),
]
