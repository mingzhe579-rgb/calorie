import { useEffect, useState } from 'react'

// Hash routes (#/diary) so GitHub Pages never needs a server-side rewrite.
export const tabs = ['diary', 'trends', 'body', 'settings'] as const
export type Tab = (typeof tabs)[number]
export type Route = Tab | 'styleguide' | 'targets' | 'about' | 'week'

function parse(hash: string): Route {
  const name = hash.replace(/^#\/?/, '')
  if (/^week\/\d{4}-\d{2}-\d{2}$/.test(name)) return 'week'
  return name === 'styleguide' || name === 'targets' || name === 'about' || (tabs as readonly string[]).includes(name) ? (name as Route) : 'diary'
}

export function useRoute(): Route {
  // Keep the whole hash, so moving between two weeks (#/week/…) re-renders too.
  const [hash, setHash] = useState(() => location.hash)
  useEffect(() => {
    const onChange = () => setHash(location.hash)
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return parse(hash)
}

/** The week a '#/week/YYYY-MM-DD' route points at (its Monday). */
export const weekParam = () => location.hash.replace(/^#\/?week\//, '')
