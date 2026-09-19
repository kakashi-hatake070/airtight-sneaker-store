/**
 * A single order, laid out like a receipt. Names and prices come from the
 * order_items snapshot taken at checkout, so this page shows what was actually
 * bought even if the product has since been renamed or repriced.
 */

import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ShoeArt from '../components/ShoeArt'
import { api } from '../api'
import { formatDate, lineColors } from '../format'

const STATUS_COPY = {
  paid: 'Payment received. Your order is being prepared for dispatch.',
  payment_failed: 'The payment did not go through, so nothing has been dispatched.',
  pending: 'We are still waiting for this payment to complete.',
}

export default function OrderDetail() {
  const { orderNo } = useParams()
  const [order, setOrder] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setOrder(null)
    api.order(orderNo)
      .then((data) => { if (!cancelled) setOrder(data.order) })
      .catch((err) => { if (!cancelled) setError(err.message) })
    return () => { cancelled = true }
  }, [orderNo])

  if (error) {
    return (
      <div className="shell page-body">
        <div className="empty-state">
          <div className="mark">404</div>
          <p className="muted">{error}</p>
          <Link to="/orders" className="btn">Back to your orders</Link>
        </div>
      </div>
    )
  }

  if (!order) {
    return (
      <div className="shell page-body">
        <div className="skeleton" style={{ height: 420 }} />
      </div>
    )
  }

  const payment = order.payment

  return (
    <div className="shell page-body">
      <nav className="row muted" style={{ fontSize: 13, marginBottom: 20 }}>
        <Link to="/orders" className="link-underline">Orders</Link>
        <span aria-hidden="true">/</span>
        <span className="tabular">{order.order_no}</span>
      </nav>

      <div className="cart-layout">
        <section className="panel stack" style={{ gap: 20 }}>
          <div className="order-head">
            <div className="stack" style={{ gap: 6 }}>
              <h1 className="tabular" style={{ fontSize: 26 }}>{order.order_no}</h1>
              <span className="muted" style={{ fontSize: 13 }}>
                Placed {formatDate(order.created_at)}
              </span>
            </div>
            <span className={`status-pill ${order.status}`}>
              {order.status.replace('_', ' ')}
            </span>
          </div>

          <p className="muted" style={{ fontSize: 13.5 }}>
            {STATUS_COPY[order.status] || ''}
          </p>

          <div>
            {order.items.map((item) => {
              const colors = lineColors(item)
              return (
                <div className="receipt-line" key={item.id}>
                  <div className="cart-thumb" style={{ padding: 6 }}>
                    {item.image_url && !Object.keys(item.colorway || {}).length ? (
                      <img src={item.image_url} alt={item.name} className="cart-thumb-img" />
                    ) : (
                      <ShoeArt {...colors} />
                    )}
                  </div>
                  <div className="stack" style={{ gap: 4 }}>
                    <strong style={{ fontSize: 14.5 }}>{item.name}</strong>
                    <span className="muted" style={{ fontSize: 12.5 }}>
                      UK {item.size} · qty {item.qty} · &#8377;{item.unit_price_display} each
                      {Object.keys(item.colorway || {}).length > 0 && ' · custom colourway'}
                    </span>
                  </div>
                  <strong className="tabular">&#8377;{item.line_total_display}</strong>
                </div>
              )
            })}
          </div>

          {order.status === 'payment_failed' && (
            <Link to="/shop" className="btn btn-ghost" style={{ justifySelf: 'start' }}>
              Shop again
            </Link>
          )}
        </section>

        <aside className="stack" style={{ gap: 18 }}>
          <div className="panel panel-tight stack" style={{ gap: 4 }}>
            <h2 style={{ marginBottom: 8, fontSize: 18 }}>Payment</h2>
            <div className="summary-row">
              <span className="muted">Subtotal</span>
              <span className="tabular">&#8377;{order.subtotal_display}</span>
            </div>
            <div className="summary-row">
              <span className="muted">Delivery</span>
              <span className="tabular">
                {order.shipping_paise === 0 ? 'FREE' : `₹${order.shipping_display}`}
              </span>
            </div>
            <div className="summary-row">
              <span className="muted">GST</span>
              <span className="tabular">&#8377;{order.tax_display}</span>
            </div>
            <div className="summary-row total">
              <span>Total</span>
              <span className="tabular">&#8377;{order.total_display}</span>
            </div>

            {payment && (
              <div className="stack" style={{ gap: 6, marginTop: 16, fontSize: 13 }}>
                <span className="muted">Method</span>
                <strong>
                  {payment.method === 'card'
                    ? `${payment.card_brand || 'Card'} ending ${payment.card_last4}`
                    : payment.method === 'upi'
                      ? `UPI · ${payment.upi_id}`
                      : 'Cash on delivery'}
                </strong>
                {payment.reference && (
                  <>
                    <span className="muted">Reference</span>
                    <strong className="tabular">{payment.reference}</strong>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="panel panel-tight stack" style={{ gap: 6 }}>
            <h2 style={{ marginBottom: 8, fontSize: 18 }}>Delivering to</h2>
            <strong style={{ fontSize: 14 }}>{order.ship_name}</strong>
            <span className="muted" style={{ fontSize: 13, lineHeight: 1.6 }}>
              {order.ship_address}<br />
              {order.ship_city} — {order.ship_pincode}<br />
              {order.ship_phone}
            </span>
          </div>
        </aside>
      </div>
    </div>
  )
}
