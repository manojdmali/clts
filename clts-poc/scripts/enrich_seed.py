"""Adds the fields of the earlier Bihar CLTS (cpmis.org) to the demonstration cases in src/data/cases.json.

    python scripts/enrich_seed.py

Fills, for every case, according to its stage:
  profile    registration details: rescue time, DOB availability, education, marital status, caste name,
             parents, permanent address, home state (inter-state cases), legacy ID, earlier rescue
  relief     labour department relief: Rs 1,800/3,000 package, Rs 5,000 DCRWA deposit, Rs 20,000 employer
             fund, minimum wages, CM Relief Fund (Rs 25,000) verification, demand and transfer
  production production before the committee and the preliminary order
  sir        social investigation report (eight parts)
  cwc        final order type and card date
and adds three records migrated from the earlier CLTS, one of them an earlier rescue of a 2026 child.

Distributions follow the Labour Commissioner's 2017 report (education and category mix).
Children's names are fictional. Safe to run again: existing values are recomputed, migrated records replaced.
"""
import json
from datetime import date, timedelta
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
PATH = HERE / 'src' / 'data' / 'cases.json'

STAGES = ['draft', 'registered', 'forwarded_locked', 'ls_verified', 'cwc_ordered', 'rehab_in_progress', 'card_issued', 'monitoring', 'closed']
# 2017 report: illiterate 33 %, class I-V 21 %, VI-VII 4 %, VIII-X 1 %, above X 0 %, not specified 41 %
EDUCATION = ['illiterate'] * 13 + ['class_1_5'] * 8 + ['class_6_7'] * 2 + ['class_8_10'] * 1 + ['not_specified'] * 16
# 2017 report: SC 44 %, OBC 34 %, General 13 %, EBC 6 %, ST 3 %
CATEGORY = ['SC'] * 17 + ['OBC'] * 13 + ['General'] * 5 + ['EBC'] * 3 + ['ST'] * 1
CASTE_NAMES = {
    'SC': ['Musahar', 'Paswan', 'Ravidas', 'Rajak', 'Dom'],
    'OBC': ['Yadav', 'Kushwaha', 'Kurmi', 'Teli'],
    'EBC': ['Mallah', 'Nai', 'Kahar'],
    'ST': ['Santhal', 'Oraon'],
    'General': ['Not recorded'],
}
FATHERS = ['Ramesh Manjhi', 'Shyam Paswan', 'Bhola Ram', 'Suresh Yadav', 'Mohan Sahni', 'Dinanath Ravidas', 'Kailash Mahto',
           'Jitendra Kumar', 'Md. Salim', 'Raju Mallah', 'Naresh Rajak', 'Umesh Prasad']
MOTHERS = ['Sunaina Devi', 'Kamla Devi', 'Rekha Devi', 'Phulmati Devi', 'Shabnam Khatoon', 'Geeta Devi', 'Urmila Devi', 'Basanti Devi']
VILLAGES = ['Bela', 'Manpur', 'Khizarsarai', 'Barachatti', 'Rampur', 'Sonbarsa', 'Jagdishpur', 'Kanti', 'Bihta', 'Chandi']
OUTSIDE = {'case-extra-104': 'Jharkhand', 'case-extra-121': 'Uttar Pradesh', 'case-extra-112': 'West Bengal'}
PRODUCED_BY = {'police': 'police', 'ngo': 'ngo', 'flying_squad': 'leo', 'labour': 'leo'}
SIR_TEXT = {
    'health': ['Underweight; treated for skin infection at the PHC.', 'No illness found; vaccination record incomplete.', 'Anaemic; iron supplements started.'],
    'family': ['Lives with mother and three siblings; father migrant worker.', 'Both parents agricultural labourers; five children.', 'Single mother; two younger siblings.'],
    'economy': ['Landless; family income below the poverty line; no ration card.', 'Holds a ration card; irregular daily wages.', 'Family in debt to a local moneylender.'],
    'reasons': ['Sent to work by a middleman who promised wages to the family.', 'Left school after the father fell ill.', 'Taken to the city by a relative for work.'],
    'status': ['Child wishes to return to school.', 'Child wants to learn a trade.', 'Child wants to stay with the mother.'],
    'habits': ['No addictions reported.', 'Chews tobacco; counselling advised.', 'No addictions reported.'],
    'social': ['Family belongs to a Mahadalit tole; no Panchayat scheme benefits yet.', 'Ward member supportive of restoration.', 'Neighbours report earlier migration of children from the tole.'],
}
VOCATIONAL = ['Tailoring', 'Mobile repair', 'Carpentry', 'Beautician course']


def at(stage):
    return STAGES.index(stage)


