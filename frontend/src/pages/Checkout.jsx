/**
 * Checkout: address -> payment -> result.
 *
 * The two-phase flow mirrors how a real gateway works. Step 1 posts the
 * address and freezes the cart into a pending order (that is the "intent",
 * and it is what the UPI QR code encodes). Step 2 authorises the payment
 * against that order number. Nothing is charged anywhere -- the gateway is
 * simulated in backend/app/payments.py -- but the validation is real, so a
 * mistyped card number or an expired date is rejected exactly as it would be.
 */

import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { api, ApiError } from '../api'
import { useApp } from '../store'

const METHODS = [
  { id: 'upi', title: 'UPI', blurb: 'Scan the QR or pay to our VPA' },
  { id: 'card', title: 'Card', blurb: 'Visa, Mastercard, RuPay, Amex' },
  { id: 'cod', title: 'Cash on delivery', blurb: 'Available up to ₹20,000' },
]

const UPI_APPS = ['Google Pay', 'PhonePe', 'Paytm', 'BHIM', 'Amazon Pay']

/** 4111111111111111 -> 4111 1111 1111 1111, as you type. */
function groupCard(value) {
  const digits = value.replace(/\D/g, '').slice(0, 19)
  return digits.replace(/(.{4})/g, '$1 ').trim()
}

/** 1226 -> 12/26 */
function formatExpiry(value) {
  const digits = value.replace(/\D/g, '').slice(0, 4)
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits
}

