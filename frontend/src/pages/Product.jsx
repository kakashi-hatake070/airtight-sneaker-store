/**
 * Product page: 3D interactive viewer & Nike Studio Photography on the left,
 * buying controls and customiser on the right.
 */

import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, ApiError } from '../api'
import ShoeViewer from '../three/ShoeViewer'
import { useApp } from '../store'

const PALETTES = {
  upper: ['#f5f3ef', '#ffffff', '#1c1c1f', '#e4e4e7', '#fde68a', '#bfdbfe', '#fecdd3', '#a7f3d0'],
  accent: ['#111111', '#6d28d9', '#1d4ed8', '#dc2626', '#f97316', '#10b981', '#0ea5e9', '#db2777'],
  sole: ['#ffffff', '#f4f4f5', '#26262a', '#fed7aa', '#e0f2fe', '#ecfdf5', '#fee2e2', '#d9dde5'],
}

const PART_LABELS = { upper: 'Upper', accent: 'Side panel & laces', sole: 'Midsole' }

const ACCORDION_STATIC = [
  ['Authenticity & Nike Heritage',
   'Original silhouettes featuring genuine Air-Sole / Max Air / Zoom Air responsive cushioning, premium grain leather or ventilated engineered mesh, and signature Nike craftsmanship.'],
  ['Delivery & returns',
   'Dispatched within 48 hours. Free delivery on orders over ₹9,999, otherwise ₹199. Unworn pairs can be returned within 30 days in their original box.'],
  ['How the 3D viewer & customiser work',
   'The shoe is generated in your browser with Three.js from a set of extruded outlines. Drag to spin it 360°, or click any panel to jump to that part in the customiser. Switch to "Studio Photo" anytime to inspect the authentic Nike photography.'],
]

