/**
 * Bag page. Cart state lives in the app store, which always mirrors whatever
 * the backend says, so quantity edits here are optimistic only in the sense
 * that the button spins until the server has confirmed.
 */

import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ShoeArt from '../components/ShoeArt'
import { lineColors } from '../format'
import { useApp } from '../store'

export default function Cart() {
  const { cart, setQty, removeItem, user } = useApp()
  const navigate = useNavigate()
  const [busyId, setBusyId] = useState(null)

  const items = cart?.items || []
  const totals = cart?.totals

  async function change(item, next) {
    setBusyId(item.id)
    try {
      if (next <= 0) await removeItem(item.id)
      else await setQty(item.id, next)
    } finally {
      setBusyId(null)
    }
  }

  if (!items.length) {
    return (
      <div className="shell page-body">
        <div className="empty-state">
          <div className="mark">Empty</div>
          <h1 style={{ fontSize: 24 }}>Your bag is waiting</h1>
          <p className="muted" style={{ maxWidth: '42ch' }}>
            {user
              ? 'Nothing in here yet. Pick a pair, build a colourway, and it will show up on this page.'
              : 'Sign in to see anything you saved earlier, or start browsing the latest drops.'}
          </p>
          <div className="row">
            <Link to="/shop" className="btn">Browse the shop</Link>
            {!user && <Link to="/login" className="btn btn-ghost">Sign in</Link>}
          </div>
        </div>
      </div>
    )
  }

  // How far off free delivery this bag is, used for the progress rail.
  const threshold = totals?.free_shipping_threshold_paise || 0
  const progress = threshold
    ? Math.min(100, Math.round((totals.subtotal_paise * 100) / threshold))
    : 100

  return (
    <div className="shell page-body">
      <div className="row-between" style={{ marginBottom: 26 }}>
        <h1 className="display" style={{ fontSize: 'clamp(34px, 5vw, 56px)' }}>Your bag</h1>
        <span className="muted">{totals?.item_count} item{totals?.item_count === 1 ? '' : 's'}</span>
      </div>

      <div className="cart-layout">
        <section className="panel">
          {items.map((item) => {
            const colors = lineColors(item)
            const custom = Object.keys(item.colorway || {}).length > 0
            const busy = busyId === item.id
            return (
              <article className="cart-line" key={item.id}>
                <div className="cart-thumb">
                  {item.image_url && !custom ? (
                    <img src={item.image_url} alt={item.name} className="cart-thumb-img" />
                  ) : (
                    <ShoeArt {...colors} />
                  )}
                </div>

                <div className="stack" style={{ gap: 7 }}>
                  <Link to={`/product/${item.slug}`} style={{ fontWeight: 700, fontSize: 16 }}>
                    {item.name}
                  </Link>
                  <span className="muted" style={{ fontSize: 13 }}>
                    UK {item.size} · &#8377;{item.price_display} each
                  </span>
                  {custom && (
                    <span className="row" style={{ gap: 7, fontSize: 12 }}>
                      <span className="muted">Custom build</span>
                      {['upper', 'accent', 'sole'].map((key) => (
                        <span className="swatch-dot" key={key}
                              style={{ background: colors[key] }} title={key} />
                      ))}
                    </span>
                  )}
                  <div className="row" style={{ gap: 14, marginTop: 4 }}>
                    <div className="qty-stepper">
                      <button type="button" disabled={busy}
                              onClick={() => change(item, item.qty - 1)}
                              aria-label={`Reduce quantity of ${item.name}`}>−</button>
                      <span className="value tabular">{item.qty}</span>
                      <button type="button" disabled={busy || item.qty >= 10}
                              onClick={() => change(item, item.qty + 1)}
                              aria-label={`Increase quantity of ${item.name}`}>+</button>
                    </div>
                    <button type="button" className="link-underline"
                            style={{ fontSize: 12.5 }} disabled={busy}
                            onClick={() => change(item, 0)}>
                      Remove
                    </button>
                  </div>
                </div>

                <strong className="tabular" style={{ fontSize: 16, whiteSpace: 'nowrap' }}>
                  &#8377;{item.line_total_display}
                </strong>
              </article>
            )
          })}
        </section>

        <aside className="panel panel-tight stack" style={{ gap: 4 }}>
          <h2 style={{ marginBottom: 10 }}>Summary</h2>

          <div className="summary-row">
            <span className="muted">Subtotal</span>
            <span className="tabular">&#8377;{totals.subtotal_display}</span>
          </div>
          <div className="summary-row">
            <span className="muted">Delivery</span>
            <span className="tabular">
              {totals.shipping_paise === 0 ? 'FREE' : `₹${totals.shipping_display}`}
            </span>
          </div>
          <div className="summary-row">
            <span className="muted">GST ({totals.gst_percent}%)</span>
            <span className="tabular">&#8377;{totals.tax_display}</span>
          </div>
          <div className="summary-row total">
            <span>Total</span>
            <span className="tabular">&#8377;{totals.total_display}</span>
          </div>

          {totals.shipping_paise > 0 ? (
            <div className="stack" style={{ gap: 8, marginTop: 14 }}>
              <div className="progress-rail">
                <span style={{ width: `${progress}%` }} />
              </div>
              <span className="muted" style={{ fontSize: 12.5 }}>
                Spend &#8377;{totals.free_shipping_threshold_display} to unlock free delivery.
              </span>
            </div>
          ) : (
            <span className="muted" style={{ fontSize: 12.5, marginTop: 12 }}>
              Free delivery applied.
            </span>
          )}

          <button type="button" className="btn btn-lg" style={{ marginTop: 20, width: '100%' }}
                  onClick={() => navigate('/checkout')}>
            Checkout
          </button>
          <Link to="/shop" className="link-underline"
                style={{ fontSize: 12.5, justifySelf: 'center', marginTop: 12 }}>
            Keep shopping
          </Link>
        </aside>
      </div>
    </div>
  )
}
