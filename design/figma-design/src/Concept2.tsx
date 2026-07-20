import { useState, useEffect } from 'react'

// ─── Tokens ───────────────────────────────────────────────────────────────────
const T = {
  bg:      '#0C0F18',
  surface: '#121520',
  card:    '#181C2A',
  cardHov: '#1E2234',
  text:    '#E6E9F4',
  sub:     '#8A90A8',
  muted:   '#454B63',
  amber:   '#F0A500',
  amberDim:'rgba(240,165,0,0.12)',
  blue:    '#4F7CFF',
  border:  '#1C2036',
  divide:  '#1A1E30',
  fDisplay:"'Outfit', system-ui, sans-serif",
  fBody:   "'Inter', system-ui, sans-serif",
}

// ─── Data ────────────────────────────────────────────────────────────────────

const SLIDES = [
  {
    id: 1, num: '01', tag: 'Intelligence',
    title: 'The Coming Decade of Decentralised Infrastructure',
    description: 'How distributed systems are quietly reshaping the ownership of global supply chains — and who stands to gain.',
    image: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=900&h=700&fit=crop&auto=format',
  },
  {
    id: 2, num: '02', tag: 'Markets',
    title: 'Capital Flows in a Multipolar World',
    description: 'Investment patterns are fragmenting along geopolitical lines. Our analysts map the new terrain.',
    image: 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=900&h=700&fit=crop&auto=format',
  },
  {
    id: 3, num: '03', tag: 'Climate',
    title: 'The Transition Economy and Its Hidden Costs',
    description: 'Green infrastructure promises are running into material realities. A ground-level investigation.',
    image: 'https://images.unsplash.com/photo-1466611653911-95081537e5b7?w=900&h=700&fit=crop&auto=format',
  },
]

const CARDS = [
  {
    id: 1, tag: 'Analysis',
    title: 'Sovereign Wealth Funds Pivot to Hard Assets',
    excerpt: 'After a decade of equity growth, the world\'s largest state funds are quietly accumulating land, infrastructure, and commodities.',
    image: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=600&h=360&fit=crop&auto=format',
    author: 'Marcus Osei', date: 'Jul 13, 2026',
  },
  {
    id: 2, tag: 'Geopolitics',
    title: 'The New Scramble for Deep-Sea Minerals',
    excerpt: 'Critical mineral deposits on the ocean floor are triggering a race between states and private consortia.',
    image: 'https://images.unsplash.com/photo-1518020382113-a7e8fc38eac9?w=600&h=360&fit=crop&auto=format',
    author: 'Yuki Tanaka', date: 'Jul 11, 2026',
  },
  {
    id: 3, tag: 'Technology',
    title: 'AI in the Intelligence Cycle: Promise and Limit',
    excerpt: 'Automation is transforming how nations gather and process intelligence — but human judgment remains the scarce resource.',
    image: 'https://images.unsplash.com/photo-1677442135703-1787eea5ce01?w=600&h=360&fit=crop&auto=format',
    author: 'Priya Chandran', date: 'Jul 9, 2026',
  },
]

