// "One record across every agency": the six phases of Form 7(b), by office. Each task stands in the phase whose
// time limit applies to it.

import type { Text } from './architecture.ts'
import type { RoleId } from '../store/types.ts'

const t = (en: string, hi: string): Text => ({ en, hi })

export const FLOW_PHASES: Array<{ name: Text; time: Text }> = [
  { name: t('Rescue and intake', 'बचाव और पंजीकरण'), time: t('0 to 24 hours', '0 से 24 घंटे') },
  { name: t('Production before CWC', 'समिति के समक्ष प्रस्तुति'), time: t('Within 24 hours', '24 घंटे के भीतर') },
  { name: t('Social investigation', 'सामाजिक जाँच'), time: t('Day 1 to 15', '1 से 15 दिन') },
  { name: t('Inquiry and final order', 'जाँच और अंतिम आदेश'), time: t('Within 4 months', '4 महीने के भीतर') },
  { name: t('Rehabilitation and schemes', 'पुनर्वास और योजनाएँ'), time: t('After the final order', 'अंतिम आदेश के बाद') },
  { name: t('Follow-up after disposal', 'निपटारे के बाद अनुवर्तन'), time: t('After 1 month, monthly for 6 months, then every 3 months', '1 महीने बाद, 6 महीने तक हर महीने, फिर हर 3 महीने') },
]

export type LaneKey = 'leo' | 'cwc' | 'cci' | 'dcpu' | 'ls' | 'nodal' | 'oversight'

export type FlowTaskKey =
  | 'rescue' | 'childId' | 'medical' | 'handover'
  | 'interim' | 'hearing' | 'orderSir' | 'finalOrder' | 'recommend'
  | 'admission' | 'checkup' | 'training' | 'plan' | 'planReview'
  | 'sirAssigned' | 'homeVisit' | 'sirFiled' | 'visits'
  | 'review' | 'fir' | 'wages' | 'funds' | 'prosecution'
  | 'queue' | 'school' | 'health' | 'welfare'
  | 'sla' | 'monthly' | 'policy'

export interface FlowTask {
  key: FlowTaskKey
  /** 1 to 6. */
  phase: number
  text: Text
  /** The office that gets the case next because of this task. */
  to?: LaneKey
}

