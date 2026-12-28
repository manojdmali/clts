import { useTranslation } from 'react-i18next'
import { storedFile } from '../lib/files.ts'

/** Shows a stored file name, and a download when the demo still holds the file. */
export function FileName({ name }: { name: string }) {
  const { t } = useTranslation()
  const data = storedFile(name)
  if (!name) return null
  if (!data) return <>{name}</>
  return (
    <a className="font-semibold text-brand-800 underline" href={data} download={name}>
      {name}
      <span className="sr-only"> {t('files.download')}</span>
    </a>
  )
}
