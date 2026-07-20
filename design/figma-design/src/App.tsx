import { useState, useEffect } from 'react'

// ─── Data ────────────────────────────────────────────────────────────────────

const HIGHLIGHTS = [
  {
    id: 1,
    tag: 'Feature',
    title: 'Architecture for the Living City',
    description: 'How a new generation of urban designers is reshaping the way we inhabit shared space.',
    image: 'https://images.unsplash.com/photo-1486325212027-8081e485255e?w=1600&h=900&fit=crop&auto=format',
  },
  {
    id: 2,
    tag: 'Culture',
    title: 'The Enduring Pull of Natural Materials',
    description: 'Stone, timber, and clay are making a quiet return to contemporary interiors.',
    image: 'https://images.unsplash.com/photo-1484154218962-a197022b5858?w=1600&h=900&fit=crop&auto=format',
  },
  {
    id: 3,
    tag: 'Travel',
    title: 'Coastal Towns Reimagined',
    description: 'A survey of seaside communities that have preserved their character while embracing change.',
    image: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1600&h=900&fit=crop&auto=format',
  },
]

const CARDS = [
  {
    id: 1,
    tag: 'Design',
    title: 'The Case for Considered Objects',
    excerpt: 'Why the objects we surround ourselves with matter more than we think.',
    image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&h=400&fit=crop&auto=format',
    author: 'Elena Marchetti',
    date: 'Jul 10, 2026',
  },
  {
    id: 2,
    tag: 'Food',
    title: 'Fermentation as Philosophy',
    excerpt: 'A new class of chefs is treating time and microbes as primary ingredients.',
    image: 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=600&h=400&fit=crop&auto=format',
    author: 'Tomás Rivera',
    date: 'Jul 8, 2026',
  },
  {
    id: 3,
    tag: 'Profile',
    title: "The Ceramicist's Quiet Craft",
    excerpt: 'Inside the studio of a maker who turned a lifelong obsession into a global practice.',
    image: 'https://images.unsplash.com/photo-1565193566173-7a0ee3dbe261?w=600&h=400&fit=crop&auto=format',
    author: 'Nadia Okonkwo',
    date: 'Jul 5, 2026',
  },
]

const LIST_ITEMS = [
  { num: '01', title: 'On the Ethics of Slow Manufacturing', category: 'Industry', date: 'Jul 12, 2026' },
  { num: '02', title: 'Nordic Light and the Architecture of Mood', category: 'Architecture', date: 'Jul 9, 2026' },
  { num: '03', title: 'How Independent Bookshops Are Surviving', category: 'Culture', date: 'Jul 7, 2026' },
  { num: '04', title: 'The Garden as Political Act', category: 'Environment', date: 'Jul 4, 2026' },
  { num: '05', title: 'Material Sourcing in the Age of Transparency', category: 'Business', date: 'Jul 1, 2026' },
]

const EVENTS = [
  {
    id: 1, day: '19', month: 'JUL',
    title: 'Open Studio: New Works in Textile',
    location: 'Fitzroy Studio, Melbourne', type: 'Exhibition', time: '11:00 – 18:00',
  },
  {
    id: 2, day: '24', month: 'JUL',
    title: 'Lecture: The Future of Independent Publishing',
    location: 'Whitechapel Gallery, London', type: 'Talk', time: '19:00 – 21:00',
  },
  {
    id: 3, day: '02', month: 'AUG',
    title: 'Annual Makers Market — Summer Edition',
    location: 'Pioneer Works, New York', type: 'Market', time: '10:00 – 17:00',
  },
  {
    id: 4, day: '15', month: 'AUG',
    title: 'Workshop: Natural Dye Fundamentals',
    location: 'Studio Ochre, Berlin', type: 'Workshop', time: '09:00 – 13:00',
  },
]

