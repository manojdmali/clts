// Content for the public "Technical architecture" page.
// Source: "CLTS Technical Architecture & Layered Diagram" (proposal draft), aligned with
// RFP LRMWWD/CLTS Software/2026-27/04 + Corrigendum-01 (see Development_Plan_Mapping.md §12).

export interface Text {
  en: string
  hi: string
}

export interface ArchChip {
  label: Text
  /** Shown working in this demonstration (not only planned for production). */
  demo?: boolean
}

export interface ArchLayer {
  id: string
  title: Text
  detail: Text
  tone: string
  chips: ArchChip[]
}

const t = (en: string, hi: string): Text => ({ en, hi })

export const vision: Text[] = [
  t(
    'A decoupled, three-tier, microservices-ready platform. Web and mobile screens talk to stateless business services through secure REST APIs, so each tier scales on its own and there is no single point of failure.',
    'एक अलग-अलग परतों वाला, त्रि-स्तरीय, माइक्रोसर्विस-तैयार प्लेटफ़ॉर्म। वेब और मोबाइल स्क्रीन सुरक्षित REST API के ज़रिए व्यावसायिक सेवाओं से जुड़ती हैं, ताकि हर स्तर अलग से बढ़ सके और कोई एक विफलता बिंदु न रहे।',
  ),
  t(
    'Built only on subscription-free open source: React, Flutter, Python FastAPI or Node.js, and PostgreSQL. No licence lock-in. Odoo-compatible data schemas can be exposed if the Department wants them.',
    'केवल सदस्यता-मुक्त ओपन सोर्स पर निर्मित: React, Flutter, Python FastAPI या Node.js, और PostgreSQL। कोई लाइसेंस बंधन नहीं। विभाग चाहे तो Odoo-संगत डेटा संरचना भी दी जा सकती है।',
  ),
]

