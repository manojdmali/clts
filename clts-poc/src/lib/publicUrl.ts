/** Public file path that follows the site base (`/` locally, `/clts/` on the hosted build). */
export function publicUrl(path: string) {
  const base = import.meta.env.BASE_URL
  return `${base}${path.replace(/^\//, '')}`
}
