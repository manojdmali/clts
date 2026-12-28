// Settings: day limits, sign-out time, and a backup file of the records.

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Download, Upload } from 'lucide-react'
import { Modal } from '../../components/Modal.tsx'
import { Button, Field, Notice, ScreenBar, Section, TextInput } from '../../components/ui.tsx'
import { BusyForm, useBusySubmit } from '../../components/BusyForm.tsx'
import { PREVIEW_EVENT } from '../../components/SessionTimeout.tsx'
import { masterEdits, restoreMasterEdits } from '../../data/masterStore.ts'
import { formatDateTime, todayISO } from '../../lib/format.ts'
import { hydrateCase } from '../../store/hydrate.ts'
import { DEFAULT_SETTINGS, SETTING_RANGE } from '../../store/settings.ts'
import { parsePersisted } from '../../store/storage.ts'
import { useStore } from '../../store/Store.tsx'
import type { Persisted, Settings } from '../../store/types.ts'

const STEPS = ['leo', 'cwc', 'departments'] as const
const OTHERS = ['orderMonths', 'visitDays', 'visitDaysLater', 'careNoteDays', 'idleMinutes'] as const
type Draft = Record<(typeof STEPS)[number] | (typeof OTHERS)[number], string>

const toDraft = (settings: Settings): Draft => ({
  ...(Object.fromEntries(OTHERS.map((key) => [key, String(settings[key])])) as Record<(typeof OTHERS)[number], string>),
  ...(Object.fromEntries(STEPS.map((key) => [key, String(settings.stepDays[key])])) as Record<(typeof STEPS)[number], string>),
})
const rangeOf = (key: keyof Draft) => (key === 'cwc' ? SETTING_RANGE.reportDays : key === 'leo' || key === 'departments' ? SETTING_RANGE.stepDays : SETTING_RANGE[key])

export function SettingsPage() {
  const { t } = useTranslation()
  const { settings } = useStore()
  return (
    <div className="grid gap-4">
      <ScreenBar title={t('nav.settings')} note={t('settings.lede')} />
      {/* A restored backup may bring other values: the form then starts again from them. */}
      <LimitsForm key={JSON.stringify(toDraft(settings))} />
      <BackupSection />
      <Section title={t('settings.securityTitle')}>
        <ul className="grid gap-2 text-sm">
          <li>{t('settings.otp')}</li>
          <li>{t('settings.password')}</li>
          <li>{t('settings.hosted')}</li>
          <li>
            <Button variant="secondary" onClick={() => window.dispatchEvent(new Event(PREVIEW_EVENT))}>
              {t('session.preview')}
            </Button>
          </li>
        </ul>
      </Section>
    </div>
  )
}

function LimitsForm() {
  const { t } = useTranslation()
  const { settings, saveSettings } = useStore()
  const { busy, run } = useBusySubmit()
  const [draft, setDraft] = useState<Draft>(() => toDraft(settings))
  const wrong = (key: keyof Draft) => {
    const [min, max] = rangeOf(key)
    const value = Number(draft[key])
    return draft[key] === '' || !Number.isInteger(value) || value < min || value > max ? t('settings.range', { min, max }) : undefined
  }
  const keys = Object.keys(draft) as Array<keyof Draft>
  const saved = toDraft(settings)
  const changed = keys.some((key) => draft[key] !== saved[key])
  const input = (key: keyof Draft, label: string, hint?: string) => (
    <Field key={key} label={label} hint={hint} error={wrong(key)}>
      <TextInput inputMode="numeric" value={draft[key]} onChange={(event) => setDraft({ ...draft, [key]: event.target.value.replace(/\D/g, '') })} />
    </Field>
  )
  const n = (key: keyof Draft) => Number(draft[key])
  return (
    <BusyForm busy={busy} className="grid gap-4">
      <Section title={t('settings.stepsTitle')}>
        <p className="mb-3 text-sm text-slate-700">{t('settings.stepsLede')}</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {input('leo', t('settings.step_leo'))}
          {input('cwc', t('settings.step_cwc'), t('settings.fromProduction', { max: SETTING_RANGE.reportDays[1] }))}
          {input('orderMonths', t('settings.orderMonths'), t('settings.fromProduction', { max: SETTING_RANGE.orderMonths[1] }))}
          {input('departments', t('settings.step_departments'))}
        </div>
      </Section>
      <Section title={t('settings.remindersTitle')}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {input('visitDays', t('settings.visitDays'), t('settings.visitDaysHint'))}
          {input('visitDaysLater', t('settings.visitDaysLater'), t('settings.visitDaysHint'))}
          {input('careNoteDays', t('settings.careNoteDays'))}
          {input('idleMinutes', t('settings.idleMinutes'))}
        </div>
      </Section>
      <div className="flex flex-wrap gap-3">
        <Button
          disabled={busy || !changed || keys.some((key) => wrong(key))}
          onClick={() =>
            void run(() => {
              saveSettings({
                ...settings,
                idleMinutes: n('idleMinutes'),
                orderMonths: n('orderMonths'),
                visitDays: n('visitDays'),
                visitDaysLater: n('visitDaysLater'),
                careNoteDays: n('careNoteDays'),
                stepDays: { leo: n('leo'), cwc: n('cwc'), departments: n('departments') },
              })
            })
          }
        >
          {t('settings.save')}
        </Button>
        <Button variant="secondary" disabled={busy} onClick={() => setDraft(toDraft(DEFAULT_SETTINGS))}>
          {t('settings.defaults')}
        </Button>
      </div>
    </BusyForm>
  )
}