def plus(day, n):
    return (date.fromisoformat(day) + timedelta(days=n)).isoformat()


def district_name(districts, did):
    return next((d['name'] for d in districts if d['id'] == did), did.title())


def enrich(i, c, districts):
    s = at(c['status'])
    caste = CATEGORY[i % len(CATEGORY)]
    c['caste'] = caste
    has_dob = bool(c.get('dob')) and i % 5 != 3
    mother_is_guardian = c.get('guardianRelation') == 'mother'
    c['profile'] = {
        'rescueTime': f'{9 + i % 9:02d}:{(i * 13) % 60:02d}',
        'dobAvailable': has_dob,
        'education': EDUCATION[(i * 7) % len(EDUCATION)],
        'casteName': CASTE_NAMES[caste][i % len(CASTE_NAMES[caste])],
        'fatherName': c['guardianName'] if c.get('guardianRelation') == 'father' else FATHERS[i % len(FATHERS)],
        'motherName': c['guardianName'] if mother_is_guardian else MOTHERS[i % len(MOTHERS)],
        'village': f"Village {VILLAGES[i % len(VILLAGES)]}",
        'panchayat': VILLAGES[(i + 3) % len(VILLAGES)],
        'pincode': str(800001 + (i * 1373) % 55000),
        'homeDistrict': district_name(districts, c['districtId']),
        'homeState': OUTSIDE.get(c['id'], 'Bihar'),
        'legacyId': '',
        'previousChildId': '',
    }
    if c['id'] in OUTSIDE:
        c['profile']['homeDistrict'] = {'Jharkhand': 'Palamu', 'Uttar Pradesh': 'Ballia', 'West Bengal': 'Malda'}[OUTSIDE[c['id']]]

    rescue = c['rescueDate']
    paid = c.get('compensationStatus') in ('recovered', 'paid')
    cmrf_done = s >= at('card_issued')
    c['relief'] = {
        'packageProvided': s >= at('ls_verified'),
        'packageDate': plus(rescue, 3) if s >= at('ls_verified') else '',
        'packageAmount': (3000 if i % 3 else 1800) if s >= at('ls_verified') else 0,
        'packageMode': ('bank' if i % 4 else 'cash') if s >= at('ls_verified') else '',
        'dcrwaDeposited': s >= at('cwc_ordered') and i % 6 != 1,
        'dcrwaReason': '' if s >= at('cwc_ordered') and i % 6 != 1 else ('Not received from the State' if s >= at('cwc_ordered') else ''),
        'employerFundBenefited': paid,
        'employerFundReason': '' if paid else ('Recovery pending from the employer' if c.get('compensationStatus') == 'notice_issued' else ''),
        'wagesClaimed': (6000 + (i % 5) * 3000) if s >= at('ls_verified') else 0,
        'wagesCollected': (6000 + (i % 5) * 3000) if paid else 0,
        'ipcSections': 'IPC 370, 374' if c.get('firNo') and i % 2 == 0 else ('IPC 374' if c.get('firNo') else ''),
        'otherLaws': 'Bonded Labour System (Abolition) Act, 1976' if i % 7 == 2 and c.get('firNo') else '',
        'cmrf': {
            'physicallyVerified': s >= at('cwc_ordered'),
            'verifiedOn': plus(rescue, 12) if s >= at('cwc_ordered') else '',
            'eligible': s >= at('cwc_ordered'),
            'demandRaised': s >= at('cwc_ordered'),
            'demandReceived': s >= at('rehab_in_progress'),
            'bankAvailable': bool(c.get('bankAccount')) and s >= at('cwc_ordered'),
            'bankName': ['State Bank of India', 'Punjab National Bank', 'Bank of India', 'Uttar Bihar Gramin Bank'][i % 4] if c.get('bankAccount') and s >= at('cwc_ordered') else '',
            'transferred': cmrf_done and bool(c.get('bankAccount')),
            'transferDate': plus(rescue, 45 + i % 30) if cmrf_done and c.get('bankAccount') else '',
            'fdNumber': f"FD/{c['districtId'][:3].upper()}/{rescue[:4]}/{1000 + i}" if cmrf_done and c.get('bankAccount') else '',
        },
    }

    cwc = c.get('cwc')
    placement = cwc['placement'] if cwc else 'cci'
    c['production'] = {
        'producedBy': PRODUCED_BY.get(c.get('rescueAgency'), 'leo') if s >= at('ls_verified') else '',
        'interimOrder': ('cci_interim' if placement == 'cci' else 'restored_interim') if s >= at('ls_verified') else '',
        'trackChild': s >= at('cwc_ordered') and i % 5 != 0,
        'orderFileName': f"cwc-interim-{c['childId']}.pdf" if s >= at('cwc_ordered') else '',
    }

    full = s >= at('cwc_ordered')
    pick = lambda key: SIR_TEXT[key][i % len(SIR_TEXT[key])] if full else ''
    vocational = full and c['age'] >= 14
    c['sir'] = {
        'schoolStatus': ('dropped_out' if c['profile']['education'] != 'illiterate' else 'never') if full else '',
        'vocationalTraining': vocational,
        'vocationalType': VOCATIONAL[i % len(VOCATIONAL)] if vocational else '',
        'health': pick('health'),
        'family': pick('family'),
        'economy': pick('economy'),
        'reasons': pick('reasons'),
        'status': pick('status'),
        'habits': pick('habits'),
        'social': pick('social'),
        'updatedOn': plus(cwc['orderDate'], -2) if full and cwc else '',
    }
    if cwc:
        cwc['finalOrderType'] = {'cci': 'institutional', 'fit_person': 'kinship'}.get(placement, 'restored_family')
        if c['id'] in OUTSIDE and s >= at('cwc_ordered'):
            cwc['finalOrderType'] = 'transferred'
        if cwc.get('cardApproved'):
            cwc['cardDate'] = plus(cwc['orderDate'], 8 + i % 25)
        else:
            cwc.pop('cardDate', None)
    return c