const PEOPLE = [
  { id: 1, name: 'Marcus Osei', role: 'Finance & Capital Markets', bio: 'Covers sovereign wealth, commodity markets, and institutional capital flows from London.', image: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=160&h=160&fit=crop&auto=format' },
  { id: 2, name: 'Yuki Tanaka', role: 'Geopolitics Correspondent', bio: 'Based in Tokyo. Reports on Indo-Pacific strategy, trade corridors, and East Asian security.', image: 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=160&h=160&fit=crop&auto=format' },
  { id: 3, name: 'Priya Chandran', role: 'Technology & Strategy', bio: 'Former intelligence analyst. Covers dual-use technology, AI governance, and cyber geopolitics.', image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=160&h=160&fit=crop&auto=format' },
  { id: 4, name: 'Rafael Moreno', role: 'Latin America Bureau', bio: 'Tracks political economy and resource nationalism across South and Central America from Bogotá.', image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=160&h=160&fit=crop&auto=format' },
  { id: 5, name: 'Hanne Bergström', role: 'Energy & Climate', bio: 'Energy transition analyst and former policy advisor. Writes from Brussels and Oslo.', image: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=160&h=160&fit=crop&auto=format' },
  { id: 6, name: 'Daniel Achebe', role: 'Africa & Development', bio: 'Reports on development finance, extractive industries, and governance across sub-Saharan Africa.', image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=160&h=160&fit=crop&auto=format' },
]

const MAGAZINE = [
  { num: '01', tag: 'Deep Dive', title: 'The Port as Geopolitical Instrument', excerpt: 'How control of maritime chokepoints has become a primary tool of statecraft in the 21st century.', date: 'Jul 12, 2026', image: 'https://images.unsplash.com/photo-1494412574643-ff11b0a5c1c3?w=200&h=130&fit=crop&auto=format' },
  { num: '02', tag: 'Report', title: 'Carbon Credits and the Accounting Problem', excerpt: 'Voluntary carbon markets are collapsing under scrutiny. What replaces them, and who pays the price?', date: 'Jul 10, 2026', image: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=200&h=130&fit=crop&auto=format' },
  { num: '03', tag: 'Interview', title: '"Water Will Define the Next 50 Years"', excerpt: 'Hydrologist Dr. Fatima Al-Rashid on freshwater scarcity and transboundary conflict.', date: 'Jul 7, 2026', image: 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=200&h=130&fit=crop&auto=format' },
  { num: '04', tag: 'Analysis', title: 'The Semiconductor Map After Decoupling', excerpt: 'Three years after the first major export controls, a new industrial geography is taking shape.', date: 'Jul 4, 2026', image: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=200&h=130&fit=crop&auto=format' },
]

const EVENTS = [
  { id: 1, day: '21', month: 'JUL', title: 'Meridian Summit: Energy Transition', location: 'Oslo, Norway', type: 'Summit' },
  { id: 2, day: '28', month: 'JUL', title: 'Briefing: Indo-Pacific Trade Routes', location: 'Singapore', type: 'Briefing' },
  { id: 3, day: '05', month: 'AUG', title: 'Round Table: Sovereign AI Policy', location: 'Brussels, EU', type: 'Round Table' },
  { id: 4, day: '19', month: 'AUG', title: "Forum: Africa's Infrastructure Decade", location: 'Nairobi, Kenya', type: 'Forum' },
]

const LIST_ITEMS = [
  { num: '01', title: 'Mapping the New Non-Aligned Movement', date: 'Jul 13, 2026' },
  { num: '02', title: 'Digital Yuan: Three Years of Quiet Expansion', date: 'Jul 11, 2026' },
  { num: '03', title: 'Who Controls the Arctic Shipping Lane?', date: 'Jul 8, 2026' },
  { num: '04', title: 'The Privatisation of Space Surveillance', date: 'Jul 5, 2026' },
  { num: '05', title: 'Rare Earths and the Myth of Diversification', date: 'Jul 2, 2026' },
]

const FAQS = [
  { id: 1, q: 'Who is Meridian written for?', a: 'Meridian is for professionals — investors, policy practitioners, strategists, and senior executives — who need rigorous, forward-looking analysis of the forces shaping global affairs. We write for informed readers, not generalists.' },
  { id: 2, q: 'How often is content published?', a: 'We publish five to seven pieces per week, with a flagship weekly briefing every Monday morning. Subscribers also receive curated market digests and access to our archive of more than 3,000 reports.' },
  { id: 3, q: 'What subscription tiers are available?', a: 'We offer an Individual tier, a Team tier (up to 15 users with shared briefing tools), and an Enterprise tier with API access, custom research requests, and onboarding for large organisations.' },
  { id: 4, q: 'Do you offer trial access?', a: 'Yes. New subscribers can access a 14-day free trial of our Individual tier, including full archive access and the weekly briefing. No credit card required to begin.' },
]

// ─── Shared helpers ───────────────────────────────────────────────────────────

function Tag({ label }: { label: string }) {
  return (
    <span style={{
      display: 'inline-block',
      fontSize: 10, fontWeight: 600, letterSpacing: '0.14em',
      textTransform: 'uppercase', color: T.amber,
      fontFamily: T.fBody,
    }}>{label}</span>
  )
}

// ─── Nav ─────────────────────────────────────────────────────────────────────

function Nav() {
  return (
    <nav style={{
      position: 'fixed', top: 0, left: 0, right: 0, zIndex: 50,
      backgroundColor: 'rgba(12,15,24,0.94)',
      backdropFilter: 'blur(12px)',
      borderBottom: `1px solid ${T.border}`,
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '0 40px', height: 64,
    }}>
      {/* amber top accent line */}
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 2, background: T.amber }} />

      <div style={{ display: 'flex', alignItems: 'center', gap: 32 }}>
        <span style={{ fontFamily: T.fDisplay, fontWeight: 700, fontSize: 20, color: T.text, letterSpacing: '-0.02em' }}>
          Meridian
        </span>
        <div style={{ display: 'flex', gap: 28, fontFamily: T.fBody, fontSize: 13, fontWeight: 500 }}>
          {['Intelligence', 'Markets', 'Climate', 'Events'].map(l => (
            <a key={l} href="#" style={{ color: T.sub, textDecoration: 'none', transition: 'color 0.2s' }}
              onMouseEnter={e => (e.currentTarget.style.color = T.text)}
              onMouseLeave={e => (e.currentTarget.style.color = T.sub)}
            >{l}</a>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <a href="#" style={{ fontFamily: T.fBody, fontSize: 13, fontWeight: 500, color: T.sub, textDecoration: 'none' }}>
          Sign in
        </a>
        <button style={{
          fontFamily: T.fBody, fontSize: 13, fontWeight: 600,
          background: T.amber, color: T.bg,
          border: 'none', borderRadius: 4, padding: '8px 18px', cursor: 'pointer',
          letterSpacing: '0.02em',
        }}>
          Subscribe
        </button>
      </div>
    </nav>
  )
}

// ─── Highlights ───────────────────────────────────────────────────────────────

function Highlights() {
  const [idx, setIdx] = useState(0)
  const slide = SLIDES[idx]

  useEffect(() => {
    const id = setInterval(() => setIdx(i => (i + 1) % SLIDES.length), 7000)
    return () => clearInterval(id)
  }, [])

  return (
    <section style={{
      display: 'grid', gridTemplateColumns: '1fr 1fr',
      height: '100svh', minHeight: 580,
      backgroundColor: T.surface,
    }}>
      {/* Left — text panel */}
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '80px 64px', overflow: 'hidden' }}>
        {/* Ghost number */}
        <span style={{
          position: 'absolute', top: '50%', left: 40,
          transform: 'translateY(-55%)',
          fontFamily: T.fDisplay, fontWeight: 800,
          fontSize: 'clamp(10rem, 18vw, 18rem)',
          color: 'rgba(240,165,0,0.05)',
          lineHeight: 1, userSelect: 'none', pointerEvents: 'none',
          letterSpacing: '-0.05em',
        }}>{slide.num}</span>

        <div key={idx} style={{ position: 'relative', animation: 'c2FadeUp 0.55s ease forwards' }}>
          <Tag label={slide.tag} />
          <div style={{ marginTop: 20 }}>
            <h1 style={{
              fontFamily: T.fDisplay, fontWeight: 700, color: T.text,
              fontSize: 'clamp(1.9rem, 3.2vw, 3rem)',
              lineHeight: 1.1, letterSpacing: '-0.02em',
              marginBottom: 20, maxWidth: 480,
            }}>
              {slide.title}
            </h1>
            <p style={{ fontFamily: T.fBody, fontSize: 15, color: T.sub, lineHeight: 1.7, maxWidth: 400, marginBottom: 32 }}>
              {slide.description}
            </p>
          </div>

          <a href="#" style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            fontFamily: T.fBody, fontSize: 13, fontWeight: 600,
            color: T.amber, textDecoration: 'none',
            borderBottom: `1px solid ${T.amber}`, paddingBottom: 2,
          }}>
            Read the full report →
          </a>

          {/* Slide controls */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 48 }}>
            <button
              onClick={() => setIdx(i => (i - 1 + SLIDES.length) % SLIDES.length)}
              style={{ background: 'none', border: `1px solid ${T.border}`, borderRadius: 2, width: 36, height: 36, cursor: 'pointer', color: T.sub, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}
            >←</button>
            <div style={{ display: 'flex', gap: 8 }}>
              {SLIDES.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setIdx(i)}
                  style={{
                    background: i === idx ? T.amber : T.border,
                    border: 'none', borderRadius: 2, cursor: 'pointer',
                    height: 3, width: i === idx ? 28 : 10,
                    transition: 'all 0.35s ease',
                  }}
                />
              ))}
            </div>
            <button
              onClick={() => setIdx(i => (i + 1) % SLIDES.length)}
              style={{ background: 'none', border: `1px solid ${T.border}`, borderRadius: 2, width: 36, height: 36, cursor: 'pointer', color: T.sub, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}
            >→</button>
          </div>
        </div>
      </div>

      {/* Right — image */}
      <div style={{ position: 'relative', overflow: 'hidden', backgroundColor: T.card }}>
        {SLIDES.map((s, i) => (
          <img
            key={s.id}
            src={s.image}
            alt={s.title}
            style={{
              position: 'absolute', inset: 0, width: '100%', height: '100%',
              objectFit: 'cover',
              opacity: i === idx ? 1 : 0,
              transition: 'opacity 0.9s ease',
            }}
          />
        ))}
        {/* Subtle left vignette to blend with text panel */}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to right, rgba(18,21,32,0.4) 0%, transparent 30%)' }} />
        {/* Amber corner tag */}
        <div style={{
          position: 'absolute', bottom: 24, right: 24,
          fontFamily: T.fBody, fontSize: 11, fontWeight: 600,
          letterSpacing: '0.12em', textTransform: 'uppercase',
          color: T.bg, background: T.amber, padding: '5px 10px',
        }}>
          {SLIDES[idx].tag}
        </div>
      </div>
    </section>
  )
}

// ─── Card Grid ────────────────────────────────────────────────────────────────

function CardGrid() {
  const [hov, setHov] = useState<number | null>(null)
  return (
    <section style={{ padding: '88px 0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 40 }}>
        <h2 style={{ fontFamily: T.fDisplay, fontWeight: 700, fontSize: 'clamp(1.6rem, 2.5vw, 2.2rem)', color: T.text, letterSpacing: '-0.02em' }}>
          Latest Analysis
        </h2>
        <a href="#" style={{ fontFamily: T.fBody, fontSize: 13, fontWeight: 500, color: T.amber, textDecoration: 'none' }}>All reports →</a>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
        {CARDS.map(card => (
          <article
            key={card.id}
            onMouseEnter={() => setHov(card.id)}
            onMouseLeave={() => setHov(null)}
            style={{
              backgroundColor: hov === card.id ? T.cardHov : T.card,
              borderTop: `2px solid ${hov === card.id ? T.amber : T.border}`,
              cursor: 'pointer', transition: 'all 0.25s ease',
            }}
          >
            <div style={{ position: 'relative', overflow: 'hidden', height: 200, backgroundColor: T.surface }}>
              <img
                src={card.image}
                alt={card.title}
                style={{
                  width: '100%', height: '100%', objectFit: 'cover',
                  transform: hov === card.id ? 'scale(1.04)' : 'scale(1)',
                  transition: 'transform 0.5s ease',
                }}
              />
              {/* Tag overlay */}
              <div style={{
                position: 'absolute', bottom: 12, left: 12,
                fontFamily: T.fBody, fontSize: 10, fontWeight: 700,
                letterSpacing: '0.12em', textTransform: 'uppercase',
                background: T.amber, color: T.bg, padding: '4px 8px',
              }}>
                {card.tag}
              </div>
            </div>
            <div style={{ padding: '20px 20px 24px' }}>
              <h3 style={{
                fontFamily: T.fDisplay, fontWeight: 600, fontSize: '1.05rem',
                color: hov === card.id ? T.amber : T.text,
                lineHeight: 1.35, marginBottom: 10, letterSpacing: '-0.01em',
                transition: 'color 0.2s',
              }}>
                {card.title}
              </h3>
              <p style={{ fontFamily: T.fBody, fontSize: 13, color: T.sub, lineHeight: 1.65, marginBottom: 16 }}>
                {card.excerpt}
              </p>
              <div style={{ display: 'flex', gap: 8, fontFamily: T.fBody, fontSize: 11, color: T.muted }}>
                <span>{card.author}</span>
                <span>·</span>
                <span>{card.date}</span>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

// ─── People Cards ─────────────────────────────────────────────────────────────

function PeopleCards() {
  const [hov, setHov] = useState<number | null>(null)
  return (
    <section style={{ backgroundColor: T.surface, padding: '80px 0' }}>
      <div style={{ maxWidth: 1152, margin: '0 auto', padding: '0 40px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 48 }}>
          <div>
            <div style={{ fontFamily: T.fBody, fontSize: 11, fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase', color: T.muted, marginBottom: 10 }}>Voices</div>
            <h2 style={{ fontFamily: T.fDisplay, fontWeight: 700, fontSize: 'clamp(1.6rem, 2.5vw, 2.2rem)', color: T.text, letterSpacing: '-0.02em' }}>
              Our Analysts
            </h2>
          </div>
          <a href="#" style={{ fontFamily: T.fBody, fontSize: 13, fontWeight: 500, color: T.amber, textDecoration: 'none' }}>
            Full roster →
          </a>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
          {PEOPLE.map(p => (
            <div
              key={p.id}
              onMouseEnter={() => setHov(p.id)}
              onMouseLeave={() => setHov(null)}
              style={{
                display: 'flex', gap: 16, padding: '20px 24px',
                backgroundColor: hov === p.id ? T.card : 'transparent',
                borderLeft: `3px solid ${hov === p.id ? T.amber : 'transparent'}`,
                transition: 'all 0.2s ease', cursor: 'pointer',
              }}
            >
              <div style={{
                width: 64, height: 64, flexShrink: 0, overflow: 'hidden',
                backgroundColor: T.card, borderRadius: 0,
              }}>
                <img
                  src={p.image}
                  alt={p.name}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              </div>
              <div>
                <div style={{
                  fontFamily: T.fDisplay, fontWeight: 600, fontSize: '0.95rem',
                  color: hov === p.id ? T.amber : T.text, marginBottom: 3,
                  transition: 'color 0.2s', letterSpacing: '-0.01em',
                }}>
                  {p.name}
                </div>
                <div style={{ fontFamily: T.fBody, fontSize: 11, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: T.amber, marginBottom: 6 }}>
                  {p.role}
                </div>
                <p style={{ fontFamily: T.fBody, fontSize: 12, color: T.sub, lineHeight: 1.6 }}>{p.bio}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// ─── Image Banner ─────────────────────────────────────────────────────────────

function ImageBanner() {
  return (
    <section style={{ position: 'relative', overflow: 'hidden', height: 400, backgroundColor: T.bg }}>
      <img
        src="https://images.unsplash.com/photo-1529400971008-f566de0e6dfc?w=1600&h=600&fit=crop&auto=format"
        alt="Global intelligence — satellite view of Earth at night"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.1 }}
      />
      {/* Amber left accent bar */}
      <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, backgroundColor: T.amber }} />
      <div style={{
        position: 'relative', height: '100%',
        display: 'flex', flexDirection: 'column', justifyContent: 'center',
        paddingLeft: 80, maxWidth: 860,
      }}>
        <div style={{ fontFamily: T.fBody, fontSize: 11, fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase', color: T.amber, marginBottom: 20 }}>
          Special Report
        </div>
        <h2 style={{
          fontFamily: T.fDisplay, fontWeight: 800, color: T.text,
          fontSize: 'clamp(2rem, 4.5vw, 3.8rem)',
          lineHeight: 1.08, letterSpacing: '-0.03em', marginBottom: 24,
        }}>
          The Intelligence Gap: What Governments Don't Know About Their Own Systems
        </h2>
        <a href="#" style={{
          display: 'inline-flex', alignItems: 'center', gap: 8,
          fontFamily: T.fBody, fontSize: 13, fontWeight: 600, color: T.amber, textDecoration: 'none',
          alignSelf: 'flex-start', borderBottom: `1px solid ${T.amber}`, paddingBottom: 2,
        }}>
          Access the full report →
        </a>
      </div>
    </section>
  )
}

// ─── Magazine Listing ─────────────────────────────────────────────────────────

function MagazineListing() {
  const [hov, setHov] = useState<number | null>(null)
  return (
    <section style={{ padding: '80px 0', borderTop: `1px solid ${T.border}` }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 40 }}>
        <h2 style={{ fontFamily: T.fDisplay, fontWeight: 700, fontSize: 'clamp(1.6rem, 2.5vw, 2.2rem)', color: T.text, letterSpacing: '-0.02em' }}>
          Long Reads
        </h2>
        <a href="#" style={{ fontFamily: T.fBody, fontSize: 13, fontWeight: 500, color: T.amber, textDecoration: 'none' }}>All features →</a>
      </div>

      <div>
        {MAGAZINE.map((item, i) => (
          <a
            key={i}
            href="#"
            onMouseEnter={() => setHov(i)}
            onMouseLeave={() => setHov(null)}
            style={{
              display: 'flex', alignItems: 'center', gap: 24,
              padding: '24px 0',
              borderBottom: `1px solid ${T.border}`,
              textDecoration: 'none',
              backgroundColor: hov === i ? 'rgba(240,165,0,0.04)' : 'transparent',
              marginLeft: hov === i ? -16 : 0,
              paddingLeft: hov === i ? 16 : 0,
              transition: 'all 0.2s ease',
            }}
          >
            {/* Big number */}
            <span style={{
              fontFamily: T.fDisplay, fontWeight: 800, fontSize: '3.5rem',
              color: hov === i ? T.amber : T.muted,
              lineHeight: 1, letterSpacing: '-0.04em', width: 80, flexShrink: 0,
              transition: 'color 0.2s',
            }}>
              {item.num}
            </span>

            {/* Content */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <Tag label={item.tag} />
              <h3 style={{
                fontFamily: T.fDisplay, fontWeight: 600, fontSize: '1.15rem',
                color: hov === i ? T.amber : T.text,
                lineHeight: 1.3, letterSpacing: '-0.01em',
                marginTop: 6, marginBottom: 6, transition: 'color 0.2s',
              }}>
                {item.title}
              </h3>
              <p style={{ fontFamily: T.fBody, fontSize: 13, color: T.sub, lineHeight: 1.6 }}>{item.excerpt}</p>
            </div>

            {/* Date */}
            <span style={{ fontFamily: T.fBody, fontSize: 12, color: T.muted, flexShrink: 0, width: 90, textAlign: 'right' }}>
              {item.date}
            </span>

            {/* Thumbnail */}
            <div style={{ width: 120, height: 80, flexShrink: 0, overflow: 'hidden', backgroundColor: T.card }}>
              <img
                src={item.image}
                alt={item.title}
                style={{
                  width: '100%', height: '100%', objectFit: 'cover',
                  transform: hov === i ? 'scale(1.06)' : 'scale(1)',
                  transition: 'transform 0.45s ease',
                }}
              />
            </div>
          </a>
        ))}
      </div>
    </section>
  )
}

// ─── Events ───────────────────────────────────────────────────────────────────

function EventsSection() {
  const [hov, setHov] = useState<number | null>(null)
  return (
    <section style={{ padding: '80px 0', borderTop: `1px solid ${T.border}` }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 40 }}>
        <h2 style={{ fontFamily: T.fDisplay, fontWeight: 700, fontSize: 'clamp(1.6rem, 2.5vw, 2.2rem)', color: T.text, letterSpacing: '-0.02em' }}>
          Upcoming Events
        </h2>
        <a href="#" style={{ fontFamily: T.fBody, fontSize: 13, fontWeight: 500, color: T.amber, textDecoration: 'none' }}>
          Full schedule →
        </a>
      </div>

      {/* 2×2 tile grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
        {EVENTS.map(ev => (
          <a
            key={ev.id}
            href="#"
            onMouseEnter={() => setHov(ev.id)}
            onMouseLeave={() => setHov(null)}
            style={{
              backgroundColor: hov === ev.id ? T.cardHov : T.card,
              padding: '28px 28px 24px',
              textDecoration: 'none',
              display: 'flex', flexDirection: 'column',
              borderTop: `2px solid ${hov === ev.id ? T.amber : 'transparent'}`,
              transition: 'all 0.2s ease',
            }}
          >
            {/* Date */}
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, marginBottom: 16 }}>
              <span style={{ fontFamily: T.fDisplay, fontWeight: 800, fontSize: '3rem', color: T.amber, lineHeight: 1, letterSpacing: '-0.04em' }}>
                {ev.day}
              </span>
              <span style={{ fontFamily: T.fBody, fontSize: 11, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: T.muted, paddingBottom: 4 }}>
                {ev.month} 2026
              </span>
            </div>

            {/* Type badge */}
            <div style={{ marginBottom: 10 }}>
              <span style={{
                fontFamily: T.fBody, fontSize: 10, fontWeight: 700,
                letterSpacing: '0.12em', textTransform: 'uppercase',
                border: `1px solid ${T.border}`, color: T.sub,
                padding: '3px 8px', display: 'inline-block',
              }}>
                {ev.type}
              </span>
            </div>

            <h3 style={{
              fontFamily: T.fDisplay, fontWeight: 600, fontSize: '1.05rem',
              color: hov === ev.id ? T.amber : T.text,
              lineHeight: 1.3, letterSpacing: '-0.01em', marginBottom: 8,
              transition: 'color 0.2s', flex: 1,
            }}>
              {ev.title}
            </h3>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
              <span style={{ fontFamily: T.fBody, fontSize: 12, color: T.muted }}>{ev.location}</span>
              <span style={{ color: T.amber, fontSize: 16, transition: 'transform 0.2s', transform: hov === ev.id ? 'translateX(4px)' : 'none' }}>→</span>
            </div>
          </a>
        ))}
      </div>
    </section>
  )
}

// ─── Vertical List ────────────────────────────────────────────────────────────

function VerticalList() {
  const [hov, setHov] = useState<number | null>(null)
  return (
    <section style={{ padding: '80px 0', borderTop: `1px solid ${T.border}` }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 36 }}>
        <h2 style={{ fontFamily: T.fDisplay, fontWeight: 700, fontSize: 'clamp(1.6rem, 2.5vw, 2.2rem)', color: T.text, letterSpacing: '-0.02em' }}>
          More to Read
        </h2>
        <a href="#" style={{ fontFamily: T.fBody, fontSize: 13, fontWeight: 500, color: T.amber, textDecoration: 'none' }}>View all →</a>
      </div>
      <div>
        {LIST_ITEMS.map((item, i) => (
          <a
            key={i}
            href="#"
            onMouseEnter={() => setHov(i)}
            onMouseLeave={() => setHov(null)}
            style={{
              display: 'flex', alignItems: 'center', gap: 20,
              padding: '14px 0', borderBottom: `1px solid ${T.divide}`,
              textDecoration: 'none',
              backgroundColor: hov === i ? 'rgba(240,165,0,0.04)' : 'transparent',
              paddingLeft: hov === i ? 12 : 0,
              transition: 'all 0.18s ease',
            }}
          >
            <span style={{
              fontFamily: T.fDisplay, fontWeight: 700, fontSize: '1.15rem',
              color: hov === i ? T.amber : T.muted,
              width: 36, flexShrink: 0, letterSpacing: '-0.02em',
              transition: 'color 0.18s',
            }}>
              {item.num}
            </span>
            <span style={{
              fontFamily: T.fDisplay, fontWeight: 500, fontSize: '0.98rem',
              color: hov === i ? T.amber : T.text, flex: 1,
              lineHeight: 1.3, letterSpacing: '-0.01em',
              transition: 'color 0.18s',
            }}>
              {item.title}
            </span>
            <span style={{ fontFamily: T.fBody, fontSize: 11, color: T.muted, flexShrink: 0 }}>
              {item.date}
            </span>
          </a>
        ))}
      </div>
    </section>
  )
}

// ─── CTA ─────────────────────────────────────────────────────────────────────

function CTASection() {
  return (
    <section style={{
      backgroundColor: T.surface,
      padding: '100px 40px',
      display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center',
    }}>
      {/* Amber rule */}
      <div style={{ width: 40, height: 3, backgroundColor: T.amber, marginBottom: 40 }} />

      <h2 style={{
        fontFamily: T.fDisplay, fontWeight: 800, color: T.text,
        fontSize: 'clamp(2.8rem, 6vw, 5.5rem)',
        lineHeight: 1.0, letterSpacing: '-0.03em', marginBottom: 24,
        maxWidth: 800,
      }}>
        Stay ahead of the world.
      </h2>

      <p style={{ fontFamily: T.fBody, fontSize: 16, color: T.sub, lineHeight: 1.7, maxWidth: 480, marginBottom: 48 }}>
        Meridian subscribers get rigorous analysis, weekly briefings, and early access to special reports — before the rest of the world catches up.
      </p>

      <form
        style={{ display: 'flex', gap: 0, maxWidth: 420, width: '100%' }}
        onSubmit={e => e.preventDefault()}
      >
        <input
          type="email"
          placeholder="your@email.com"
          style={{
            flex: 1, fontFamily: T.fBody, fontSize: 14,
            backgroundColor: T.card, color: T.text,
            border: `1px solid ${T.border}`, borderRight: 'none',
            padding: '12px 18px', outline: 'none',
          }}
        />
        <button
          type="submit"
          style={{
            fontFamily: T.fBody, fontSize: 13, fontWeight: 700,
            background: T.amber, color: T.bg, border: 'none',
            padding: '12px 24px', cursor: 'pointer', flexShrink: 0,
            letterSpacing: '0.04em', textTransform: 'uppercase',
          }}
        >
          Subscribe
        </button>
      </form>

      <p style={{ fontFamily: T.fBody, fontSize: 11, color: T.muted, marginTop: 16 }}>
        14-day free trial. No credit card required.
      </p>
    </section>
  )
}

// ─── FAQ ─────────────────────────────────────────────────────────────────────

function FAQSection() {
  const [open, setOpen] = useState<number | null>(null)
  return (
    <section style={{ padding: '80px 0', borderTop: `1px solid ${T.border}` }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '48px 80px' }}>
        <div>
          <h2 style={{ fontFamily: T.fDisplay, fontWeight: 700, fontSize: 'clamp(1.6rem, 2.5vw, 2.2rem)', color: T.text, letterSpacing: '-0.02em', lineHeight: 1.2, marginBottom: 12 }}>
            Questions
          </h2>
          <p style={{ fontFamily: T.fBody, fontSize: 13, color: T.sub, lineHeight: 1.7 }}>
            Everything you need to know about Meridian subscriptions, access, and content.
          </p>
        </div>
        <div>
          {FAQS.map(faq => (
            <div
              key={faq.id}
              style={{
                borderBottom: `1px solid ${T.border}`,
                borderLeft: `3px solid ${open === faq.id ? T.amber : 'transparent'}`,
                paddingLeft: open === faq.id ? 16 : 0,
                transition: 'all 0.25s ease',
              }}
            >
              <button
                onClick={() => setOpen(open === faq.id ? null : faq.id)}
                style={{
                  width: '100%', display: 'flex', justifyContent: 'space-between',
                  alignItems: 'flex-start', gap: 16, padding: '20px 0',
                  background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left',
                }}
              >
                <span style={{
                  fontFamily: T.fDisplay, fontWeight: 600, fontSize: '1rem',
                  color: open === faq.id ? T.amber : T.text,
                  lineHeight: 1.35, letterSpacing: '-0.01em',
                  transition: 'color 0.2s',
                }}>
                  {faq.q}
                </span>
                <span style={{
                  color: T.amber, fontSize: '1.2rem', flexShrink: 0, lineHeight: 1,
                  transform: open === faq.id ? 'rotate(45deg)' : 'none',
                  transition: 'transform 0.3s ease',
                  display: 'inline-block',
                }}>+</span>
              </button>
              <div style={{
                maxHeight: open === faq.id ? 280 : 0,
                overflow: 'hidden',
                transition: 'max-height 0.4s ease',
              }}>
                <p style={{ fontFamily: T.fBody, fontSize: 13, color: T.sub, lineHeight: 1.75, paddingBottom: 20 }}>
                  {faq.a}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// ─── Footer ───────────────────────────────────────────────────────────────────

function Footer() {
  return (
    <footer style={{ backgroundColor: T.surface, borderTop: `1px solid ${T.border}`, padding: '48px 40px' }}>
      <div style={{ maxWidth: 1152, margin: '0 auto' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', gap: 40, paddingBottom: 40, borderBottom: `1px solid ${T.border}`, marginBottom: 32 }}>
          <div>
            <span style={{ fontFamily: T.fDisplay, fontWeight: 700, fontSize: '1.3rem', color: T.text, display: 'block', marginBottom: 12, letterSpacing: '-0.02em' }}>
              Meridian
            </span>
            <p style={{ fontFamily: T.fBody, fontSize: 13, color: T.sub, lineHeight: 1.7, maxWidth: 260 }}>
              Global intelligence and strategic analysis for professionals navigating an uncertain world.
            </p>
          </div>
          {[
            { label: 'Coverage', links: ['Intelligence', 'Markets', 'Climate', 'Technology', 'Geopolitics'] },
            { label: 'Company', links: ['About', 'Events', 'Careers', 'Press', 'Contact'] },
            { label: 'Subscribe', links: ['Individual', 'Team', 'Enterprise', 'Free Trial', 'Gift'] },
          ].map(col => (
            <div key={col.label}>
              <h4 style={{ fontFamily: T.fBody, fontSize: 10, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: T.muted, marginBottom: 16 }}>
                {col.label}
              </h4>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
                {col.links.map(l => (
                  <li key={l}>
                    <a href="#" style={{ fontFamily: T.fBody, fontSize: 13, color: T.sub, textDecoration: 'none' }}>{l}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontFamily: T.fBody, fontSize: 12, color: T.muted }}>© 2026 Meridian Intelligence Ltd. All rights reserved.</span>
          <div style={{ display: 'flex', gap: 24 }}>
            {['Privacy', 'Terms', 'Cookies'].map(l => (
              <a key={l} href="#" style={{ fontFamily: T.fBody, fontSize: 12, color: T.muted, textDecoration: 'none' }}>{l}</a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  )
}

// ─── Root ─────────────────────────────────────────────────────────────────────

export default function Concept2() {
  return (
    <>
      <style>{`
        @keyframes c2FadeUp {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
      <div style={{ backgroundColor: T.bg, color: T.text, minHeight: '100vh' }}>
        <Nav />
        <main style={{ paddingTop: 64 }}>
          <Highlights />
          <div style={{ maxWidth: 1152, margin: '0 auto', padding: '0 40px' }}>
            <CardGrid />
          </div>
          <PeopleCards />
          <div style={{ maxWidth: 1152, margin: '0 auto', padding: '0 40px' }}>
            <ImageBanner />
            <MagazineListing />
            <EventsSection />
            <VerticalList />
            <FAQSection />
          </div>
          <CTASection />
        </main>
        <Footer />
      </div>
    </>
  )
}