export default function Checkout() {
  const { user, cart, refreshCart, toast } = useApp()
  const navigate = useNavigate()

  const [step, setStep] = useState(1)
  const [shipping, setShipping] = useState({
    name: user?.name || '', phone: '', address: '', city: '', pincode: '',
  })
  const [intent, setIntent] = useState(null)
  const [method, setMethod] = useState('upi')
  const [upiId, setUpiId] = useState('')
  const [card, setCard] = useState({ number: '', holder: '', expiry: '', cvv: '' })
  const [errors, setErrors] = useState([])
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)

  const items = cart?.items || []
  const totals = intent?.totals || cart?.totals

  // Nothing to pay for: send them back to the bag. Skipped once an order
  // exists, because a paid order legitimately empties the cart.
  useEffect(() => {
    if (!items.length && !intent && step === 1) navigate('/cart', { replace: true })
  }, [items.length, intent, step, navigate])

  const codBlocked = useMemo(
    () => method === 'cod' && (totals?.total_paise || 0) > 2_000_000,
    [method, totals],
  )

  function field(key) {
    return {
      value: shipping[key],
      onChange: (e) => setShipping((s) => ({ ...s, [key]: e.target.value })),
    }
  }

  async function submitAddress(event) {
    event.preventDefault()
    setBusy(true)
    setErrors([])
    try {
      const data = await api.checkoutIntent(shipping)
      setIntent(data)
      setStep(2)
    } catch (err) {
      setErrors([err instanceof ApiError ? err.message : 'Could not start checkout.'])
    } finally {
      setBusy(false)
    }
  }

  async function pay() {
    setBusy(true)
    setErrors([])
    try {
      const data = await api.checkoutConfirm({
        order_no: intent.order_no,
        method,
        upi_id: method === 'upi' ? upiId.trim() : '',
        number: method === 'card' ? card.number.replace(/\s/g, '') : '',
        holder: method === 'card' ? card.holder : '',
        expiry: method === 'card' ? card.expiry : '',
        cvv: method === 'card' ? card.cvv : '',
      })
      if (data.success || data.already_paid) {
        setResult(data.order)
        setStep(3)
        await refreshCart()
        toast('Payment successful. Order confirmed.', 'good')
      } else {
        setErrors(data.errors || ['Payment failed.'])
        toast('That payment did not go through.', 'bad')
      }
    } catch (err) {
      setErrors([err instanceof ApiError ? err.message : 'Payment could not be processed.'])
    } finally {
      setBusy(false)
    }
  }

  /* ------------------------------------------------------------------ */
  /* Step 3: receipt                                                     */
  /* ------------------------------------------------------------------ */
  if (step === 3 && result) {
    return (
      <div className="shell page-body">
        <div className="panel" style={{ maxWidth: 620, margin: '0 auto', textAlign: 'center' }}>
          <div className="mark-tick" aria-hidden="true">✓</div>
          <h1 className="display" style={{ fontSize: 'clamp(30px, 4vw, 46px)', marginTop: 14 }}>
            Order confirmed
          </h1>
          <p className="muted" style={{ marginTop: 10 }}>
            {method === 'cod'
              ? `Pay ₹${result.total_display} in cash when your order arrives.`
              : `₹${result.total_display} received. A confirmation is on its way to ${user?.email}.`}
          </p>
          <div className="vpa-pill" style={{ margin: '22px auto 0' }}>
            <span className="muted">Order</span>
            <strong className="tabular">{result.order_no}</strong>
          </div>
          <div className="row" style={{ justifyContent: 'center', marginTop: 26 }}>
            <Link to={`/orders/${result.order_no}`} className="btn">View order</Link>
            <Link to="/shop" className="btn btn-ghost">Keep shopping</Link>
          </div>
        </div>
      </div>
    )
  }

  /* ------------------------------------------------------------------ */
  /* Steps 1 and 2                                                       */
  /* ------------------------------------------------------------------ */
  return (
    <div className="shell page-body">
      <h1 className="display" style={{ fontSize: 'clamp(34px, 5vw, 56px)', marginBottom: 22 }}>
        Checkout
      </h1>

      <div className="steps">
        {['Delivery', 'Payment', 'Done'].map((label, index) => (
          <div key={label} style={{ display: 'contents' }}>
            <div className={`step ${step >= index + 1 ? 'on' : ''}`}>
              <span className="num tabular">{index + 1}</span>
              {label}
            </div>
            {index < 2 && <span className="step-line" />}
          </div>
        ))}
      </div>

      <div className="cart-layout">
        <section className="panel">
          {errors.length > 0 && (
            <div className="notice error" style={{ marginBottom: 20 }}>
              <strong>We could not continue</strong>
              <ul>{errors.map((message) => <li key={message}>{message}</li>)}</ul>
            </div>
          )}

          {step === 1 && (
            <form className="stack" style={{ gap: 18 }} onSubmit={submitAddress}>
              <h2>Where should we deliver?</h2>
              <div className="field">
                <label htmlFor="co-name">Full name</label>
                <input id="co-name" {...field('name')} autoComplete="name" required />
              </div>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="co-phone">Phone (10 digits)</label>
                  <input id="co-phone" {...field('phone')} inputMode="numeric"
                         maxLength={10} autoComplete="tel" required />
                </div>
                <div className="field">
                  <label htmlFor="co-pin">PIN code</label>
                  <input id="co-pin" {...field('pincode')} inputMode="numeric"
                         maxLength={6} autoComplete="postal-code" required />
                </div>
              </div>
              <div className="field">
                <label htmlFor="co-address">Address</label>
                <textarea id="co-address" rows={3} {...field('address')}
                          autoComplete="street-address" required />
              </div>
              <div className="field">
                <label htmlFor="co-city">City</label>
                <input id="co-city" {...field('city')} autoComplete="address-level2" required />
              </div>
              <button type="submit" className="btn btn-lg" disabled={busy}>
                {busy && <span className="spinner" />}
                Continue to payment
              </button>
            </form>
          )}

          {step === 2 && intent && (
            <div className="stack" style={{ gap: 22 }}>
              <div className="row-between">
                <h2>How would you like to pay?</h2>
                <button type="button" className="link-underline" style={{ fontSize: 12.5 }}
                        onClick={() => { setStep(1); setErrors([]) }}>
                  Edit address
                </button>
              </div>

              <div className="method-grid">
                {METHODS.map((option) => (
                  <label key={option.id}
                         className={`method ${method === option.id ? 'on' : ''}`}>
                    <input type="radio" name="method" value={option.id} hidden
                           checked={method === option.id}
                           onChange={() => { setMethod(option.id); setErrors([]) }} />
                    <span className="radio" aria-hidden="true" />
                    <span>
                      <strong>{option.title}</strong>
                      <small>{option.blurb}</small>
                    </span>
                  </label>
                ))}
              </div>

              {method === 'upi' && (
                <div className="qr-card">
                  <div className="qr-frame">
                    <QRCodeSVG value={intent.upi_link} size={168} level="M"
                               bgColor="#ffffff" fgColor="#0d0d0f" />
                  </div>
                  <p className="muted" style={{ fontSize: 13, textAlign: 'center' }}>
                    Scan with any UPI app, or pay to
                  </p>
                  <div className="vpa-pill">
                    <strong>{intent.merchant_vpa}</strong>
                    <span className="muted tabular">&#8377;{totals?.total_display}</span>
                  </div>
                  <div className="upi-apps">
                    {UPI_APPS.map((app) => <span key={app}>{app}</span>)}
                  </div>
                  <div className="field" style={{ width: '100%', maxWidth: 340 }}>
                    <label htmlFor="co-upi">Your UPI ID</label>
                    <input id="co-upi" value={upiId} placeholder="yourname@okhdfcbank"
                           onChange={(e) => setUpiId(e.target.value)} />
                  </div>
                  <p className="muted" style={{ fontSize: 12, textAlign: 'center' }}>
                    Demo mode: any valid VPA succeeds. Use <code>fail@upi</code> to see a
                    declined payment.
                  </p>
                </div>
              )}

              {method === 'card' && (
                <div className="stack" style={{ gap: 16 }}>
                  <div className="field">
                    <label htmlFor="co-card">Card number</label>
                    <input id="co-card" inputMode="numeric" placeholder="4111 1111 1111 1111"
                           value={card.number} autoComplete="cc-number"
                           onChange={(e) => setCard({ ...card, number: groupCard(e.target.value) })} />
                  </div>
                  <div className="field">
                    <label htmlFor="co-holder">Name on card</label>
                    <input id="co-holder" value={card.holder} autoComplete="cc-name"
                           onChange={(e) => setCard({ ...card, holder: e.target.value })} />
                  </div>
                  <div className="field-row">
                    <div className="field">
                      <label htmlFor="co-exp">Expiry (MM/YY)</label>
                      <input id="co-exp" placeholder="09/29" value={card.expiry}
                             inputMode="numeric" autoComplete="cc-exp"
                             onChange={(e) => setCard({ ...card, expiry: formatExpiry(e.target.value) })} />
                    </div>
                    <div className="field">
                      <label htmlFor="co-cvv">CVV</label>
                      <input id="co-cvv" type="password" inputMode="numeric" maxLength={4}
                             value={card.cvv} autoComplete="cc-csc"
                             onChange={(e) => setCard({ ...card, cvv: e.target.value.replace(/\D/g, '') })} />
                    </div>
                  </div>
                  <div className="notice info">
                    <strong>Test cards</strong>
                    <ul>
                      <li>4111 1111 1111 1111 — Visa, succeeds</li>
                      <li>6521 1111 1111 1110 — RuPay, succeeds</li>
                      <li>4000 0000 0000 0002 — always declined</li>
                    </ul>
                    Any future expiry and a 3-digit CVV (4 for Amex) will do. Card numbers are
                    never stored; only the brand and last four digits are kept.
                  </div>
                </div>
              )}

              {method === 'cod' && (
                <div className={`notice ${codBlocked ? 'error' : 'info'}`}>
                  <strong>{codBlocked ? 'Not available for this order' : 'Pay when it arrives'}</strong>
                  <p style={{ marginTop: 6 }}>
                    {codBlocked
                      ? 'Cash on delivery is capped at ₹20,000. Please pay by UPI or card.'
                      : `Keep ₹${totals?.total_display} ready. Our courier accepts cash only.`}
                  </p>
                </div>
              )}

              <button type="button" className="btn btn-lg" onClick={pay}
                      disabled={busy || codBlocked}>
                {busy && <span className="spinner" />}
                {method === 'cod' ? 'Place order' : `Pay ₹${totals?.total_display}`}
              </button>
              <p className="muted" style={{ fontSize: 12 }}>
                AIRTIGHT is a college project. No money moves and no real card details should
                ever be entered here.
              </p>
            </div>
          )}
        </section>

        <aside className="panel panel-tight stack" style={{ gap: 4 }}>
          <h2 style={{ marginBottom: 10 }}>
            {intent ? `Order ${intent.order_no}` : 'Order summary'}
          </h2>

          {items.map((item) => (
            <div className="summary-row" key={item.id}>
              <span className="muted">
                {item.name} · UK {item.size} × {item.qty}
              </span>
              <span className="tabular">&#8377;{item.line_total_display}</span>
            </div>
          ))}

          {totals && (
            <>
              <div className="summary-row" style={{ borderTop: '1px solid var(--line)' }}>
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
                <span>To pay</span>
                <span className="tabular">&#8377;{totals.total_display}</span>
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  )
}