def legacy_cases(template, districts):
    """Records migrated from the earlier CLTS: fictional children, legacy-format IDs."""
    rows = [
        # id, childId, legacyId, name, nameHi, gender, age, district, block, station, rescue, status, guardian, work, place
        ('case-legacy-manoj', 'BR-CLTS-GAYA-SDR-2016-00061', 'BIH_GAYA_2016_102318', 'Manoj Paswan', 'मनोज पासवान', 'male', 10, 'gaya', 'gaya-sadar', 'ps-gaya',
         '2016-08-19', 'closed', 'Ram Prasad', 'Carrying bricks', 'Brick kiln, Manpur'),
        ('case-legacy-sabina', 'BR-CLTS-PATN-PHU-2016-00062', 'BIH_PATNA_2016_102371', 'Sabina Khatoon', 'सबीना खातून', 'female', 13, 'patna', 'patna-phulwari', 'ps-patna',
         '2016-11-03', 'closed', 'Shabnam Khatoon', 'Domestic work', 'Kankarbagh residence'),
        ('case-legacy-bittu', 'BR-CLTS-SITA-SDR-2017-00063', 'BIH_SITAM_2017_102402', 'Bittu Kumar', 'बिट्टू कुमार', 'male', 14, 'sitamarhi', 'sitamarhi-sadar', 'ps-sitamarhi',
         '2017-03-21', 'monitoring', 'Kamla Devi', 'Hotel work', 'Station road hotel, Riga'),
    ]
    out = []
    for k, (cid, child_id, legacy, name, name_hi, gender, age, did, block, station, rescue, status, guardian, work, place) in enumerate(rows):
        c = json.loads(json.dumps(template))
        c.update({
            'id': cid, 'childId': child_id, 'name': name, 'nameHi': name_hi, 'gender': gender, 'age': age,
            'dob': '', 'districtId': did, 'rescueDate': rescue, 'status': status, 'locked': True,
            'guardianName': guardian, 'guardianRelation': 'mother', 'guardianPhone': f'98000{70100 + k}',
            'natureOfWork': work, 'natureOfWorkHi': work, 'rescuePlace': place, 'rescuePlaceHi': place,
            'employerName': ['Shree Ram Bhatta', 'Private household', 'Station Road Hotel'][k],
            'firNo': f'{district_name(districts, did)} PS {41 + k}/{rescue[:4]}', 'source': 'legacy',
            'producedOn': plus(rescue, 2), 'aadhaarLast4': '', 'bankAccount': f'XXXXXX{7310 + k}', 'ifsc': 'SBIN0000123',
            'photoFileName': '', 'memoFileName': f'{legacy}-memo.pdf', 'firFileName': f'{legacy}-fir.pdf',
            'updatedAt': f'{rescue}T10:00:00.000Z', 'demoLead': False,
        })
        if block:
            c['blockId'], c['stationId'] = block, station
        c['legalEvents'] = [{'id': f'le-{cid}-1', 'date': rescue, 'title': 'FIR registered', 'titleHi': 'प्राथमिकी दर्ज',
                             'detail': f"FIR {c['firNo']} (migrated from the earlier CLTS).", 'detailHi': f"प्राथमिकी {c['firNo']} (पुरानी CLTS से स्थानांतरित)।", 'actId': 'clpra'}]
        c['cwc'] = {'inquiryNote': 'Order passed in the earlier CLTS; record migrated.', 'inquiryNoteHi': 'पुरानी CLTS में आदेश पारित; रिकॉर्ड स्थानांतरित।',
                    'sirFileName': f'{legacy}-SIR.pdf', 'placement': 'parent', 'fitPersonName': '', 'orderDate': plus(rescue, 20), 'cardApproved': True}
        c['closure'] = ({'reason': 'reintegrated', 'note': 'Closed in the earlier CLTS.', 'date': plus(rescue, 210), 'byUserId': 'dcpu-gaya'}
                        if status == 'closed' else None)
        c['cciNotes'] = []
        c['reintegration'] = 'Restored to the family.'
        c['reintegrationHi'] = 'परिवार को सौंपा गया।'
        c['compensationStatus'] = 'paid'
        c['prosecutionStage'] = 'convicted' if k == 0 else 'chargesheet'
        out.append((c, legacy))
    return out


