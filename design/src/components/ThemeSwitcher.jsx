import { themes } from '../data/themeRoutes'

const ThemeSwitcher = ({ activeTheme, onChange }) => {
  return (
    <aside className="theme-switcher" aria-label="Demo theme selector">
      <span className="theme-switcher__label">Demo themes</span>
      <div className="theme-switcher__options">
        {themes.map((theme) => (
          <a
            key={theme.id}
            className={`theme-switcher__option ${activeTheme === theme.id ? 'is-active' : ''}`}
            href={theme.path}
            aria-current={activeTheme === theme.id ? 'page' : undefined}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              onChange(theme.id)
            }}
          >
            <span className="theme-switcher__dot" style={{ backgroundColor: theme.accent }} aria-hidden="true" />
            {theme.label}
          </a>
        ))}
      </div>
    </aside>
  )
}

export default ThemeSwitcher
