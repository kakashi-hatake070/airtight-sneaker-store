/**
 * Landing page.
 *
 * Professional, high-fashion Nike storefront with clean typography,
 * photorealistic floating hero sneaker, editorial lookbook, and product catalogue.
 */

import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import Marquee from '../components/Marquee'
import ProductCard from '../components/ProductCard'
import HeroRealSneaker from '../components/HeroRealSneaker'
import Hero3D from '../three/Hero3D'
import EditorialLookbook from '../components/EditorialLookbook'
import { useApp } from '../store'

const FEATURES = [
  ['01', 'Authentic Nike Photography', 'High-definition studio photography showcasing real texture, stitching, and colorways.'],
  ['02', 'Interactive 3D Customizer', 'Switch to the 3D studio lab to spin 360 degrees and test custom colorways.'],
  ['03', 'Streetwear Culture Vault', 'Curated editorial lookbooks and lifestyle drops from Tokyo to Brooklyn.'],
  ['04', 'UPI & Instant Gateway', 'Scan live UPI QR codes, pay with test cards via Luhn validation, or choose Cash on Delivery.'],
]

const ART_SHOWCASE = [
  {
    image: '/images/nike-art-graffiti.png',
    title: 'Graffiti Drop',
    subtitle: 'Streetwear Fusion',
    description: 'Dynamic explosion of typography and flame geometry celebrating sneaker art.',
    link: '/shop?category=men',
  },
  {
    image: '/images/nike-art-poster.png',
    title: 'Air Max Rocket',
    subtitle: 'Gravity Defying Tech',
    description: 'Iconic Air Max silhouette reimagined with futuristic propulsion aesthetics.',
    link: '/shop?category=women',
  },
  {
    image: '/images/nike-art-hanging.png',
    title: 'Heritage Kicks',
    subtitle: 'Original Bred High',
    description: 'The legendary Air Jordan 1 silhouette suspended in street basketball lore.',
    link: '/shop?category=unisex',
  },
]