const FAQS = [
  {
    id: 1,
    q: 'What is the editorial focus of this publication?',
    a: 'We cover the intersection of design, culture, craft, and considered living. Our editorial approach is long-form and rigorously reported — we are interested in the why behind the objects, spaces, and practices that shape contemporary life.',
  },
  {
    id: 2,
    q: 'How can I contribute or pitch a story?',
    a: 'We welcome pitches from writers, photographers, and practitioners whose work aligns with our editorial mission. Please send a brief synopsis of no more than 200 words to our editorial desk. We respond to all pitches within four weeks.',
  },
  {
    id: 3,
    q: 'Are print editions available?',
    a: 'Yes. We publish four print editions per year, each focusing on a single theme. Print subscriptions are available worldwide through our shop. Back issues from the past three years remain in stock.',
  },
  {
    id: 4,
    q: 'Do you host events or exhibitions?',
    a: 'Regularly. We organize public events, studio tours, lectures, and maker markets throughout the year across multiple cities. See our events section for upcoming programming, and join our mailing list to be the first to hear of new events.',
  },
]

const MAGAZINE = {
  featured: {
    tag: 'Long Read',
    title: 'The Slow Revolution in Japanese Joinery',
    excerpt: 'In the mountains of Gifu, a handful of master craftspeople are keeping a thousand-year tradition not just alive, but vital. We spent a week with them to find out how.',
    image: 'https://images.unsplash.com/photo-1604999333679-b86d54738315?w=900&h=700&fit=crop&auto=format',
    author: 'Kenji Watanabe',
    readTime: '14 min read',
  },
  stack: [
    {
      id: 1, tag: 'Technology', title: 'When Algorithms Choose Our Spaces',
      date: 'Jul 11, 2026',
      image: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=120&h=120&fit=crop&auto=format',
    },
    {
      id: 2, tag: 'Environment', title: 'Rewilding the Urban Fringe',
      date: 'Jul 9, 2026',
      image: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=120&h=120&fit=crop&auto=format',
    },
    {
      id: 3, tag: 'Design', title: 'The Quiet Return of Pattern',
      date: 'Jul 6, 2026',
      image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=120&h=120&fit=crop&auto=format',
    },
    {
      id: 4, tag: 'Travel', title: 'Trading Routes as Living Heritage',
      date: 'Jul 3, 2026',
      image: 'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?w=120&h=120&fit=crop&auto=format',
    },
  ],
}

const PEOPLE = [
  {
    id: 1, name: 'Elena Marchetti', role: 'Design Editor',
    bio: 'Covers material culture and the future of making from Milan.',
    image: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=240&h=240&fit=crop&auto=format&face',
  },
  {
    id: 2, name: 'Tomás Rivera', role: 'Food & Culture',
    bio: 'Writes about fermentation, ritual, and regional cuisine from Mexico City.',
    image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=240&h=240&fit=crop&auto=format',
  },
  {
    id: 3, name: 'Nadia Okonkwo', role: 'Profile Writer',
    bio: 'Specialises in long-form portraits of makers and independent thinkers.',
    image: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=240&h=240&fit=crop&auto=format',
  },
  {
    id: 4, name: 'Kenji Watanabe', role: 'Contributing Editor',
    bio: 'Based in Kyoto. Reports on craft traditions across East Asia.',
    image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=240&h=240&fit=crop&auto=format',
  },
  {
    id: 5, name: 'Amara Diallo', role: 'Photography Director',
    bio: 'Documentary photographer and visual strategist working globally.',
    image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=240&h=240&fit=crop&auto=format',
  },
  {
    id: 6, name: 'Lars Eriksson', role: 'Architecture Critic',
    bio: 'Former curator at ArkDes. Writes on Nordic modernism and public space.',
    image: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=240&h=240&fit=crop&auto=format',
  },
]

// ─── Nav ─────────────────────────────────────────────────────────────────────

function Nav() {
  return (
    <nav
      className="fixed top-0 inset-x-0 z-50 flex items-center justify-between px-8 py-5 border-b border-divider"
      style={{ backgroundColor: 'rgba(245,241,235,0.93)', backdropFilter: 'blur(10px)' }}
    >
      <span className="font-serif text-xl font-semibold text-ink tracking-tight">Atelier</span>
      <div className="hidden md:flex items-center gap-8 text-sm font-medium" style={{ color: 'rgba(24,20,14,0.6)' }}>
        {['Features', 'Culture', 'Events', 'Shop'].map(l => (
          <a key={l} href="#" className="hover:text-ink transition-colors">{l}</a>
        ))}
      </div>
      <button className="text-sm font-medium bg-ink text-cream px-5 py-2 rounded-full hover:opacity-75 transition-opacity">
        Subscribe
      </button>
    </nav>
  )
}

