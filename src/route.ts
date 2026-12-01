import { useEffect, useState } from 'react'

// Hash routes (#/diary) so GitHub Pages never needs a server-side rewrite.
export const tabs = ['diary', 'trends', 'body', 'settings'] as const
export type Tab = (typeof tabs)[number]
export type Route = Tab | 'styleguide' | 'targets' | 'about'

function parse(hash: string): Route {
  const name = hash.replace(/^#\/?/, '')
  return name === 'styleguide' || name === 'targets' || name === 'about' || (tabs as readonly string[]).includes(name) ? (name as Route) : 'diary'
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parse(location.hash))
  useEffect(() => {
    const onChange = () => setRoute(parse(location.hash))
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}
