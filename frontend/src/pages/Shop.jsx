
/** Catalogue page with category filters and a debounced search box. */

import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../api'
import ProductCard from '../components/ProductCard'

const CATEGORIES = [
  ['all', 'Everything'], ['men', 'Men'], ['women', 'Women'],
  ['kids', 'Kids'], ['unisex', 'Unisex'],
]

export default function Shop() {
  const [params, setParams] = useSearchParams()
  const category = params.get('category') || 'all'

  const [search, setSearch] = useState(params.get('search') || '')
  const [debounced, setDebounced] = useState(search)
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Wait for a pause in typing before querying, so one search does not fire a
  // request per keystroke.
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search), 280)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    api.products({ category, search: debounced })
      .then(({ products: list }) => {
        if (cancelled) return
        setProducts(list)
        setError('')
      })
      .catch((err) => { if (!cancelled) setError(err.message) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [category, debounced])

  function chooseCategory(next) {
    const updated = new URLSearchParams(params)
    updated.set('category', next)
    setParams(updated, { replace: true })
  }

  return (
    <div className="shell page-body">
      <div className="section-head">
        <div>
          <span className="eyebrow">{products.length} styles</span>
          <h2 className="display">All footwear</h2>
        </div>
        <div className="search-field">
          <span aria-hidden="true" className="muted">&#9906;</span>
          <input value={search} onChange={(event) => setSearch(event.target.value)}
                 placeholder="Search Vertex, Apex, Halo…" aria-label="Search products" />
        </div>
      </div>

      <div className="filters" style={{ marginBottom: 34 }}>
        {CATEGORIES.map(([value, label]) => (
          <button key={value} type="button"
                  className={`chip ${category === value ? 'on' : ''}`}
                  onClick={() => chooseCategory(value)}>
            {label}
          </button>
        ))}
      </div>

      {error && <div className="notice error" style={{ marginBottom: 24 }}>{error}</div>}

      {loading ? (
        <div className="grid-products">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="skeleton" style={{ height: 380 }} />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="empty-state">
          <div className="mark">Nothing here</div>
          <p className="muted">No shoes match that search. Try a different word.</p>
          <button type="button" className="btn btn-ghost"
                  onClick={() => { setSearch(''); chooseCategory('all') }}>
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid-products">
          {products.map((product) => (
            <ProductCard key={product.slug} product={product} />
          ))}
        </div>
      )}
    </div>
  )
}