export const layers: ArchLayer[] = [
  {
    id: 'l1',
    tone: 'border-sky-300 bg-sky-50',
    title: t('Layer 1 · Presentation and stakeholder access', 'परत 1 · प्रस्तुति और हितधारक पहुँच'),
    detail: t(
      'Responsive React + TypeScript web portal with Hindi and English, the public CMS, and role dashboards. One Flutter codebase builds the Android app (mandatory) and an iOS build (priced option), offline-first with encrypted local storage, GPS tags and timestamped photos.',
      'हिन्दी और अंग्रेज़ी में रिस्पॉन्सिव React + TypeScript वेब पोर्टल, सार्वजनिक CMS और भूमिका डैशबोर्ड। एक Flutter कोडबेस से Android ऐप (अनिवार्य) और iOS (मूल्य सहित विकल्प), ऑफ़लाइन-प्रथम, एन्क्रिप्टेड स्थानीय भंडारण, जीपीएस टैग और समय-अंकित फ़ोटो के साथ।',
    ),
    chips: [
      { label: t('Web portal (React + TypeScript)', 'वेब पोर्टल (React + TypeScript)'), demo: true },
      { label: t('Bilingual UI and public CMS', 'द्विभाषी इंटरफ़ेस और सार्वजनिक CMS'), demo: true },
      { label: t('Android app, iOS option (Flutter, offline sync)', 'Android ऐप, iOS विकल्प (Flutter, ऑफ़लाइन सिंक)') },
      { label: t('11 roles: LEO, LS, CWC, CCI, DCPU, Nodal, DM, LC, SCPS, CID, Admin', '11 भूमिकाएँ: LEO, LS, CWC, CCI, DCPU, नोडल, DM, LC, SCPS, CID, एडमिन'), demo: true },
    ],
  },
  {
    id: 'l2',
    tone: 'border-red-300 bg-red-50',
    title: t('Layer 2 · Perimeter security and load balancing', 'परत 2 · परिधि सुरक्षा और लोड संतुलन'),
    detail: t(
      'NGINX or HAProxy active-passive pair terminates TLS 1.3 and spreads traffic over stateless app nodes. ModSecurity WAF with the OWASP Core Rule Set blocks SQL injection, XSS and CSRF before requests reach the application (RFP §8.2).',
      'NGINX या HAProxy सक्रिय-निष्क्रिय जोड़ी TLS 1.3 समाप्त कर ट्रैफ़िक को ऐप नोड्स पर बाँटती है। OWASP नियमों वाला ModSecurity WAF SQL इंजेक्शन, XSS और CSRF को एप्लिकेशन तक पहुँचने से पहले रोकता है (RFP §8.2)।',
    ),
    chips: [
      { label: t('Web application firewall', 'वेब एप्लिकेशन फ़ायरवॉल') },
      { label: t('NGINX / HAProxy load balancer', 'NGINX / HAProxy लोड बैलेंसर') },
      { label: t('TLS 1.3 and PKI', 'TLS 1.3 और PKI') },
      { label: t('Rate limiting, DDoS shield', 'दर सीमा, DDoS सुरक्षा') },
    ],
  },
  {
    id: 'l3',
    tone: 'border-amber-300 bg-amber-50',
    title: t('Layer 3 · Identity, sign-in and access control', 'परत 3 · पहचान, प्रवेश और पहुँच नियंत्रण'),
    detail: t(
      'Keycloak (OIDC) with local accounts; Jan Parichay SSO as an optional adapter. Two-factor sign-in by SMS OTP is base scope; DSC and biometric are options settled at the SRS stage. One active session per user per channel, idle timeout, and role plus jurisdiction checks (RBAC + ABAC) on every API call.',
      'स्थानीय खातों के साथ Keycloak (OIDC); जन परिचय SSO वैकल्पिक एडाप्टर। एसएमएस ओटीपी से दो-चरणीय प्रवेश मूल दायरे में; डीएससी और बायोमेट्रिक एसआरएस चरण में तय विकल्प। प्रति उपयोगकर्ता प्रति चैनल एक सत्र, निष्क्रियता समय-समाप्ति, और हर API कॉल पर भूमिका व क्षेत्राधिकार जाँच (RBAC + ABAC)।',
    ),
    chips: [
      { label: t('OTP two-factor sign-in', 'ओटीपी दो-चरणीय प्रवेश'), demo: true },
      { label: t('Idle timeout, single session', 'निष्क्रियता समय-समाप्ति, एकल सत्र'), demo: true },
      { label: t('Role + jurisdiction access (RBAC + ABAC)', 'भूमिका + क्षेत्राधिकार पहुँच (RBAC + ABAC)'), demo: true },
      { label: t('Jan Parichay SSO (optional)', 'जन परिचय SSO (वैकल्पिक)') },
    ],
  },
  {
    id: 'l4',
    tone: 'border-brand-100 bg-brand-50',
    title: t('Layer 4 · Application services', 'परत 4 · एप्लिकेशन सेवाएँ'),
    detail: t(
      'Stateless Python FastAPI (or NestJS) services behind the load balancer keep peak response under 4 seconds (RFP §12). The workflow engine enforces the lifecycle from rescue to closure. The record locks when the committee verifies it. Value-adds: document OCR and a scheme-eligibility engine.',
      'लोड बैलेंसर के पीछे स्टेटलेस Python FastAPI (या NestJS) सेवाएँ व्यस्त समय में भी 4 सेकंड से कम प्रतिक्रिया रखती हैं (RFP §12)। वर्कफ़्लो इंजन बचाव से बंद होने तक जीवनचक्र लागू करता है। समिति के सत्यापन पर अभिलेख लॉक होता है। अतिरिक्त: दस्तावेज़ OCR और योजना-पात्रता इंजन।',
    ),
    chips: [
      { label: t('Child registration and ID', 'बाल पंजीकरण और पहचान संख्या'), demo: true },
      { label: t('Workflow state machine and record lock', 'वर्कफ़्लो स्टेट मशीन और अभिलेख लॉक'), demo: true },
      { label: t('CWC inquiry and orders', 'बाल कल्याण समिति जाँच और आदेश'), demo: true },
      { label: t('Legal, FIR and prosecution tracker', 'कानूनी, प्राथमिकी और अभियोजन ट्रैकर'), demo: true },
      { label: t('Rehabilitation and department convergence', 'पुनर्वास और विभागीय अभिसरण'), demo: true },
      { label: t('QR entitlement card', 'क्यूआर हकदारी कार्ड'), demo: true },
      { label: t('MIS, GIS and reports', 'एमआईएस, जीआईएस और रिपोर्ट'), demo: true },
      { label: t('Document OCR and scheme engine', 'दस्तावेज़ OCR और योजना इंजन') },
    ],
  },
  {
    id: 'l5',
    tone: 'border-violet-300 bg-violet-50',
    title: t('Layer 5 · Integrations and message bus', 'परत 5 · एकीकरण और संदेश बस'),
    detail: t(
      'Fault-tolerant adapters with circuit breakers for the five base integrations: Aadhaar (verification through the State AUA/KUA), SMS, email, e-Shram and a payment gateway. PFMS, CCTNS, e-Courts and others are added through the per-integration rate. RabbitMQ or Redis Streams moves heavy work (bulk reports, card PDFs, SLA alerts) off the user request.',
      'पाँच मूल एकीकरणों के लिए सर्किट-ब्रेकर वाले विश्वसनीय एडाप्टर: आधार (राज्य AUA/KUA से सत्यापन), एसएमएस, ईमेल, ई-श्रम और भुगतान गेटवे। PFMS, CCTNS, ई-कोर्ट्स आदि प्रति-एकीकरण दर पर जोड़े जाएँगे। RabbitMQ या Redis Streams भारी काम (बड़ी रिपोर्ट, कार्ड पीडीएफ, SLA अलर्ट) को उपयोगकर्ता अनुरोध से अलग चलाता है।',
    ),
    chips: [
      { label: t('Aadhaar (UIDAI) verification', 'आधार (UIDAI) सत्यापन') },
      { label: t('e-Shram lookup', 'ई-श्रम खोज') },
      { label: t('Payment gateway, PFMS / bank DBT', 'भुगतान गेटवे, PFMS / बैंक DBT') },
      { label: t('SMS, email, push alerts', 'एसएमएस, ईमेल, पुश अलर्ट') },
      { label: t('RabbitMQ / Redis bus', 'RabbitMQ / Redis बस') },
    ],
  },
  {
    id: 'l6',
    tone: 'border-cyan-300 bg-cyan-50',
    title: t('Layer 6 · Data, cache and document storage', 'परत 6 · डेटा, कैश और दस्तावेज़ भंडारण'),
    detail: t(
      'PostgreSQL 16 with streaming replication (one primary, read replicas) and PgBouncer; dashboards and MIS read from replicas. PostGIS for district and block maps. MinIO object storage with AES-256 encryption for rescue memos, FIRs, SIRs and photos. Aadhaar stored masked or in a reference vault; child, legal and health fields encrypted.',
      'स्ट्रीमिंग रेप्लिकेशन (एक प्राथमिक, पठन प्रतिकृतियाँ) और PgBouncer के साथ PostgreSQL 16; डैशबोर्ड और एमआईएस प्रतिकृतियों से पढ़ते हैं। जिला और प्रखंड मानचित्र के लिए PostGIS। बचाव ज्ञापन, प्राथमिकी, SIR और फ़ोटो के लिए AES-256 एन्क्रिप्शन वाला MinIO भंडारण। आधार छिपाकर या संदर्भ वॉल्ट में; बच्चे, कानूनी और स्वास्थ्य फ़ील्ड एन्क्रिप्टेड।',
    ),
    chips: [
      { label: t('PostgreSQL cluster (primary + replicas)', 'PostgreSQL क्लस्टर (प्राथमिक + प्रतिकृतियाँ)') },
      { label: t('PostGIS spatial engine', 'PostGIS स्थानिक इंजन') },
      { label: t('MinIO encrypted document store', 'MinIO एन्क्रिप्टेड दस्तावेज़ भंडार') },
      { label: t('Redis session and cache', 'Redis सत्र और कैश') },
      { label: t('Masked Aadhaar', 'छिपा हुआ आधार'), demo: true },
    ],
  },
  {
    id: 'l7',
    tone: 'border-slate-300 bg-slate-100',
    title: t('Layer 7 · Hosting, security operations and recovery', 'परत 7 · होस्टिंग, सुरक्षा संचालन और पुनर्प्राप्ति'),
    detail: t(
      'Hardened Docker containers on Kubernetes at BSDC 2.0 or a MeitY-empanelled cloud, provisioned by us at our cost (Corrigendum-01), with separate web, app and database zones. Wazuh SIEM, an append-only audit trail of every create, view and change, and Prometheus + Grafana feeding the EMS for monthly and quarterly SLA reports. Daily backup with defined RPO/RTO; full DR site as a priced option.',
      'BSDC 2.0 या MeitY-सूचीबद्ध क्लाउड पर Kubernetes में सुरक्षित Docker कंटेनर, हमारे खर्च पर हमारे द्वारा उपलब्ध (शुद्धिपत्र-01), वेब, ऐप और डेटाबेस क्षेत्र अलग। Wazuh SIEM, हर निर्माण, देखने और बदलाव का केवल-जोड़ने वाला ऑडिट लॉग, और मासिक व त्रैमासिक SLA रिपोर्ट के लिए EMS को Prometheus + Grafana। निर्धारित RPO/RTO के साथ दैनिक बैकअप; पूर्ण DR साइट मूल्य सहित विकल्प।',
    ),
    chips: [
      { label: t('Docker / Kubernetes', 'Docker / Kubernetes') },
      { label: t('Audit trail of every view and change', 'हर देखने और बदलाव का ऑडिट लॉग'), demo: true },
      { label: t('Wazuh SIEM', 'Wazuh SIEM') },
      { label: t('Prometheus + EMS SLA reports', 'Prometheus + EMS SLA रिपोर्ट') },
      { label: t('Backup and DR', 'बैकअप और DR') },
    ],
  },
]