export default function Home() {
  const [products, setProducts] = useState([])
  const [error, setError] = useState('')
  const [active, setActive] = useState(0)
  const [heroMode, setHeroMode] = useState('real') // 'real' | '3d'
  const { toast } = useApp()

  useEffect(() => {
    let cancelled = false
    api.products()
      .then(({ products: list }) => {
        if (!cancelled) setProducts(list)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })
    return () => { cancelled = true }
  }, [])

  const heroProducts = useMemo(() => products.slice(0, 5), [products])
  const hero = heroProducts[active] || null

  // Rotate the hero product every 7 seconds until the visitor picks one.
  const [userChose, setUserChose] = useState(false)
  useEffect(() => {
    if (userChose || heroProducts.length < 2) return undefined
    const timer = setInterval(
      () => setActive((index) => (index + 1) % heroProducts.length), 7000,
    )
    return () => clearInterval(timer)
  }, [userChose, heroProducts.length])

  const heroColors = hero
    ? { upper: hero.upper_color, accent: hero.accent_color, sole: hero.sole_color }
    : { upper: '#f4f4f5', accent: '#1d4ed8', sole: '#ffffff' }

  const headline = hero ? hero.name.replace('AIRTIGHT x ', '') : 'Nike Air Jordan'

  useEffect(() => {
    if (error) toast(error, 'bad')
  }, [error, toast])

  return (
    <>
      <section className="hero">
        {/* Subtle Atmospheric Watermark - Clean outlined ghost text that stays strictly in background */}
        <div className="hero-watermark" aria-hidden="true">
          <span className="watermark-top">AIRTIGHT</span>
          <span className="watermark-bottom">{headline}</span>
        </div>

        {/* Center / Right Hero Presentation */}
        <div className="hero-visual">
          {heroMode === 'real' ? (
            <HeroRealSneaker product={hero} headline={headline} />
          ) : (
            <Hero3D colors={heroColors} mid={hero?.slug?.includes('mid') || hero?.slug?.includes('high')} />
          )}
        </div>

        {/* Hero Top Controls */}
        <div className="hero-top-bar">
          <div className="hero-drop-pill">
            <span className="drop-indicator-dot" />
            <span>DROP {String(active + 1).padStart(2, '0')} / {String(heroProducts.length).padStart(2, '0')}</span>
            <span className="drop-divider">|</span>
            <span className="drop-tag">{hero ? hero.category?.toUpperCase() : 'VAULT'}</span>
          </div>

          <div className="hero-mode-switch">
            <button
              type="button"
              className={`mode-btn ${heroMode === 'real' ? 'active' : ''}`}
              onClick={() => setHeroMode('real')}
            >
              📸 Real HD Photo
            </button>
            <button
              type="button"
              className={`mode-btn ${heroMode === '3d' ? 'active' : ''}`}
              onClick={() => setHeroMode('3d')}
            >
              🎨 3D Customizer
            </button>
          </div>
        </div>

        {/* Hero Left Editorial Info Card */}
        <div className="hero-card fade-up">
          <div className="hero-card-brand">
            <img src="/images/nike-logo.png" alt="Nike" className="hero-brand-logo" />
            <span className="hero-card-tag">{hero ? hero.subtitle : 'Engineered Footwear'}</span>
          </div>

          <h1 className="hero-card-title">
            {hero ? hero.name : 'Nike Air Jordan 1'}
          </h1>

          <div className="hero-card-pricing">
            <span className="hero-price-now">₹{hero ? hero.price_display : '15,499.00'}</span>
            {hero?.mrp_display && (
              <span className="hero-price-was">₹{hero.mrp_display}</span>
            )}
            {hero?.badge && (
              <span className="hero-badge-pill">{hero.badge}</span>
            )}
          </div>

          <p className="hero-card-desc">
            {hero
              ? hero.description
              : 'Engineered high-top silhouette in premium tumbled leather with responsive Air cushioning.'}
          </p>

          <div className="hero-card-actions">
            <Link className="btn btn-lg hero-cta-btn" to={hero ? `/product/${hero.slug}` : '/shop'}>
              Shop This Pair →
            </Link>
            <Link className="btn btn-ghost btn-lg" to="/shop">
              Explore Collection
            </Link>
          </div>

          {/* Quick Swatches Preview */}
          {hero && (
            <div className="hero-swatches-preview">
              <span className="swatch-label">Colorway:</span>
              <span className="hero-swatch-dot" style={{ background: hero.upper_color }} title="Upper" />
              <span className="hero-swatch-dot" style={{ background: hero.accent_color }} title="Accent" />
              <span className="hero-swatch-dot" style={{ background: hero.sole_color }} title="Sole" />
            </div>
          )}
        </div>

        {/* Drop Switcher Dots on Right */}
        {heroProducts.length > 1 && (
          <div className="hero-dots">
            {heroProducts.map((item, index) => (
              <button
                key={item.slug}
                type="button"
                className={index === active ? 'on' : ''}
                aria-label={`Show ${item.name}`}
                onClick={() => { setActive(index); setUserChose(true) }}
              />
            ))}
          </div>
        )}

        <div className="scroll-hint">Scroll to explore</div>
      </section>

      <Marquee items={['Authentic Nike Photography', 'Editorial Lookbook', '3D Interactive Viewer',
                       'Build Your Colourway', 'Instant UPI QR Codes', 'Free Delivery Over ₹9,999']} />

      <div className="shell page-body">
        {/* Authentic Nike Editorial Lookbook */}
        <EditorialLookbook />

        {/* Collection Grid */}
        <section className="section">
          <div className="section-head">
            <div>
              <span className="eyebrow">The 2026 Vault</span>
              <h2 className="display">Iconic drops &amp; new heat</h2>
            </div>
            <Link to="/shop" className="link-underline">View all {products.length} styles →</Link>
          </div>

          {error && <div className="notice error">{error}</div>}

          <div className="grid-products">
            {products.length === 0 && !error
              ? Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="skeleton" style={{ height: 380 }} />
                ))
              : products.slice(0, 8).map((product) => (
                  <ProductCard key={product.slug} product={product} />
                ))}
          </div>
        </section>

        {/* Nike Sneaker Culture Art Showcase */}
        <section className="section">
          <div className="section-head">
            <div>
              <span className="eyebrow">Art &amp; Innovation</span>
              <h2 className="display">Sneaker culture gallery</h2>
            </div>
          </div>
          <div className="art-grid">
            {ART_SHOWCASE.map((item) => (
              <Link key={item.title} to={item.link} className="art-card fade-up">
                <div className="art-media">
                  <img src={item.image} alt={item.title} className="art-img" loading="lazy" />
                  <div className="art-overlay" />
                </div>
                <div className="art-body">
                  <span className="eyebrow">{item.subtitle}</span>
                  <h3>{item.title}</h3>
                  <p className="muted" style={{ fontSize: 13.5 }}>{item.description}</p>
                  <span className="link-underline" style={{ marginTop: 8, fontSize: 13 }}>
                    Explore Category →
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Feature Grid */}
        <section className="section">
          <div className="section-head">
            <div>
              <span className="eyebrow">The AIRTIGHT Standard</span>
              <h2 className="display">Engineered down to the millimeter</h2>
            </div>
          </div>
          <div className="feature-grid">
            {FEATURES.map(([num, title, body]) => (
              <article key={num} className="feature">
                <span className="num">{num}</span>
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </>
  )
}
