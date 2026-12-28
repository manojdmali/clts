import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Field, Notice, ScreenBar, Section, SelectInput, TextArea, TextInput } from '../../components/ui.tsx'
import { BusyForm, useBusySubmit } from '../../components/BusyForm.tsx'
import { useStore } from '../../store/Store.tsx'
import { newCmsId, readCms, restoreCms, saveCms } from '../../lib/cmsStore.ts'
import { todayISO } from '../../lib/format.ts'
import type { CmsData, CmsItem } from '../../store/types.ts'

const KINDS: CmsItem['kind'][] = ['notice', 'news', 'tender']

export function CmsPage() {
  const { t } = useTranslation()
  const { notify } = useStore()
  const { busy, run } = useBusySubmit()
  const [draft, setDraft] = useState<CmsData>(() => readCms())
  const [problem, setProblem] = useState('')

  const setItem = (id: string, patch: Partial<CmsItem>) => {
    setDraft((current) => ({ ...current, items: current.items.map((item) => (item.id === id ? { ...item, ...patch } : item)) }))
    setProblem('')
  }

  function save() {
    if (draft.items.some((item) => !item.title.trim() || !item.titleHi.trim() || !item.body.trim() || !item.bodyHi.trim())) {
      setProblem('cmsAdmin.need')
      notify('cmsAdmin.need', 'danger')
      return
    }
    void run(() => {
      saveCms(draft)
      notify('cmsAdmin.saved', 'ok')
      setProblem('')
    })
  }

  return (
    <BusyForm busy={busy} className="grid gap-4">
      <ScreenBar title={t('nav.cms')} note={t('cmsAdmin.lede')} />
      {problem ? <Notice tone="danger">{t(problem)}</Notice> : null}
      <Section title={t('cmsAdmin.contact')}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('cmsAdmin.address')}>
            <TextInput value={draft.contact.address} onChange={(event) => setDraft({ ...draft, contact: { ...draft.contact, address: event.target.value } })} />
          </Field>
          <Field label={t('cmsAdmin.addressHi')}>
            <TextInput value={draft.contact.addressHi} onChange={(event) => setDraft({ ...draft, contact: { ...draft.contact, addressHi: event.target.value } })} />
          </Field>
          <Field label={t('cmsAdmin.phone')}>
            <TextInput value={draft.contact.phone} onChange={(event) => setDraft({ ...draft, contact: { ...draft.contact, phone: event.target.value } })} />
          </Field>
          <Field label={t('cmsAdmin.email')}>
            <TextInput value={draft.contact.email} onChange={(event) => setDraft({ ...draft, contact: { ...draft.contact, email: event.target.value } })} />
          </Field>
        </div>
      </Section>
      <Section title={t('cmsAdmin.items')}>
        <div className="grid gap-4">
          {draft.items.map((item) => (
            <div key={item.id} className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-2">
              <Field label={t('cmsAdmin.kind')}>
                <SelectInput value={item.kind} onChange={(event) => setItem(item.id, { kind: event.target.value as CmsItem['kind'] })}>
                  {KINDS.map((kind) => (
                    <option key={kind} value={kind}>{t(`cmsAdmin.${kind}`)}</option>
                  ))}
                </SelectInput>
              </Field>
              <Field label={t('cmsAdmin.date')}>
                <TextInput type="date" value={item.date} onChange={(event) => setItem(item.id, { date: event.target.value })} />
              </Field>
              <Field label={t('cmsAdmin.title')}>
                <TextInput value={item.title} onChange={(event) => setItem(item.id, { title: event.target.value })} />
              </Field>
              <Field label={t('cmsAdmin.titleHi')}>
                <TextInput value={item.titleHi} onChange={(event) => setItem(item.id, { titleHi: event.target.value })} />
              </Field>
              <Field label={t('cmsAdmin.body')}>
                <TextArea rows={3} value={item.body} onChange={(event) => setItem(item.id, { body: event.target.value })} />
              </Field>
              <Field label={t('cmsAdmin.bodyHi')}>
                <TextArea rows={3} value={item.bodyHi} onChange={(event) => setItem(item.id, { bodyHi: event.target.value })} />
              </Field>
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() =>
              setDraft({
                ...draft,
                items: [{ id: newCmsId('notice'), date: todayISO(), kind: 'notice', title: '', titleHi: '', body: '', bodyHi: '' }, ...draft.items],
              })
            }
          >
            {t('cmsAdmin.add')}
          </Button>
          <Button disabled={busy} onClick={save}>{t('cmsAdmin.save')}</Button>
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() => {
              void run(() => {
                restoreCms()
                setDraft(readCms())
                notify('cmsAdmin.restored', 'ok')
              })
            }}
          >
            {t('cmsAdmin.restore')}
          </Button>
        </div>
      </Section>
    </BusyForm>
  )
}