def nine_phases(cases):
    """Sets the records to the nine-phase flow: the committee verifies, the card comes with the final order,
    institutions admit the child, and the last visit says whether the child is in school."""
    after = ['ls_verified', 'cwc_ordered', 'rehab_in_progress', 'card_issued', 'monitoring', 'closed']
    for c in cases:
        cwc = c.get('cwc')
        c['locked'] = c['status'] in after
        if c['status'] not in after:
            c['producedOn'] = ''
            c['production'].update(producedBy='', interimOrder='', orderFileName='')
        elif not c.get('producedOn'):
            c['producedOn'] = plus(c['rescueDate'], 1)
        if c['status'] == 'ls_verified' and not c['production']['interimOrder']:
            c['production'].update(producedBy='leo', interimOrder='restored_interim')
        if cwc and c['status'] in after:
            cwc['cardApproved'] = True
            cwc['cardDate'] = cwc.get('cardDate') or cwc['orderDate']
        lives = cwc['placement'] == 'cci' if cwc else c['status'] == 'ls_verified' and c['production']['interimOrder'] == 'cci_interim'
        # Savita Kumari stays unadmitted, so the institution has an admission to record in the demo.
        c['admission'] = {
            'institutionId': f"cci-{c['districtId']}", 'date': plus(c['producedOn'], 1),
            'health': 'Mild anaemia, no injury. Vaccination card checked.', 'nutrition': 'Iron-rich diet, milk daily.',
            'plan': 'Bridge classes, weekly counselling, contact with the family every two weeks.', 'byUserId': '',
        } if lives and c['id'] != 'case-savita' else None
    rani = next(c for c in cases if c['id'] == 'case-rani')
    # The FIR is filed during the demo, on the enforcement track.
    rani.update(firNo='', prosecutionStage='not_started', legalEvents=[e for e in rani['legalEvents'] if 'FIR' not in e['title']])
    sunita = next(c for c in cases if c['id'] == 'case-extra-107')
    sunita['followUps'] = [{
        'id': 'visit-sunita-1', 'date': '2026-11-20', 'kind': 'home', 'livingWith': 'family', 'schooling': 'dropped_out', 'health': 'Well',
        'note': 'She has not gone to school for three weeks. She looks after a younger brother.',
        'noteHi': 'वह तीन सप्ताह से स्कूल नहीं गई है। वह छोटे भाई की देखभाल करती है।', 'nextDate': '2026-12-20', 'byUserId': '',
    }]


def main():
    raw = PATH.read_text(encoding='utf-8')
    cases = [c for c in json.loads(raw) if not c['id'].startswith('case-legacy-')]
    districts = json.loads((HERE / 'src' / 'data' / 'districts.json').read_text(encoding='utf-8'))
    for i, c in enumerate(cases):
        enrich(i, c, districts)
    template = next(c for c in cases if c['id'] == 'case-meera')
    offset = len(cases)
    for k, (c, legacy) in enumerate(legacy_cases(template, districts)):
        enrich(offset + k, c, districts)
        c['profile']['legacyId'] = legacy
        c['profile']['dobAvailable'] = False
        cases.append(c)
    # Repeat rescue: Manoj Paswan, rescued in 2016 (migrated record) and again in 2026.
    manoj = next(c for c in cases if c['id'] == 'case-extra-116')
    manoj['childId'] = manoj['profile']['previousChildId'] = 'BR-CLTS-GAYA-SDR-2016-00061'
    nine_phases(cases)
    PATH.write_text(json.dumps(cases, ensure_ascii=False, indent=2) + ('\n' if raw.endswith('\n') else ''), encoding='utf-8', newline='')
    print(f'{len(cases)} cases written ({offset} enriched, {len(cases) - offset} migrated)')


if __name__ == '__main__':
    main()