// ─── Highlights ───────────────────────────────────────────────────────────────

function Highlights() {
  const [idx, setIdx] = useState(0)
  const slide = HIGHLIGHTS[idx]

  useEffect(() => {
    const id = setInterval(() => setIdx(i => (i + 1) % HIGHLIGHTS.length), 6000)
    return () => clearInterval(id)
  }, [])

  return (
    <section
      className="relative w-full overflow-hidden bg-ink"
      style={{ height: '100svh', minHeight: 580 }}
    >
      {HIGHLIGHTS.map((h, i) => (
        <img
          key={h.id}
          src={h.image}
          alt={h.title}
          className="absolute inset-0 w-full h-full object-cover"
          style={{ opacity: i === idx ? 1 : 0, transition: 'opacity 0.9s ease' }}
        />
      ))}
      <div
        className="absolute inset-0"
        style={{ background: 'linear-gradient(to top, rgba(24,20,14,0.88) 0%, rgba(24,20,14,0.15) 55%, transparent 100%)' }}
      />
      <div
        className="absolute inset-0"
        style={{ background: 'linear-gradient(to right, rgba(24,20,14,0.4) 0%, transparent 65%)' }}
      />

      <div
        key={idx}
        className="absolute inset-x-0 bottom-0 px-10 md:px-20 pb-24 md:pb-28"
        style={{ animation: 'fadeUp 0.65s ease forwards' }}
      >
        <span
          className="text-xs font-medium tracking-[0.2em] uppercase mb-5 block"
          style={{ color: 'rgba(245,241,235,0.55)' }}
        >
          {slide.tag}
        </span>
        <h1
          className="font-serif font-semibold leading-[1.05] mb-5 max-w-3xl"
          style={{ fontSize: 'clamp(2.5rem, 6vw, 5rem)', color: '#F5F1EB' }}
        >
          {slide.title}
        </h1>
        <p
          className="text-base md:text-lg max-w-lg leading-relaxed mb-8"
          style={{ color: 'rgba(245,241,235,0.65)' }}
        >
          {slide.description}
        </p>
        <a
          href="#"
          className="inline-flex items-center gap-2 text-sm font-medium px-6 py-3 rounded-full border transition-colors"
          style={{ color: '#F5F1EB', borderColor: 'rgba(245,241,235,0.35)' }}
        >
          Read the feature →
        </a>
      </div>

      <div className="absolute bottom-8 right-10 md:right-20 flex items-center gap-4">
        <button
          onClick={() => setIdx(i => (i - 1 + HIGHLIGHTS.length) % HIGHLIGHTS.length)}
          className="w-10 h-10 rounded-full border flex items-center justify-center text-sm transition-all hover:opacity-75"
          style={{ color: '#F5F1EB', borderColor: 'rgba(245,241,235,0.35)' }}
          aria-label="Previous slide"
        >←</button>
        <div className="flex items-center gap-2">
          {HIGHLIGHTS.map((_, i) => (
            <button
              key={i}
              onClick={() => setIdx(i)}
              className="h-[2px] rounded-full transition-all duration-500"
              style={{
                width: i === idx ? 28 : 10,
                backgroundColor: i === idx ? '#F5F1EB' : 'rgba(245,241,235,0.3)',
              }}
              aria-label={`Go to slide ${i + 1}`}
            />
          ))}
        </div>
        <button
          onClick={() => setIdx(i => (i + 1) % HIGHLIGHTS.length)}
          className="w-10 h-10 rounded-full border flex items-center justify-center text-sm transition-all hover:opacity-75"
          style={{ color: '#F5F1EB', borderColor: 'rgba(245,241,235,0.35)' }}
          aria-label="Next slide"
        >→</button>
      </div>
    </section>
  )
}

// ─── Card Grid ───────────────────────────────────────────────────────────────

