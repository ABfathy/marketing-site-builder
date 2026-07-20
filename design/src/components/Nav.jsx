import { useState } from 'react'
import { themeData } from '../data/themeData'

const Nav = () => {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <nav className="signal-nav" aria-label="Primary navigation">
      <div className="signal-nav__inner">
        <a href="#top" className="signal-brand" aria-label="Signal home">
          <span className="signal-brand__dot" aria-hidden="true" />
          {themeData.brand}
        </a>
        <div className="signal-nav__links">
          {themeData.nav.map((item, index) => (
            <a key={item} href={['#stories', '#signals', '#field-notes', '#people'][index]}>{item}</a>
          ))}
        </div>
        <a className="signal-nav__action pill-link" href="#subscribe">Get the brief <span aria-hidden="true">↗</span></a>
        <button className="nav-menu" type="button" onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen} aria-label={menuOpen ? 'Close menu' : 'Open menu'}>{menuOpen ? '×' : '☰'}</button>
        {menuOpen && (
          <div className="signal-nav__mobile-menu">
            {themeData.nav.map((item, index) => (
              <a key={item} href={['#stories', '#signals', '#field-notes', '#people'][index]} onClick={() => setMenuOpen(false)}>{item}<span aria-hidden="true">↗</span></a>
            ))}
            <a href="#subscribe" onClick={() => setMenuOpen(false)}>Get the brief <span aria-hidden="true">↗</span></a>
          </div>
        )}
      </div>
    </nav>
  )
}

export default Nav