export const stack: { tier: Text; tools: string; benefit: Text }[] = [
  {
    tier: t('Mobile app', 'मोबाइल ऐप'),
    tools: 'Flutter (Dart), SQLite/Drift, Secure Storage, Geolocator',
    benefit: t('One codebase for Android and iOS; offline capture with background sync; GPS-stamped photos.', 'Android और iOS के लिए एक कोडबेस; बैकग्राउंड सिंक के साथ ऑफ़लाइन दर्ज; जीपीएस-अंकित फ़ोटो।'),
  },
  {
    tier: t('Web frontend', 'वेब फ़्रंटएंड'),
    tools: 'React, TypeScript, Tailwind CSS, Leaflet',
    benefit: t('Responsive on desktop and tablet; Hindi and English; 38-district Bihar map.', 'डेस्कटॉप और टैबलेट पर रिस्पॉन्सिव; हिन्दी और अंग्रेज़ी; 38 जिलों का बिहार मानचित्र।'),
  },
  {
    tier: t('Backend API', 'बैकएंड API'),
    tools: 'Python FastAPI (or NestJS), Celery / BullMQ',
    benefit: t('Async, high concurrency within the 4-second SLA; strict schema validation; OCR and QR PDF generation.', '4 सेकंड SLA में असिंक्रोनस, उच्च समवर्तीता; सख़्त स्कीमा जाँच; OCR और क्यूआर पीडीएफ।'),
  },
  {
    tier: t('Sign-in and access', 'प्रवेश और पहुँच'),
    tools: 'Keycloak (OIDC), optional Jan Parichay adapter',
    benefit: t('OTP two-factor sign-in, single session, 11-role access matrix with jurisdiction.', 'ओटीपी दो-चरणीय प्रवेश, एकल सत्र, क्षेत्राधिकार सहित 11-भूमिका पहुँच मैट्रिक्स।'),
  },
  {
    tier: t('Database and storage', 'डेटाबेस और भंडारण'),
    tools: 'PostgreSQL 16 + PostGIS, PgBouncer, Redis, MinIO',
    benefit: t('Read scaling, partitioning by year and district, encrypted documents, point-in-time recovery.', 'पठन विस्तार, वर्ष और जिले के अनुसार विभाजन, एन्क्रिप्टेड दस्तावेज़, समय-बिंदु पुनर्प्राप्ति।'),
  },
  {
    tier: t('Security and operations', 'सुरक्षा और संचालन'),
    tools: 'NGINX, ModSecurity WAF, Wazuh SIEM, Prometheus, Grafana',
    benefit: t('OWASP Top 10 and CERT-In audit readiness; live intrusion alerts; automated SLA reports.', 'OWASP Top 10 और CERT-In ऑडिट तैयारी; तत्काल घुसपैठ अलर्ट; स्वचालित SLA रिपोर्ट।'),
  },
]

