export const themes = [
  { id: 'atelier', label: 'Atelier', path: '/atelier', accent: '#B85C38' },
  { id: 'meridian', label: 'Meridian', path: '/meridian', accent: '#F0A500' },
  { id: 'signal', label: 'Signal', path: '/signal', accent: '#D8F36A' },
]

export const getThemeFromPath = (pathname = window.location.pathname) => {
  const route = pathname.replace(/^\/+|\/+$/g, '').split('/')[0]
  return themes.some((theme) => theme.id === route) ? route : 'signal'
}
