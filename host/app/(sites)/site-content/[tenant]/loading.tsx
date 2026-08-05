export default function TenantLoading() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading site"
      role="status"
      style={{
        minHeight: '100dvh',
        background: 'var(--site-bg, #f7f8f5)',
        padding: 'clamp(5rem, 12vw, 10rem) clamp(1.25rem, 6vw, 5rem)',
      }}
    >
      <div
        style={{
          width: 'min(100%, 42rem)',
          height: 'clamp(2.5rem, 7vw, 5rem)',
          borderRadius: '0.75rem',
          background:
            'color-mix(in srgb, var(--site-text, #1b2421) 9%, transparent)',
        }}
      />
      <div
        style={{
          width: 'min(80%, 28rem)',
          height: '1rem',
          marginTop: '1.5rem',
          borderRadius: '999px',
          background:
            'color-mix(in srgb, var(--site-text, #1b2421) 7%, transparent)',
        }}
      />
    </main>
  )
}
