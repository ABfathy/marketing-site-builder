import React, { useState } from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import Concept2 from './Concept2'
import './index.css'

function Root() {
  const [page, setPage] = useState<'c1' | 'c2'>(() =>
    window.location.hash === '#concept2' ? 'c2' : 'c1'
  )

  const go = (p: 'c1' | 'c2') => {
    window.location.hash = p === 'c2' ? 'concept2' : ''
    window.scrollTo(0, 0)
    setPage(p)
  }

  return (
    <>
      {page === 'c1' ? <App /> : <Concept2 />}

      {/* Floating page switcher */}
      <div style={{
        position: 'fixed', bottom: 28, left: '50%', transform: 'translateX(-50%)',
        zIndex: 9999, display: 'flex', gap: 3,
        background: 'rgba(8,10,18,0.88)', backdropFilter: 'blur(14px)',
        borderRadius: 999, padding: 4,
        border: '1px solid rgba(255,255,255,0.08)',
        boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
      }}>
        <button
          onClick={() => go('c1')}
          style={{
            fontFamily: "'DM Sans', system-ui, sans-serif",
            padding: '8px 22px', borderRadius: 999,
            fontSize: 12, fontWeight: 600, border: 'none', cursor: 'pointer',
            transition: 'all 0.22s ease',
            background: page === 'c1' ? '#F5F1EB' : 'transparent',
            color: page === 'c1' ? '#18140E' : 'rgba(255,255,255,0.42)',
          }}
        >
          Atelier
        </button>
        <button
          onClick={() => go('c2')}
          style={{
            fontFamily: "'Outfit', system-ui, sans-serif",
            padding: '8px 22px', borderRadius: 999,
            fontSize: 12, fontWeight: 600, border: 'none', cursor: 'pointer',
            transition: 'all 0.22s ease',
            background: page === 'c2' ? '#F0A500' : 'transparent',
            color: page === 'c2' ? '#0C0F18' : 'rgba(255,255,255,0.42)',
          }}
        >
          Meridian
        </button>
      </div>
    </>
  )
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>
)