interface Backup {
  madeAt: string
  state: Persisted
  masters: unknown
}

const KIND = 'clts-backup'

/** Reads a backup file; null when it is not one, or when its records cannot be used. */
function readBackup(text: string): Backup | null {
  try {
    const raw = JSON.parse(text) as { kind?: string; madeAt?: string; state?: unknown; masters?: unknown }
    if (raw.kind !== KIND) return null
    const state = parsePersisted(JSON.stringify(raw.state))
    if (!state) return null
    state.cases.forEach((item) => hydrateCase(item))
    return { madeAt: typeof raw.madeAt === 'string' ? raw.madeAt : '', state, masters: raw.masters }
  } catch {
    return null
  }
}

function BackupSection() {
  const { t } = useTranslation()
  const { cases, audit, seenAlerts, fieldQueue, users, settings, locale, logBackup, restoreBackup, notify } = useStore()
  const { busy, run } = useBusySubmit()
  const [found, setFound] = useState<Backup | null>(null)
  const [problem, setProblem] = useState(false)

  function download() {
    const state = {
      version: 1,
      cases,
      audit,
      seenAlerts,
      fieldQueue,
      // Passwords never leave the system.
      users: users.map((item) => ({ ...item, password: '' })),
      settings,
      locale,
      session: null,
    }
    const blob = new Blob([JSON.stringify({ kind: KIND, madeAt: new Date().toISOString(), state, masters: masterEdits() })], { type: 'application/json' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `clts-backup-${todayISO()}.json`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    logBackup()
  }

  return (
    <Section title={t('settings.backupTitle')}>
      <BusyForm busy={busy}>
      <div className="grid gap-3 text-sm">
        <p>{t('settings.backupLede')}</p>
        <p className="font-semibold">{settings.lastBackupAt ? t('settings.lastBackup', { date: formatDateTime(settings.lastBackupAt, locale) }) : t('settings.noBackup')}</p>
        {problem ? <Notice tone="danger">{t('settings.badFile')}</Notice> : null}
        <div className="flex flex-wrap gap-3">
          <Button onClick={download}>
            <span className="inline-flex items-center gap-2"><Download aria-hidden size={16} /> {t('settings.download')}</span>
          </Button>
          <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 border border-ink bg-white px-4 text-sm font-semibold focus-within:outline focus-within:outline-2 hover:bg-slate-50">
            <Upload aria-hidden size={16} /> {t('settings.restore')}
            <input
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (!file) return
                void file.text().then((text) => {
                  const backup = readBackup(text)
                  setProblem(!backup)
                  if (!backup) notify('settings.badFile', 'danger')
                  setFound(backup)
                })
              }}
            />
          </label>
        </div>
      </div>
      </BusyForm>
      <Modal
        open={Boolean(found)}
        onClose={() => setFound(null)}
        size="sm"
        title={t('settings.restoreTitle')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFound(null)}>{t('common.cancel')}</Button>
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => {
                if (!found) return
                void run(() => {
                  // The lists first: the records are checked against the schemes in force.
                  restoreMasterEdits(found.masters)
                  restoreBackup(found.state)
                  setFound(null)
                })
              }}
            >
              {t('settings.restoreYes')}
            </Button>
          </>
        }
      >
        {found ? (
          <div className="grid gap-3 text-sm">
            <p>{t('settings.restoreBody', { date: formatDateTime(found.madeAt, locale), cases: found.state.cases.length, users: found.state.users.length, now: cases.length })}</p>
            <Notice tone="warn">{t('settings.restoreWarn')}</Notice>
          </div>
        ) : null}
      </Modal>
    </Section>
  )
}
