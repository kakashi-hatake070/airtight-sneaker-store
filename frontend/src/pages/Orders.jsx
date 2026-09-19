/**
 * Order history for the signed-in customer. The backend only ever returns
 * orders belonging to the bearer token's user, so there is nothing to filter
 * here -- privacy is enforced in SQL, not in the UI.
 */

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { formatDate } from '../format'

const STATUS_LABEL = {
  paid: 'Paid',
  payment_failed: 'Payment failed',
  pending: 'Awaiting payment',
}

export default function Orders() {
  const [orders, setOrders] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    api.orders()
      .then((data) => { if (!cancelled) setOrders(data.orders) })
      .catch((err) => { if (!cancelled) setError(err.message) })
    return () => { cancelled = true }
  }, [])

  if (error) {
    return (
      <div className="shell page-body">
        <div className="notice error">{error}</div>
      </div>
    )
  }

  if (!orders) {
    return (
      <div className="shell page-body stack" style={{ gap: 18 }}>
        {[0, 1, 2].map((n) => <div className="skeleton" key={n} style={{ height: 120 }} />)}
      </div>
    )
  }

  if (!orders.length) {
    return (
      <div className="shell page-body">
        <div className="empty-state">
          <div className="mark">No orders</div>
          <p className="muted" style={{ maxWidth: '40ch' }}>
            Once you complete a checkout, every order and its payment reference will be
            listed here.
          </p>
          <Link to="/shop" className="btn">Find your pair</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="shell page-body">
      <h1 className="display" style={{ fontSize: 'clamp(34px, 5vw, 56px)', marginBottom: 24 }}>
        Your orders
      </h1>

      <div className="stack" style={{ gap: 18 }}>
        {orders.map((order) => (
          <article className="panel order-card" key={order.order_no}>
            <div className="order-head">
              <div className="stack" style={{ gap: 6 }}>
                <strong className="tabular" style={{ fontSize: 17 }}>{order.order_no}</strong>
                <span className="muted" style={{ fontSize: 13 }}>
                  {formatDate(order.created_at)} · {order.items.length} item
                  {order.items.length === 1 ? '' : 's'} · &#8377;{order.total_display}
                </span>
              </div>
              <span className={`status-pill ${order.status}`}>
                {STATUS_LABEL[order.status] || order.status}
              </span>
            </div>

            <div className="stack" style={{ gap: 4 }}>
              {order.items.map((item) => (
                <span className="muted" style={{ fontSize: 13.5 }} key={item.id}>
                  {item.name} — UK {item.size} × {item.qty}
                  {Object.keys(item.colorway || {}).length > 0 && ' (custom build)'}
                </span>
              ))}
            </div>

            <div className="row-between">
              <span className="muted" style={{ fontSize: 12.5 }}>
                {order.payment
                  ? `${order.payment.method.toUpperCase()} · ${order.payment.reference || 'no reference'}`
                  : 'No payment attempted yet'}
              </span>
              <Link to={`/orders/${order.order_no}`} className="link-underline"
                    style={{ fontSize: 12.5 }}>
                View details
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
