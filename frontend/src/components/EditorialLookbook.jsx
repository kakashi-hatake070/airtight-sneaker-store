import { useState } from 'react'
import { Link } from 'react-router-dom'

const LOOKBOOK_STORIES = [
  {
    id: 'tokyo-neon',
    category: 'Streetwear',
    tag: 'Night Culture',
    title: 'Tokyo After Dark: Roshe & Street Lights',
    subtitle: 'Cyberpunk Neon Nights',
    description: 'Captured under the neon signs of Shibuya. The black silhouette reflects electric cyan and magenta tones.',
    image: '/images/editorial-neon-night.jpg',
    aspect: 'tall',
    link: '/shop?category=men',
  },
  {
    id: 'af1-flatlay',
    category: 'Apparel',
    tag: 'Monochrome',
    title: 'The Air Force 1 Uniform',
    subtitle: 'Triple White Heritage',
    description: 'Pristine white leather paired with minimalist Nike Dri-FIT streetwear essentials.',
    image: '/images/editorial-af1-apparel.jpg',
    aspect: 'square',
    link: '/shop?category=unisex',
  },
  {
    id: 'flyknit-float',
    category: 'Innovation',
    tag: 'Zero Gravity',
    title: 'Free Flyknit Levitation',
    subtitle: 'Natural Motion Tech',
    description: 'Suspended in space. Featherweight knit construction with siped flexible sole geometry.',
    image: '/images/editorial-floating-flyknit.jpg',
    aspect: 'wide',
    link: '/shop?category=men',
  },
  {
    id: 'onfoot-daily',
    category: 'On-Foot',
    tag: 'Daily Heat',
    title: 'Asphalt & Air: Janoski Max',
    subtitle: 'Pavement Engineered',
    description: 'Breathable engineered mesh with visible heel Air cushioning built for street skate and daily rotation.',
    image: '/images/editorial-onfoot-street.jpg',
    aspect: 'wide',
    link: '/shop?category=men',
  },
  {
    id: 'airmax-green',
    category: 'Heritage',
    tag: '1987 Icon',
    title: 'Air Max 1 Chlorophyll',
    subtitle: 'Tinker Hatfield Revolution',
    description: 'The shoe that exposed the Air bag to the world. Reimagined in lush chlorophyll green and neutral grey.',
    image: '/images/editorial-airmax1-green.jpg',
    aspect: 'square',
    link: '/shop?category=unisex',
  },
  {
    id: 'heel-craft',
    category: 'Craft',
    tag: 'Minimalism',
    title: 'Embroidered Heritage',
    subtitle: 'Precision Stitching',
    description: 'Bold red vintage Nike typography stitched on deep suede heel collars.',
    image: '/images/editorial-heel-detail.jpg',
    aspect: 'tall',
    link: '/shop?category=women',
  },
]

const CATEGORIES = ['All Stories', 'Streetwear', 'On-Foot', 'Innovation', 'Heritage']

const ASPECT_MAP = {
  tall: 'lookbook-tall',
  wide: 'lookbook-wide',
  square: 'lookbook-square',
}

export default function EditorialLookbook() {
  const [selectedCat, setSelectedCat] = useState('All Stories')

  const filtered = selectedCat === 'All Stories'
    ? LOOKBOOK_STORIES
    : LOOKBOOK_STORIES.filter((s) => s.category === selectedCat)

  return (
    <section className="section lookbook-section">
      <div className="section-head">
        <div>
          <span className="eyebrow">Real Photography &middot; Street Culture</span>
          <h2 className="display">Nike Editorial Lookbook</h2>
        </div>

        {/* Filter Pills */}
        <div className="filters">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`chip ${selectedCat === cat ? 'on' : ''}`}
              onClick={() => setSelectedCat(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Masonry-Style Editorial Grid */}
      <div className="lookbook-grid">
        {filtered.map((item) => (
          <Link
            key={item.id}
            to={item.link}
            className={`lookbook-card ${ASPECT_MAP[item.aspect] || 'lookbook-square'} fade-up`}
          >
            <div className="lookbook-media">
              <img
                src={item.image}
                alt={item.title}
                className="lookbook-img"
                loading="lazy"
              />
              <div className="lookbook-gradient" />
              <span className="lookbook-tag">{item.tag}</span>
            </div>

            <div className="lookbook-content">
              <span className="eyebrow">{item.subtitle}</span>
              <h3 className="lookbook-title">{item.title}</h3>
              <p className="lookbook-desc">{item.description}</p>
              <span className="lookbook-cta">Shop Style &rarr;</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}
