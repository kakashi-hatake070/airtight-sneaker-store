export default function Footer() {
  return (
    <footer className="footer">
      <div className="shell">
        <div className="footer-grid">
          <div>
            <div className="brand" style={{ marginBottom: 12, display: 'inline-flex', alignItems: 'center', gap: 10 }}>
              <img src="/images/nike-logo.png" alt="Nike" style={{ height: 20, filter: 'invert(1) brightness(1.8)' }} />
              <span>AIRTIGHT</span>
            </div>
            <p style={{ maxWidth: '32ch', fontSize: 13.5 }}>
              Engineered footwear, built around the foot rather than the mould.
              Spin any shoe in 3D before you buy it, or inspect studio HD photography.
            </p>
          </div>
          <div>
            <h4>Shop</h4>
            <ul>
              <li>Men</li><li>Women</li><li>Kids</li><li>Unisex</li>
            </ul>
          </div>
          <div>
            <h4>Support</h4>
            <ul>
              <li>Size guide</li><li>Shipping</li><li>Returns</li><li>Contact</li>
            </ul>
          </div>
          <div>
            <h4>Pay with</h4>
            <ul>
              <li>UPI (Live QR)</li><li>Visa &amp; Mastercard</li><li>RuPay</li>
              <li>Cash on delivery</li>
            </ul>
          </div>
        </div>

        <div className="footer-note">
          <span>
            AIRTIGHT x Nike 3D Sneaker Experience. Authentic design &amp; interactive 3D WebGL engine.
          </span>
          <span>&copy; {new Date().getFullYear()} AIRTIGHT</span>
        </div>

        <div className="footer-wordmark" aria-hidden="true">AIRTIGHT</div>
      </div>
    </footer>
  )
}