export default function Product() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { user, addToCart, toast } = useApp()

  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [viewMode, setViewMode] = useState('photo') // '3d' | 'photo'
  const [colors, setColors] = useState(null)
  const [part, setPart] = useState('accent')
  const [size, setSize] = useState('')
  const [qty, setQty] = useState(1)
  const [adding, setAdding] = useState(false)
  const [openPanel, setOpenPanel] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setSize('')
    setQty(1)
    api.product(slug)
      .then(({ product: found }) => {
        if (cancelled) return
        setProduct(found)
        setColors({
          upper: found.upper_color,
          accent: found.accent_color,
          sole: found.sole_color,
        })
        setError('')
      })
      .catch((err) => { if (!cancelled) setError(err.message) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [slug])

  const defaults = useMemo(
    () => (product
      ? { upper: product.upper_color, accent: product.accent_color, sole: product.sole_color }
      : null),
    [product],
  )

  const isCustom = useMemo(() => {
    if (!colors || !defaults) return false
    return Object.keys(defaults).some((key) => defaults[key] !== colors[key])
  }, [colors, defaults])

  const selectedStock = useMemo(() => {
    if (!product || !size) return 0
    return product.sizes.find((s) => s.size === size)?.stock || 0
  }, [product, size])

  async function handleAdd() {
    if (!user) {
      toast('Please sign in to add items to your bag.', 'bad')
      navigate('/login', { state: { from: `/product/${slug}` } })
      return
    }
    if (!size) {
      toast('Choose a size first.', 'bad')
      return
    }
    setAdding(true)
    try {
      await addToCart({
        product_id: product.id,
        size,
        qty,
        colorway: isCustom ? colors : {},
      })
      toast(isCustom ? 'Your custom pair is in the bag.' : 'Added to your bag.', 'good')
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Could not add that to your bag.'
      toast(message, 'bad')
    } finally {
      setAdding(false)
    }
  }

  function handleColorChange(partKey, hex) {
    setColors((prev) => ({ ...prev, [partKey]: hex }))
    // If user interacts with colorway palette while in photo mode, switch to 3D so they see the result immediately
    if (viewMode !== '3d') {
      setViewMode('3d')
    }
  }

  if (loading) {
    return (
      <div className="shell page-body">
        <div className="product-layout">
          <div className="skeleton" style={{ height: 560 }} />
          <div className="stack">
            <div className="skeleton" style={{ height: 40 }} />
            <div className="skeleton" style={{ height: 26, width: '50%' }} />
            <div className="skeleton" style={{ height: 200 }} />
          </div>
        </div>
      </div>
    )
  }

  if (error || !product) {
    return (
      <div className="shell page-body">
        <div className="empty-state">
          <div className="mark">404</div>
          <p className="muted">{error || 'That shoe does not exist.'}</p>
          <Link to="/shop" className="btn">Back to the shop</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="shell page-body">
      <nav className="row muted" style={{ fontSize: 13, marginBottom: 22 }}>
        <Link to="/shop" className="link-underline">Shop</Link>
        <span aria-hidden="true">/</span>
        <span>{product.name}</span>
      </nav>

      <div className="product-layout">
        {/* Left Side: Dual 3D / Studio Photo Presentation */}
        <div className="viewer-container">
          {/* Mode Switcher Tabs */}
          <div className="view-mode-bar">
            {product.image_url && (
              <button
                type="button"
                className={`view-mode-tab ${viewMode === 'photo' ? 'active' : ''}`}
                onClick={() => setViewMode('photo')}
              >
                <span className="tab-icon">✦</span> Nike HD Photography
              </button>
            )}
            <button
              type="button"
              className={`view-mode-tab ${viewMode === '3d' ? 'active' : ''}`}
              onClick={() => setViewMode('3d')}
            >
              <span className="tab-icon">↺</span> 3D Studio & Customizer
            </button>
          </div>

          {viewMode === '3d' ? (
            <ShoeViewer
              colors={colors}
              mid={product.slug.includes('mid') || product.slug.includes('high')}
              watermark={product.subtitle}
              onPickPart={setPart}
            />
          ) : (
            <div className="photo-stage fade-up">
              <div className="photo-stage-watermark" aria-hidden="true">
                {product.name}
              </div>
              <div className="photo-stage-badge">
                <span>Official Nike Drop</span>
              </div>
              <img
                src={product.image_url}
                alt={product.name}
                className="photo-stage-img"
              />
              <div className="photo-stage-shadow" aria-hidden="true" />
              <div className="photo-stage-info">
                <span>Colorway: <strong>{product.subtitle}</strong></span>
                <button
                  type="button"
                  className="link-underline"
                  style={{ fontSize: 13 }}
                  onClick={() => setViewMode('3d')}
                >
                  Open in 3D Customizer →
                </button>
              </div>
            </div>
          )}

          {/* Quick Preview Thumbnails Bar */}
          <div className="viewer-thumbs">
            <button
              type="button"
              className={`thumb-btn ${viewMode === '3d' ? 'active' : ''}`}
              onClick={() => setViewMode('3d')}
              aria-label="Switch to 3D View"
            >
              <div className="thumb-label">3D Customizer</div>
              <div className="thumb-swatches">
                <span style={{ background: colors.upper }} />
                <span style={{ background: colors.accent }} />
                <span style={{ background: colors.sole }} />
              </div>
            </button>

            {product.image_url && (
              <button
                type="button"
                className={`thumb-btn thumb-photo ${viewMode === 'photo' ? 'active' : ''}`}
                onClick={() => setViewMode('photo')}
                aria-label="Switch to Studio Photo"
              >
                <img src={product.image_url} alt="Thumbnail" />
                <div className="thumb-label">Nike Studio HD</div>
              </button>
            )}
          </div>
        </div>

        {/* Right Side: Product Details & Buying Controls */}
        <div className="detail">
          <span className="eyebrow">
            {product.category} · {product.rating.toFixed(1)} ★
          </span>
          <h1 className="display">{product.name}</h1>
          <p className="muted" style={{ marginTop: 8 }}>{product.subtitle}</p>

          <div className="price-row tabular">
            <span className="now">&#8377;{product.price_display}</span>
            {product.discount_percent > 0 && (
              <>
                <span className="was">&#8377;{product.mrp_display}</span>
                <span className="off">{product.discount_percent}% off</span>
              </>
            )}
          </div>
          <p className="muted" style={{ fontSize: 12.5 }}>
            Inclusive price shown before 18% GST, calculated at checkout.
          </p>

          {/* ---- colourway customiser ---- */}
          <div className="customiser" style={{ marginTop: 30 }}>
            <div className="row-between">
              <span className="eyebrow">Build your colourway</span>
              {isCustom && (
                <button type="button" className="link-underline" style={{ fontSize: 12 }}
                        onClick={() => setColors(defaults)}>
                  Reset to {product.subtitle}
                </button>
              )}
            </div>

            <div className="part-tabs">
              {Object.entries(PART_LABELS).map(([key, label]) => (
                <button key={key} type="button"
                        className={`chip ${part === key ? 'on' : ''}`}
                        onClick={() => { setPart(key); setViewMode('3d') }}>
                  {label}
                </button>
              ))}
            </div>

            <div className="palette">
              {PALETTES[part].map((hex) => (
                <button key={hex} type="button"
                        className={colors[part] === hex ? 'on' : ''}
                        style={{ background: hex }}
                        aria-label={`Set ${PART_LABELS[part]} to ${hex}`}
                        onClick={() => handleColorChange(part, hex)} />
              ))}
            </div>
            <p className="muted" style={{ fontSize: 12.5 }}>
              Tip: click a panel on the 3D shoe itself to jump straight to it.
            </p>
          </div>

          {/* ---- size ---- */}
          <div className="stack" style={{ marginTop: 30 }}>
            <div className="row-between">
              <span className="eyebrow">Select size (UK)</span>
              <span className="muted" style={{ fontSize: 12 }}>
                {size ? `${selectedStock} left in ${size}` : 'Size guide'}
              </span>
            </div>
            <div className="size-grid">
              {product.sizes.map((option) => (
                <button key={option.size} type="button"
                        className={`size-cell ${size === option.size ? 'on' : ''}`}
                        disabled={option.stock === 0}
                        title={option.stock === 0 ? 'Sold out' : `${option.stock} in stock`}
                        onClick={() => setSize(option.size)}>
                  {option.size}
                </button>
              ))}
            </div>
          </div>

          {/* ---- quantity and add ---- */}
          <div className="row" style={{ marginTop: 26, gap: 16, flexWrap: 'wrap' }}>
            <div className="qty-stepper">
              <button type="button" onClick={() => setQty((n) => Math.max(1, n - 1))}
                      disabled={qty <= 1} aria-label="Decrease quantity">−</button>
              <span className="value tabular">{qty}</span>
              <button type="button"
                      onClick={() => setQty((n) => Math.min(10, selectedStock || 10, n + 1))}
                      disabled={qty >= Math.min(10, selectedStock || 10)}
                      aria-label="Increase quantity">+</button>
            </div>
            <button type="button" className="btn btn-lg" style={{ flex: 1, minWidth: 200 }}
                    onClick={handleAdd} disabled={adding || !product.in_stock}>
              {adding && <span className="spinner" />}
              {product.in_stock ? 'Add to bag' : 'Sold out'}
            </button>
          </div>

          {!user && (
            <p className="muted" style={{ fontSize: 12.5, marginTop: 12 }}>
              You will be asked to sign in before the pair is saved to your bag.
            </p>
          )}

          {/* ---- details ---- */}
          <div className="accordion" style={{ marginTop: 36 }}>
            {[['Description', product.description], ...ACCORDION_STATIC].map(
              ([title, body], index) => (
                <div className="accordion-item" key={title}>
                  <button type="button" className="accordion-head"
                          aria-expanded={openPanel === index}
                          onClick={() => setOpenPanel(openPanel === index ? -1 : index)}>
                    {title}
                    <span aria-hidden="true">{openPanel === index ? '−' : '+'}</span>
                  </button>
                  {openPanel === index && <div className="accordion-body">{body}</div>}
                </div>
              ),
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