export const enforcement: { role: Text; scope: Text; can: Text }[] = [
  {
    role: t('LEO / flying squad', 'LEO / फ़्लाइंग स्क्वाड'),
    scope: t('Block / district', 'प्रखंड / जिला'),
    can: t('Register the child, record the rescue, send the record to the committee and the labour superintendent, and correct it until verification.', 'बच्चे का पंजीकरण, बचाव दर्ज, अभिलेख समिति और श्रम अधीक्षक को भेजना, और सत्यापन तक सुधार।'),
  },
  {
    role: t('Labour Superintendent', 'श्रम अधीक्षक'),
    scope: t('District', 'जिला'),
    can: t('File the FIR, recover wages and compensation, give labour relief, and follow prosecution. This runs beside the child\'s care.', 'प्राथमिकी दर्ज करना, मजदूरी और मुआवज़ा वसूलना, श्रम राहत देना, और अभियोजन देखना। यह बच्चे की देखभाल के साथ चलता है।'),
  },
  {
    role: t('Child Welfare Committee', 'बाल कल्याण समिति'),
    scope: t('CWC jurisdiction', 'समिति क्षेत्राधिकार'),
    can: t('Verify or send back a provisional record, request the SIR, pass the final order with the entitlement card, and close the case after follow-up.', 'अनंतिम अभिलेख सत्यापित या वापस भेजना, एसआईआर माँगना, हकदारी कार्ड के साथ अंतिम आदेश, और अनुवर्तन के बाद मामला बंद करना।'),
  },
  {
    role: t('CCI and DCPU', 'CCI और DCPU'),
    scope: t('Institution / district', 'संस्था / जिला'),
    can: t('CCI logs health, education and behaviour; DCPU coordinates convergence and follow-up.', 'CCI स्वास्थ्य, शिक्षा और व्यवहार दर्ज करती है; DCPU अभिसरण और अनुवर्तन समन्वय करती है।'),
  },
  {
    role: t('Department nodal officers', 'विभागीय नोडल अधिकारी'),
    scope: t('Own department', 'अपना विभाग'),
    can: t('Update scheme enrolment and benefit status, upload sanction orders.', 'योजना नामांकन और लाभ स्थिति अद्यतन, स्वीकृति आदेश अपलोड।'),
  },
  {
    role: t('DM, LC, SCPS, CID', 'DM, LC, SCPS, CID'),
    scope: t('District / state', 'जिला / राज्य'),
    can: t('Read-only dashboards, maps and MIS exports; CID updates FIR, charge-sheet and prosecution.', 'केवल-पठन डैशबोर्ड, मानचित्र और एमआईएस निर्यात; CID प्राथमिकी, आरोप-पत्र और अभियोजन अद्यतन करता है।'),
  },
  {
    role: t('System administrator', 'सिस्टम प्रशासक'),
    scope: t('Whole system', 'पूरी प्रणाली'),
    can: t('Users and roles, master data, public notices, backup and recovery.', 'उपयोगकर्ता और भूमिकाएँ, मास्टर डेटा, सार्वजनिक सूचनाएँ, बैकअप और पुनर्प्राप्ति।'),
  },
]

