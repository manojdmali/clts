// Child identity card: a wallet-size card (85.6 × 54 mm, like Aadhaar or PAN) with a front and a back.
// Text is bilingual (Hindi first, then English) whatever the screen language, as on national ID cards.
// Sizes use container units, so the card scales on screen and prints at its true size.

import { useTranslation } from 'react-i18next'
import { QRCodeSVG } from 'qrcode.react'
import { LOGO_SRC } from '../../components/Brand.tsx'
import { blockById, districtById } from '../../data/masters.ts'
import { publicUrl } from '../../lib/publicUrl.ts'
import type { ChildCase } from '../../store/types.ts'

function dmy(iso: string) {
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso)) return ''
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}

/** Groups the child ID for reading aloud, e.g. "BR-CLTS 2026 00041". */
function spaced(childId: string) {
  return childId.replace(/^(BR-CLTS)-(\d{4})-(\d+)$/, '$1  $2  $3')
}

/** Date the child turns 18: the card is valid until then. */
function validTill(childCase: ChildCase) {
  if (childCase.dob) {
    const [y, m, d] = childCase.dob.split('-').map(Number)
    return dmy(`${y + 18}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`)
  }
  const year = Number(childCase.rescueDate.slice(0, 4)) + (18 - childCase.age)
  return `31/12/${year}`
}

export interface IdCardProps {
  childCase: ChildCase
  photo: string
  demoPhoto: boolean
  verifyUrl: string
  issued: boolean
}

const shell = '@container relative flex w-full flex-col overflow-hidden rounded-[3.2cqw] bg-white text-[#1b1b1b] shadow-[0_10px_30px_-10px_rgba(16,36,63,.45)] ring-1 ring-black/10 aspect-[85.6/54] print:rounded-[3mm] print:shadow-none'

function Tricolour() {
  return (
    <div className="absolute inset-x-0 top-0 flex h-[1.6cqw]" aria-hidden="true">
      <span className="flex-1 bg-[#ff9933]" />
      <span className="flex-1 bg-white" />
      <span className="flex-1 bg-[#138808]" />
    </div>
  )
}

function Header({ compact = false }: { compact?: boolean }) {
  const hi = useTranslation().i18n.getFixedT('hi')
  const en = useTranslation().i18n.getFixedT('en')
  return (
    <div className={`relative flex items-center gap-[2cqw] border-b-[0.4cqw] border-[#138808]/70 px-[3cqw] ${compact ? 'pt-[2.6cqw] pb-[1.2cqw]' : 'pt-[2.8cqw] pb-[1.6cqw]'}`}>
      <img src={LOGO_SRC} alt="" className="h-[8cqw] w-auto shrink-0 object-contain" />
      <div className="min-w-0 flex-1 text-center leading-tight">
        <p className="text-[3.4cqw] font-bold text-[#0b3d91]">{hi('idcard.gov')}</p>
        <p className="text-[2.5cqw] font-bold uppercase tracking-[.08em] text-[#0b3d91]">{en('idcard.gov')}</p>
      </div>
      <div className="shrink-0 text-right leading-tight">
        <p className="text-[2.6cqw] font-bold text-[#b42318]">{hi('idcard.title')}</p>
        <p className="text-[2cqw] font-bold uppercase text-[#b42318]">{en('idcard.title')}</p>
      </div>
    </div>
  )
}

function Watermark({ issued }: { issued: boolean }) {
  const en = useTranslation().i18n.getFixedT('en')
  return (
    <>
      <img src={publicUrl('/brand/clts-mark.svg')} alt="" aria-hidden="true" className="pointer-events-none absolute right-[18cqw] top-[24cqw] h-[30cqw] w-[30cqw] opacity-[.06]" />
      {issued ? null : (
        <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-[7cqw] font-black uppercase tracking-[.2em] text-red-600/15 [transform:rotate(-18deg)]" aria-hidden="true">
          {en('idcard.specimen')}
        </p>
      )}
    </>
  )
}

export function IdCardFront({ childCase, photo, demoPhoto, issued }: IdCardProps) {
  const hi = useTranslation().i18n.getFixedT('hi')
  const en = useTranslation().i18n.getFixedT('en')
  const row = (labelHi: string, labelEn: string, value: string) => (
    <p className="leading-[1.15]">
      <span className="text-[2.1cqw] text-slate-600">
        {labelHi} / {labelEn}:
      </span>{' '}
      <span className="text-[2.7cqw] font-bold">{value}</span>
    </p>
  )
  return (
    <article className={`${shell} bg-[linear-gradient(160deg,#fffaf0_0%,#ffffff_45%,#f1f8f1_100%)]`} aria-label={en('idcard.front')}>
      <Tricolour />
      <Header />
      <Watermark issued={issued} />
      <div className="relative grid min-h-0 flex-1 grid-cols-[20cqw_minmax(0,1fr)] gap-[3cqw] overflow-hidden px-[3.5cqw] pt-[1.8cqw]">
        <figure className="relative">
          <img src={photo} alt="" className="aspect-[3.5/4.5] w-full rounded-[1cqw] border-[0.4cqw] border-[#0b3d91]/30 object-cover" />
          {demoPhoto ? <figcaption className="absolute inset-x-0 bottom-0 bg-black/55 py-[0.4cqw] text-center text-[1.6cqw] font-semibold text-white">{en('idcard.demoPhoto')}</figcaption> : null}
        </figure>
        <div className="grid min-w-0 content-start gap-[0.6cqw]">
          <div className="leading-tight">
            <p className="truncate text-[3.7cqw] font-bold leading-[1.1]">{childCase.nameHi || childCase.name}</p>
            <p className="truncate text-[3.3cqw] font-bold uppercase leading-[1.15] tracking-[.02em]">{childCase.name}</p>
          </div>
          {childCase.dob
            ? row(hi('idcard.dob'), en('idcard.dob'), dmy(childCase.dob))
            : row(hi('idcard.age'), en('idcard.age'), `${childCase.age} ${hi('idcard.years')} / ${childCase.age} ${en('idcard.years')}`)}
          {row(hi('idcard.gender'), en('idcard.gender'), `${hi(`gender.${childCase.gender}`)} / ${en(`gender.${childCase.gender}`).toUpperCase()}`)}
          {childCase.profile.fatherName || childCase.guardianName
            ? row(hi('idcard.parent'), en('idcard.parent'), childCase.profile.fatherName || childCase.guardianName)
            : null}
          {row(hi('idcard.district'), en('idcard.district'), districtById(childCase.districtId)?.name ?? childCase.districtId)}
        </div>
      </div>
      <div className="relative pb-[0.8cqw] text-center">
        <p className="text-[1.9cqw] font-semibold leading-tight text-slate-600">
          {hi('idcard.number')} / {en('idcard.number')}
        </p>
        <p className="font-mono text-[4.8cqw] font-black leading-[1.1] tracking-[.08em] text-[#10243f]">{spaced(childCase.childId)}</p>
      </div>
      <p className="relative border-t-[0.5cqw] border-[#b42318] bg-white py-[1cqw] text-center text-[2.4cqw] font-bold text-[#b42318]">
        {hi('idcard.motto')} · {en('idcard.motto')}
      </p>
    </article>
  )
}

