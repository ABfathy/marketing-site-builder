import { useEffect, useState } from 'react'
import AtelierTheme from '../figma-design/src/App.tsx'
import MeridianTheme from '../figma-design/src/Concept2.tsx'
import SignalTheme from './themes/SignalTheme'
import ThemeSwitcher from './components/ThemeSwitcher'
import { getThemeFromPath, themes } from './data/themeRoutes'

const themeRegistry = {
  atelier: AtelierTheme,
  meridian: MeridianTheme,
  signal: SignalTheme,
}

const App = () => {
  const [activeTheme, setActiveTheme] = useState(() => getThemeFromPath())
  const ActiveTheme = themeRegistry[activeTheme]

  useEffect(() => {
    const handlePopState = () => setActiveTheme(getThemeFromPath())

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  const changeTheme = (themeId) => {
    const selectedTheme = themes.find((theme) => theme.id === themeId)
    if (!selectedTheme) return

    if (window.location.pathname !== selectedTheme.path) {
      window.history.pushState({}, '', selectedTheme.path)
    }

    setActiveTheme(themeId)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className={`app-theme app-theme--${activeTheme}`}>
      <ActiveTheme />
      <ThemeSwitcher activeTheme={activeTheme} onChange={changeTheme} />
    </div>
  )
}

export default App
