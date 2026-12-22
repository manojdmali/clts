// The demo accounts in a drop-down list: the officers of one child's journey in the order they act, then the others.

import { useTranslation } from 'react-i18next'
import { districtLabel } from './caseUi.tsx'
import { switchAccounts } from '../lib/demo.ts'
import { pickText } from '../lib/format.ts'
import { useStore } from '../store/Store.tsx'

export function OfficerOptions() {
  const { t } = useTranslation()
  const { user, users, locale } = useStore()
  const { journey, others } = switchAccounts(users, user)
  return [
    { key: 'journey', officers: journey },
    { key: 'others', officers: others },
  ].map((group) => (
    <optgroup key={group.key} label={t(`login.${group.key}`)}>
      {group.officers.map((item) => (
        <option key={item.id} value={item.id}>
          {pickText(locale, item.name, item.nameHi)} · {t(`roles.${item.role}`)}{group.key === 'others' && item.districtId ? ` · ${districtLabel(item.districtId, locale)}` : ''}
        </option>
      ))}
    </optgroup>
  ))
}