export function IdCardBack({ childCase, verifyUrl, issued }: IdCardProps) {
  const hi = useTranslation().i18n.getFixedT('hi')
  const en = useTranslation().i18n.getFixedT('en')
  const district = districtById(childCase.districtId)
  const block = blockById(childCase.blockId)
  const issuedOn = childCase.cwc?.cardDate || childCase.cwc?.orderDate || ''
  const addressParts = [
    childCase.profile.village,
    childCase.profile.panchayat && `${en('idcard.panchayat')} ${childCase.profile.panchayat}`,
    block?.name,
    childCase.profile.homeDistrict || district?.name,
    childCase.profile.homeState || 'Bihar',
    childCase.profile.pincode && `PIN ${childCase.profile.pincode}`,
  ].filter(Boolean)
  return (
    <article className={`${shell} bg-[linear-gradient(200deg,#f6f9ff_0%,#ffffff_55%,#fffaf0_100%)]`} aria-label={en('idcard.back')}>
      <Tricolour />
      <Header compact />
      <Watermark issued={issued} />
      <div className="relative grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_23cqw] gap-[3cqw] overflow-hidden px-[3.5cqw] pt-[2cqw]">
        <div className="grid min-w-0 content-start gap-[1cqw]">
          <div>
            <p className="text-[2.2cqw] font-semibold text-slate-600">
              {hi('idcard.address')} / {en('idcard.address')}:
            </p>
            {childCase.guardianName ? (
              <p className="text-[2.6cqw] font-bold leading-snug">
                C/O {childCase.guardianName}
              </p>
            ) : null}
            <p className="text-[2.6cqw] leading-snug">{addressParts.join(', ') || district?.name}</p>
          </div>
          <div className="grid grid-cols-2 gap-[2cqw]">
            <div>
              <p className="text-[2cqw] text-slate-600">{hi('idcard.issued')} / {en('idcard.issued')}</p>
              <p className="text-[2.7cqw] font-bold">{issued && issuedOn ? dmy(issuedOn) : '—'}</p>
            </div>
            <div>
              <p className="text-[2cqw] text-slate-600">{hi('idcard.valid')} / {en('idcard.valid')}</p>
              <p className="text-[2.7cqw] font-bold">{validTill(childCase)}</p>
            </div>
          </div>
          <p className="text-[1.9cqw] leading-snug text-slate-700">{en('idcard.use')}</p>
        </div>
        <div className="flex flex-col items-center">
          <div className="rounded-[1cqw] bg-white p-[1.2cqw] ring-1 ring-slate-300">
            <QRCodeSVG value={verifyUrl} size={256} marginSize={0} title={childCase.childId} style={{ width: '18cqw', height: '18cqw' }} />
          </div>
          <p className="mt-[0.6cqw] text-center text-[1.7cqw] leading-tight text-slate-600">{en('idcard.scan')}</p>
        </div>
      </div>
      <div className="relative flex items-end justify-between gap-[3cqw] px-[3.5cqw] pb-[1.2cqw]">
        <div className="flex gap-[1.5cqw]">
          {[
            ['1098', en('idcard.childline')],
            ['112', en('idcard.emergency')],
          ].map(([number, label]) => (
            <span key={number} className="rounded-[1cqw] bg-[#0b3d91] px-[1.6cqw] py-[0.6cqw] text-white">
              <span className="block text-[3.2cqw] font-black leading-none">{number}</span>
              <span className="block text-[1.6cqw] leading-tight">{label}</span>
            </span>
          ))}
        </div>
        <div className="text-right">
          <p className="font-[cursive] text-[3cqw] italic leading-none text-[#0b3d91]/70">{issued ? 'DCPU' : ''}</p>
          <p className="mt-[0.4cqw] border-t-[0.25cqw] border-slate-400 pt-[0.3cqw] text-[1.8cqw] leading-tight text-slate-600">
            {en('idcard.authority', { district: district?.name ?? '' })}
          </p>
        </div>
      </div>
      <p className="relative flex justify-between bg-[#0b3d91] px-[3.5cqw] py-[1cqw] text-[2.2cqw] font-semibold text-white">
        <span>{en('idcard.footer')}</span>
        <span className="font-mono">{childCase.childId}</span>
      </p>
    </article>
  )
}