function CardGrid() {
  return (
    <section className="py-20 md:py-28">
      <div className="flex items-baseline justify-between mb-12">
        <h2 className="font-serif text-3xl md:text-4xl font-semibold text-ink">Latest Stories</h2>
        <a href="#" className="text-sm font-medium text-terracotta hover:underline underline-offset-4">
          All stories →
        </a>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-10">
        {CARDS.map(card => (
          <article key={card.id} className="group cursor-pointer">
            <div
              className="overflow-hidden bg-warm-mid mb-5"
              style={{ borderRadius: 2, aspectRatio: '4/3' }}
            >
              <img
                src={card.image}
                alt={card.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
            </div>
            <span className="text-xs font-medium tracking-[0.15em] uppercase text-terracotta">
              {card.tag}
            </span>
            <h3 className="font-serif text-xl font-semibold text-ink mt-2 mb-3 leading-snug group-hover:text-terracotta transition-colors">
              {card.title}
            </h3>
            <p className="text-sm leading-relaxed mb-4 text-muted">{card.excerpt}</p>
            <div className="flex items-center gap-1.5 text-xs text-muted">
              <span>{card.author}</span>
              <span>·</span>
              <span>{card.date}</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

// ─── Vertical List ────────────────────────────────────────────────────────────

function VerticalList() {
  return (
    <section className="py-16 border-t border-divider">
      <div className="flex items-baseline justify-between mb-8">
        <h2 className="font-serif text-2xl md:text-3xl font-semibold text-ink">{"Editor's Picks"}</h2>
        <a href="#" className="text-sm font-medium text-terracotta hover:underline underline-offset-4">
          View all →
        </a>
      </div>
      <div>
        {LIST_ITEMS.map((item, i) => (
          <a
            key={i}
            href="#"
            className="group flex items-baseline gap-6 py-5 border-b border-divider -mx-4 px-4 hover:bg-warm-mid transition-colors"
          >
            <span className="text-xs font-medium text-muted w-6 shrink-0">{item.num}</span>
            <span className="font-serif text-lg font-medium text-ink flex-1 leading-snug group-hover:text-terracotta transition-colors">
              {item.title}
            </span>
            <span className="hidden md:block text-xs font-medium uppercase tracking-widest text-muted/60 shrink-0">
              {item.category}
            </span>
            <span className="hidden md:block text-xs text-muted shrink-0">{item.date}</span>
          </a>
        ))}
      </div>
    </section>
  )
}

// ─── Image Banner ─────────────────────────────────────────────────────────────

function ImageBanner() {
  return (
    <section className="relative overflow-hidden bg-ink" style={{ height: 520 }}>
      <img
        src="https://images.unsplash.com/photo-1524758631624-e2822e304c36?w=1600&h=700&fit=crop&auto=format"
        alt="Considered living — warm interior scene"
        className="absolute inset-0 w-full h-full object-cover"
        style={{ opacity: 0.5 }}
      />
      <div
        className="absolute inset-0"
        style={{ background: 'linear-gradient(to right, rgba(24,20,14,0.8) 0%, rgba(24,20,14,0.35) 55%, transparent 100%)' }}
      />
      <div className="relative h-full flex flex-col justify-center px-10 md:px-20 max-w-2xl">
        <span
          className="text-xs font-medium tracking-[0.2em] uppercase mb-5 block"
          style={{ color: 'rgba(245,241,235,0.5)' }}
        >
          Special Issue
        </span>
        <h2
          className="font-serif font-semibold leading-tight mb-5"
          style={{ fontSize: 'clamp(2rem, 4vw, 3.25rem)', color: '#F5F1EB' }}
        >
          The Art of Considered Living
        </h2>
        <p
          className="text-base leading-relaxed mb-8 max-w-md"
          style={{ color: 'rgba(245,241,235,0.65)' }}
        >
          Our annual compendium on intentional choices — in home, work, and everyday ritual.
        </p>
        <a
          href="#"
          className="inline-flex items-center gap-2 self-start text-sm font-medium px-6 py-3 rounded-full text-cream bg-terracotta hover:opacity-85 transition-opacity"
        >
          Explore the issue →
        </a>
      </div>
    </section>
  )
}

// ─── Events ───────────────────────────────────────────────────────────────────

function EventsSection() {
  return (
    <section className="py-20 border-t border-divider">
      <div className="flex items-baseline justify-between mb-10">
        <h2 className="font-serif text-3xl md:text-4xl font-semibold text-ink">Upcoming Events</h2>
        <a href="#" className="text-sm font-medium text-terracotta hover:underline underline-offset-4">
          Full calendar →
        </a>
      </div>
      <div>
        {EVENTS.map(ev => (
          <a
            key={ev.id}
            href="#"
            className="group flex items-center gap-8 py-7 border-b border-divider -mx-4 px-4 hover:bg-warm-mid transition-colors"
          >
            <div className="shrink-0 w-14 text-center">
              <div className="font-serif text-3xl font-bold text-ink leading-none">{ev.day}</div>
              <div className="text-xs font-medium tracking-widest uppercase text-terracotta mt-1">{ev.month}</div>
            </div>
            <div className="w-px h-10 bg-divider shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium tracking-widest uppercase text-muted mb-1">{ev.type}</div>
              <h3 className="font-serif text-lg font-semibold text-ink group-hover:text-terracotta transition-colors leading-snug">
                {ev.title}
              </h3>
              <div className="flex flex-wrap items-center gap-x-2 mt-1 text-xs text-muted">
                <span>{ev.location}</span>
                <span>·</span>
                <span>{ev.time}</span>
              </div>
            </div>
            <span className="hidden md:flex items-center gap-1 text-sm font-medium text-terracotta shrink-0 group-hover:gap-2 transition-all">
              Register →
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
    <section className="grid md:grid-cols-2" style={{ minHeight: 420 }}>
      <div className="bg-ink flex flex-col justify-center px-10 md:px-16 py-16">
        <span
          className="text-xs font-medium tracking-[0.2em] uppercase mb-5 block"
          style={{ color: 'rgba(245,241,235,0.38)' }}
        >
          Newsletter
        </span>
        <h2
          className="font-serif font-semibold text-cream leading-tight mb-5"
          style={{ fontSize: 'clamp(1.75rem, 3vw, 2.5rem)' }}
        >
          Thoughtful stories, delivered weekly.
        </h2>
        <p
          className="text-sm leading-relaxed mb-8 max-w-sm"
          style={{ color: 'rgba(245,241,235,0.52)' }}
        >
          Join 40,000 readers who receive our editorial letter every Thursday. No noise. Just considered writing.
        </p>
        <form className="flex max-w-sm" onSubmit={e => e.preventDefault()}>
          <input
            type="email"
            placeholder="your@email.com"
            className="flex-1 text-sm px-4 py-3 outline-none rounded-l-full"
            style={{
              backgroundColor: 'rgba(255,255,255,0.08)',
              color: '#F5F1EB',
              border: '1px solid rgba(245,241,235,0.18)',
              borderRight: 'none',
            }}
          />
          <button
            type="submit"
            className="text-sm font-medium text-cream bg-terracotta px-6 py-3 rounded-r-full shrink-0 hover:opacity-85 transition-opacity"
          >
            Subscribe
          </button>
        </form>
      </div>
      <div className="bg-terracotta flex flex-col justify-center px-10 md:px-16 py-16">
        <blockquote
          className="font-serif text-2xl md:text-3xl text-cream leading-relaxed mb-6 italic"
        >
          "Good design is honest. It does not make a product more innovative, powerful, or valuable than it really is."
        </blockquote>
        <cite
          className="text-xs font-medium tracking-[0.15em] uppercase not-italic"
          style={{ color: 'rgba(245,241,235,0.6)' }}
        >
          — Dieter Rams
        </cite>
      </div>
    </section>
  )
}

// ─── FAQ ─────────────────────────────────────────────────────────────────────

function FAQSection() {
  const [open, setOpen] = useState<number | null>(null)

  return (
    <section className="py-20 border-t border-divider">
      <div className="grid md:grid-cols-[1fr_2fr] gap-12 md:gap-20">
        <div>
          <h2 className="font-serif text-3xl md:text-4xl font-semibold text-ink leading-tight mb-4">
            Common Questions
          </h2>
          <p className="text-sm leading-relaxed text-muted">
            Answers about our publication, subscriptions, contributions, and events.
          </p>
        </div>
        <div>
          {FAQS.map(faq => (
            <div key={faq.id} className="border-b border-divider">
              <button
                onClick={() => setOpen(open === faq.id ? null : faq.id)}
                className="w-full flex items-start justify-between gap-6 py-6 text-left"
              >
                <span className="font-serif text-lg font-medium text-ink leading-snug">{faq.q}</span>
                <span
                  className="text-terracotta text-2xl leading-none shrink-0 transition-transform duration-300"
                  style={{ transform: open === faq.id ? 'rotate(45deg)' : 'rotate(0deg)' }}
                >
                  +
                </span>
              </button>
              <div
                style={{
                  maxHeight: open === faq.id ? 300 : 0,
                  overflow: 'hidden',
                  transition: 'max-height 0.4s ease',
                }}
              >
                <p className="text-sm leading-relaxed text-muted pb-6">{faq.a}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// ─── Magazine Listing ─────────────────────────────────────────────────────────

function MagazineListing() {
  const { featured, stack } = MAGAZINE
  return (
    <section className="py-20 border-t border-divider">
      <div className="flex items-baseline justify-between mb-10">
        <h2 className="font-serif text-3xl md:text-4xl font-semibold text-ink">In Depth</h2>
        <a href="#" className="text-sm font-medium text-terracotta hover:underline underline-offset-4">
          All features →
        </a>
      </div>

      <div className="grid md:grid-cols-[3fr_2fr] gap-0 border border-divider" style={{ borderRadius: 2 }}>
        {/* Featured — large left panel */}
        <a href="#" className="group relative block overflow-hidden bg-warm-mid" style={{ minHeight: 480 }}>
          <img
            src={featured.image}
            alt={featured.title}
            className="absolute inset-0 w-full h-full object-cover group-hover:scale-103 transition-transform duration-700"
            style={{ transition: 'transform 0.7s ease' }}
          />
          <div
            className="absolute inset-0"
            style={{ background: 'linear-gradient(to top, rgba(24,20,14,0.92) 0%, rgba(24,20,14,0.4) 45%, rgba(24,20,14,0.05) 100%)' }}
          />
          <div className="absolute inset-0 flex flex-col justify-end p-8 md:p-10">
            <span
              className="text-xs font-medium tracking-[0.18em] uppercase mb-3 block"
              style={{ color: '#B85C38' }}
            >
              {featured.tag}
            </span>
            <h3
              className="font-serif font-semibold leading-snug mb-3 max-w-lg"
              style={{ fontSize: 'clamp(1.5rem, 2.8vw, 2.1rem)', color: '#F5F1EB' }}
            >
              {featured.title}
            </h3>
            <p className="text-sm leading-relaxed mb-5 max-w-md" style={{ color: 'rgba(245,241,235,0.65)' }}>
              {featured.excerpt}
            </p>
            <div className="flex items-center gap-3 text-xs" style={{ color: 'rgba(245,241,235,0.48)' }}>
              <span>{featured.author}</span>
              <span>·</span>
              <span>{featured.readTime}</span>
            </div>
          </div>
        </a>

        {/* Sidebar stack */}
        <div className="flex flex-col divide-y divide-divider border-l border-divider">
          {stack.map(item => (
            <a
              key={item.id}
              href="#"
              className="group flex items-start gap-4 p-6 hover:bg-warm-mid transition-colors flex-1"
            >
              <div
                className="shrink-0 bg-warm-mid overflow-hidden"
                style={{ width: 72, height: 72, borderRadius: 2 }}
              >
                <img
                  src={item.image}
                  alt={item.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-xs font-medium tracking-[0.13em] uppercase text-terracotta block mb-1.5">
                  {item.tag}
                </span>
                <h4 className="font-serif text-base font-semibold text-ink leading-snug group-hover:text-terracotta transition-colors mb-2">
                  {item.title}
                </h4>
                <span className="text-xs text-muted">{item.date}</span>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  )
}

// ─── People Cards ─────────────────────────────────────────────────────────────

function PeopleCards() {
  return (
    <section className="bg-ink py-20 md:py-28">
      <div className="max-w-6xl mx-auto px-8">
        <div className="flex items-baseline justify-between mb-12">
          <div>
            <span
              className="text-xs font-medium tracking-[0.2em] uppercase mb-3 block"
              style={{ color: 'rgba(245,241,235,0.38)' }}
            >
              The Team
            </span>
            <h2 className="font-serif text-3xl md:text-4xl font-semibold text-cream">
              Our Contributors
            </h2>
          </div>
          <a
            href="#"
            className="hidden md:block text-sm font-medium text-terracotta hover:underline underline-offset-4"
          >
            All contributors →
          </a>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-6 md:gap-8">
          {PEOPLE.map(person => (
            <a
              key={person.id}
              href="#"
              className="group flex flex-col items-center text-center"
            >
              {/* Portrait */}
              <div
                className="relative mb-4 overflow-hidden rounded-full"
                style={{
                  width: 96,
                  height: 96,
                  boxShadow: '0 0 0 2px rgba(184,92,56,0)',
                  transition: 'box-shadow 0.3s ease',
                }}
              >
                <img
                  src={person.image}
                  alt={person.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div
                  className="absolute inset-0 rounded-full transition-opacity duration-300"
                  style={{
                    boxShadow: 'inset 0 0 0 2px rgba(184,92,56,0.6)',
                    opacity: 0,
                  }}
                />
              </div>

              <span className="font-serif text-sm font-semibold text-cream leading-snug mb-1 group-hover:text-terracotta transition-colors">
                {person.name}
              </span>
              <span
                className="text-xs font-medium tracking-[0.12em] uppercase mb-2"
                style={{ color: '#B85C38' }}
              >
                {person.role}
              </span>
              <p
                className="text-xs leading-relaxed"
                style={{ color: 'rgba(245,241,235,0.42)' }}
              >
                {person.bio}
              </p>
            </a>
          ))}
        </div>

        {/* Mobile "all contributors" link */}
        <div className="md:hidden mt-10 text-center">
          <a href="#" className="text-sm font-medium text-terracotta hover:underline underline-offset-4">
            All contributors →
          </a>
        </div>
      </div>
    </section>
  )
}

// ─── Footer ───────────────────────────────────────────────────────────────────

function Footer() {
  return (
    <footer className="bg-ink px-8 md:px-16 py-14">
      <div className="max-w-6xl mx-auto">
        <div
          className="grid md:grid-cols-4 gap-10 pb-10 border-b"
          style={{ borderColor: 'rgba(245,241,235,0.1)' }}
        >
          <div className="md:col-span-2">
            <span className="font-serif text-2xl font-semibold text-cream block mb-3">Atelier</span>
            <p className="text-sm leading-relaxed max-w-xs" style={{ color: 'rgba(245,241,235,0.48)' }}>
              An independent publication exploring design, craft, culture, and considered living since 2014.
            </p>
          </div>
          <div>
            <h4
              className="text-xs font-medium tracking-[0.15em] uppercase mb-5"
              style={{ color: 'rgba(245,241,235,0.32)' }}
            >
              Publication
            </h4>
            <ul className="space-y-2.5">
              {['Features', 'Culture', 'Design', 'Travel', 'Food'].map(l => (
                <li key={l}>
                  <a href="#" className="text-sm hover:text-cream transition-colors" style={{ color: 'rgba(245,241,235,0.52)' }}>
                    {l}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4
              className="text-xs font-medium tracking-[0.15em] uppercase mb-5"
              style={{ color: 'rgba(245,241,235,0.32)' }}
            >
              Company
            </h4>
            <ul className="space-y-2.5">
              {['About', 'Events', 'Shop', 'Advertise', 'Contact'].map(l => (
                <li key={l}>
                  <a href="#" className="text-sm hover:text-cream transition-colors" style={{ color: 'rgba(245,241,235,0.52)' }}>
                    {l}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div
          className="pt-6 flex flex-col md:flex-row items-center justify-between gap-4 text-xs"
          style={{ color: 'rgba(245,241,235,0.32)' }}
        >
          <span>© 2026 Atelier Publishing. All rights reserved.</span>
          <div className="flex gap-6">
            {['Privacy', 'Terms', 'Cookies'].map(l => (
              <a key={l} href="#" className="hover:text-cream transition-colors">{l}</a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  )
}

// ─── Root ─────────────────────────────────────────────────────────────────────

export default function App() {
  return (
    <div className="font-sans bg-cream text-ink min-h-screen">
      <Nav />
      <main className="pt-[73px]">
        <Highlights />
        <div className="max-w-6xl mx-auto px-8">
          <CardGrid />
          <VerticalList />
          <MagazineListing />
        </div>
        <ImageBanner />
        <div className="max-w-6xl mx-auto px-8">
          <EventsSection />
        </div>
        <PeopleCards />
        <div className="max-w-6xl mx-auto px-8">
          <FAQSection />
        </div>
        <CTASection />
      </main>
      <Footer />
    </div>
  )
}