export const FLOW_LANES: Array<{ key: LaneKey; role: RoleId; name: Text; short: Text; tasks: FlowTask[] }> = [
  {
    key: 'leo',
    role: 'leo',
    name: t('Labour Enforcement Officer (LEO)', 'श्रम प्रवर्तन पदाधिकारी'),
    short: t('LEO', 'श्रम प्रवर्तन'),
    tasks: [
      { key: 'rescue', phase: 1, text: t('Rescue logged on the portal or the phone app: GPS, site and employer', 'पोर्टल या फ़ोन ऐप में बचाव दर्ज: जीपीएस, स्थान और नियोक्ता') },
      { key: 'childId', phase: 1, text: t('Unique Child ID, after a check for duplicates', 'दोहराव की जाँच के बाद अलग बाल आईडी') },
      { key: 'medical', phase: 2, text: t('Medical examination recorded', 'चिकित्सा जाँच दर्ज') },
      { key: 'handover', phase: 2, text: t('Record sent to the committee and the labour superintendent', 'अभिलेख समिति और श्रम अधीक्षक को भेजा गया'), to: 'cwc' },
    ],
  },
  {
    key: 'cwc',
    role: 'cwc',
    name: t('Child Welfare Committee (CWC)', 'बाल कल्याण समिति'),
    short: t('CWC', 'समिति'),
    tasks: [
      { key: 'interim', phase: 2, text: t('Case alert and interim placement order', 'मामले की सूचना और अंतरिम आवास आदेश'), to: 'cci' },
      { key: 'hearing', phase: 2, text: t('Formal production and inquiry hearing', 'औपचारिक प्रस्तुति और सुनवाई') },
      { key: 'orderSir', phase: 2, text: t('Request for the Social Investigation Report (SIR)', 'सामाजिक जाँच रिपोर्ट (एसआईआर) का अनुरोध'), to: 'dcpu' },
      { key: 'finalOrder', phase: 4, text: t('Restoration or long-term placement order', 'परिवार को सुपुर्दगी या दीर्घकालिक आवास का आदेश') },
      { key: 'recommend', phase: 4, text: t('Rehabilitation and schemes recommended', 'पुनर्वास और योजनाओं की अनुशंसा'), to: 'nodal' },
    ],
  },
  {
    key: 'cci',
    role: 'cci',
    name: t('Child Care Institution (CCI)', 'बाल देखभाल संस्था'),
    short: t('CCI', 'संस्था'),
    tasks: [
      { key: 'admission', phase: 3, text: t('Admission and safe custody under the interim order', 'अंतरिम आदेश पर प्रवेश और सुरक्षित देखभाल') },
      { key: 'checkup', phase: 3, text: t('Medical check and trauma counselling', 'स्वास्थ्य जाँच और परामर्श') },
      { key: 'training', phase: 4, text: t('Skill training and bridge education', 'कौशल प्रशिक्षण और सेतु शिक्षा') },
      { key: 'plan', phase: 5, text: t('Rehabilitation plan carried out', 'पुनर्वास योजना पर अमल') },
      { key: 'planReview', phase: 6, text: t('Individual care plan review', 'व्यक्तिगत देखभाल योजना की समीक्षा') },
    ],
  },
  {
    key: 'dcpu',
    role: 'dcpu',
    name: t('DCPU / Probation Officer', 'जिला बाल संरक्षण इकाई / परिवीक्षा पदाधिकारी'),
    short: t('DCPU', 'डीसीपीयू'),
    tasks: [
      { key: 'sirAssigned', phase: 3, text: t('SIR case assigned', 'एसआईआर का मामला मिला') },
      { key: 'homeVisit', phase: 3, text: t('Home visit and family background inquiry', 'घर की भेंट और परिवार की जाँच') },
      { key: 'sirFiled', phase: 3, text: t('SIR submitted within the 15-day limit', '15 दिन की सीमा में एसआईआर दाखिल'), to: 'cwc' },
      { key: 'visits', phase: 6, text: t('Periodic follow-up visits', 'नियमित अनुवर्तन भेंट') },
    ],
  },
  {
    key: 'ls',
    role: 'ls',
    name: t('Labour Superintendent (LS)', 'श्रम अधीक्षक'),
    short: t('Labour Superintendent', 'श्रम अधीक्षक'),
    tasks: [
      { key: 'review', phase: 2, text: t('Enforcement file opened when the record is sent', 'अभिलेख भेजते ही प्रवर्तन पत्रावली खुलती है') },
      { key: 'fir', phase: 3, text: t('Complaint filed and FIR reference recorded', 'शिकायत और प्राथमिकी संख्या दर्ज') },
      { key: 'wages', phase: 4, text: t('Compensation and wage recovery', 'मुआवज़ा और मजदूरी की वसूली') },
      { key: 'funds', phase: 4, text: t('Relief package and fund status', 'राहत पैकेज और कोष की स्थिति') },
      { key: 'prosecution', phase: 5, text: t('Employer prosecution', 'नियोक्ता पर अभियोजन') },
    ],
  },
  {
    key: 'nodal',
    role: 'nodal_education',
    name: t('Nodal Officers (education, health, welfare)', 'नोडल पदाधिकारी (शिक्षा, स्वास्थ्य, कल्याण)'),
    short: t('Departments', 'विभाग'),
    tasks: [
      { key: 'queue', phase: 4, text: t('Task appears in the department work queue by itself', 'विभाग की कार्य सूची में काम अपने आप आता है') },
      { key: 'school', phase: 5, text: t('RTE school or vocational enrolment', 'आरटीई विद्यालय या व्यावसायिक नामांकन') },
      { key: 'health', phase: 5, text: t('Health insurance and nutrition support', 'स्वास्थ्य बीमा और पोषण सहायता') },
      { key: 'welfare', phase: 5, text: t('Other welfare schemes, as in the department master', 'अन्य कल्याण योजनाएँ, विभाग सूची के अनुसार') },
    ],
  },
  {
    key: 'oversight',
    role: 'dm',
    name: t('DM, SCPS and Labour Commissioner', 'जिला पदाधिकारी, एससीपीएस और श्रम आयुक्त'),
    short: t('DM and State', 'जिला और राज्य'),
    tasks: [
      { key: 'sla', phase: 4, text: t('Time limits watched live, with escalation alerts', 'समय सीमा की सीधी निगरानी और चेतावनी') },
      { key: 'monthly', phase: 5, text: t('Monthly review between departments', 'विभागों की मासिक समीक्षा') },
      { key: 'policy', phase: 6, text: t('Policy oversight and governance reports', 'नीति की निगरानी और रिपोर्ट') },
    ],
  },
]

export const FLOW_PRIVACY = t(
  'Data privacy: QR check by token, masked identity with no Aadhaar number shown, access by role, and exchange between departments through an API gateway.',
  'डेटा गोपनीयता: टोकन से क्यूआर जाँच, छिपी पहचान और आधार संख्या नहीं दिखती, भूमिका के अनुसार पहुँच, और विभागों के बीच एपीआई गेटवे से आदान-प्रदान।',
)
