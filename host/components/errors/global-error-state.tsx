'use client'

export function GlobalErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          background: '#10131a',
          color: '#f5f7fb',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <main
          style={{
            display: 'grid',
            minHeight: '100vh',
            placeItems: 'center',
            padding: '24px',
            textAlign: 'center',
          }}
        >
          <section
            style={{
              width: 'min(100%, 520px)',
              padding: '40px 28px',
              border: '1px solid #303846',
              borderRadius: '24px',
              background: '#171c25',
            }}
            role="alert"
          >
            <p
              style={{
                margin: 0,
                color: '#a7b4c7',
                fontSize: '12px',
                fontWeight: 700,
                letterSpacing: '.18em',
                textTransform: 'uppercase',
              }}
            >
              Marketing workspace
            </p>
            <h1
              style={{ margin: '14px 0 0', fontSize: '30px', lineHeight: 1.1 }}
            >
              We couldn’t load this page.
            </h1>
            <p
              style={{
                margin: '14px auto 0',
                maxWidth: '380px',
                color: '#b8c1d0',
                fontSize: '15px',
                lineHeight: 1.6,
              }}
            >
              Something went wrong while loading the app. Try again.
            </p>
            <button
              type="button"
              onClick={onRetry}
              style={{
                marginTop: '28px',
                minHeight: '44px',
                padding: '0 18px',
                border: 0,
                borderRadius: '12px',
                background: '#d9ff55',
                color: '#12160d',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Try again
            </button>
          </section>
        </main>
      </body>
    </html>
  )
}
