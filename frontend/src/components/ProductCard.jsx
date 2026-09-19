import { useState } from 'react'
import { Link } from 'react-router-dom'
import ShoeArt from './ShoeArt'

/** One product tile in the shop grid. */
export default function ProductCard({ product }) {
  const [imgError, setImgError] = useState(false)
  const soldOut = !product.in_stock

  return (
    <Link to={`/product/${product.slug}`} className="card fade-up">
      <div className="card-media">
        {soldOut ? (
          <span className="badge sold">Sold out</span>
        ) : (
          product.badge && <span className="badge">{product.badge}</span>
        )}
        {product.discount_percent > 0 && (
          <span className="badge save">{product.discount_percent}% off</span>
        )}
        
        {product.image_url && !imgError ? (
          <div className="card-photo-wrap">
            <img
              src={product.image_url}
              alt={product.name}
              className="card-photo"
              loading="lazy"
              onError={() => setImgError(true)}
            />
            <div className="card-photo-shadow" aria-hidden="true" />
          </div>
        ) : (
          <ShoeArt
            upper={product.upper_color}
            accent={product.accent_color}
            sole={product.sole_color}
          />
        )}
        <div className="watermark" aria-hidden="true">{product.subtitle}</div>
        <span className="card-3d-hint" aria-hidden="true">3D + Photo</span>
      </div>

      <div className="card-body">
        <span className="eyebrow">{product.category}</span>
        <h3>{product.name}</h3>
        <span className="muted" style={{ fontSize: 13.5 }}>{product.subtitle}</span>
        <div className="card-price tabular">
          <span className="now">&#8377;{product.price_display}</span>
          {product.mrp_display && product.discount_percent > 0 && (
            <span className="was">&#8377;{product.mrp_display}</span>
          )}
        </div>
        <div className="swatches" aria-hidden="true">
          <span className="swatch-dot" style={{ background: product.upper_color }} />
          <span className="swatch-dot" style={{ background: product.accent_color }} />
          <span className="swatch-dot" style={{ background: product.sole_color }} />
        </div>
      </div>
    </Link>
  )
}