export const alignment: Text[] = [
  t('Hosting at BSDC 2.0 or a MeitY-empanelled cloud, provisioned at the SI’s cost, including WAF, SIEM, EMS and backup.', 'BSDC 2.0 या MeitY-सूचीबद्ध क्लाउड पर होस्टिंग, WAF, SIEM, EMS और बैकअप सहित, SI के खर्च पर।'),
  t('Sized for about 750 registered users (about 150 at the same time) and scales out without re-architecture.', 'लगभग 750 पंजीकृत उपयोगकर्ताओं (एक साथ लगभग 150) के लिए आकार, बिना पुनर्रचना के विस्तार योग्य।'),
  t('Android app is mandatory; the iOS build is priced as an option from the same codebase.', 'Android ऐप अनिवार्य; उसी कोडबेस से iOS बिल्ड मूल्य सहित विकल्प।'),
  t('SMS OTP is the base two-factor method; DSC, biometric and endpoint DLP are settled at the SRS stage.', 'एसएमएस ओटीपी मूल दो-चरणीय तरीका; डीएससी, बायोमेट्रिक और एंडपॉइंट DLP एसआरएस चरण में तय।'),
  t('Any open-source platform is allowed; no Enterprise licence. Security audit by a CERT-In empanelled agency before Go-Live.', 'कोई भी ओपन-सोर्स प्लेटफ़ॉर्म मान्य; कोई एंटरप्राइज़ लाइसेंस नहीं। गो-लाइव से पहले CERT-In सूचीबद्ध एजेंसी द्वारा सुरक्षा ऑडिट।'),
]
