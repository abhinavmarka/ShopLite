import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createOrder, getAddresses } from '../api'
import { Button } from '../components'
import { useCart } from '../context/cartContext'

const EMPTY_ADDRESS = {
  fullName: '',
  phone: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'India',
}

export function CheckoutPage() {
  const navigate = useNavigate()
  const { cart, refreshCart } = useCart()

  const [addresses, setAddresses] = useState([])
  const [selectedAddressId, setSelectedAddressId] = useState('new')
  const [form, setForm] = useState(EMPTY_ADDRESS)
  const [loadingAddresses, setLoadingAddresses] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    getAddresses(controller.signal)
      .then((list) => {
        setAddresses(list)
        const def = list.find((a) => a.isDefault) || list[0]
        if (def) {
          setSelectedAddressId(String(def.id))
        }
        setLoadingAddresses(false)
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        setLoadingAddresses(false)
      })
    return () => controller.abort()
  }, [])

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function handlePlaceOrder(e) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)

    try {
      const payload =
        selectedAddressId !== 'new'
          ? {
              addressId: Number(selectedAddressId),
              paymentMethod: 'CASH_ON_DELIVERY',
            }
          : {
              address: {
                fullName: form.fullName.trim(),
                phone: form.phone.trim(),
                line1: form.line1.trim(),
                line2: form.line2.trim() || null,
                city: form.city.trim(),
                state: form.state.trim(),
                postalCode: form.postalCode.trim(),
                country: form.country.trim(),
              },
              paymentMethod: 'CASH_ON_DELIVERY',
            }

      const order = await createOrder(payload)
      await refreshCart()
      navigate(`/orders/${order.id}`, { state: { justPlaced: true } })
    } catch (err) {
      setError(err.message || 'Could not place order')
    } finally {
      setSubmitting(false)
    }
  }

  if (cart.items.length === 0) {
    return (
      <section className="container page-section">
        <div className="state-box">
          <p style={{ marginBottom: '16px' }}>Your cart is empty.</p>
          <Button to="/products" variant="primary">
            Browse Books
          </Button>
        </div>
      </section>
    )
  }

  return (
    <section className="container page-section">
      <div className="section-head">
        <div>
          <h1>Checkout</h1>
          <p className="muted">Confirm your delivery address and Cash on Delivery order.</p>
        </div>
      </div>

      {error ? <div className="alert alert-error">{error}</div> : null}

      <form className="two-col-layout" onSubmit={handlePlaceOrder}>
        <div className="stack-list">
          <div className="card form-card">
            <h2>Delivery Address</h2>

            {loadingAddresses ? (
              <p className="muted">Loading saved addresses...</p>
            ) : addresses.length > 0 ? (
              <div className="address-options">
                {addresses.map((addr) => (
                  <label
                    key={addr.id}
                    className={`address-option ${
                      selectedAddressId === String(addr.id) ? 'selected' : ''
                    }`}
                  >
                    <input
                      type="radio"
                      name="addressChoice"
                      value={String(addr.id)}
                      checked={selectedAddressId === String(addr.id)}
                      onChange={(e) => setSelectedAddressId(e.target.value)}
                    />
                    <div>
                      <strong>
                        {addr.fullName}
                        {addr.label ? ` (${addr.label})` : ''}
                        {addr.isDefault ? ' • Default' : ''}
                      </strong>
                      <p className="muted">
                        {addr.line1}
                        {addr.line2 ? `, ${addr.line2}` : ''}, {addr.city}, {addr.state}{' '}
                        {addr.postalCode}, {addr.country}
                      </p>
                      <p className="muted">Phone: {addr.phone}</p>
                    </div>
                  </label>
                ))}

                <label
                  className={`address-option ${
                    selectedAddressId === 'new' ? 'selected' : ''
                  }`}
                >
                  <input
                    type="radio"
                    name="addressChoice"
                    value="new"
                    checked={selectedAddressId === 'new'}
                    onChange={() => setSelectedAddressId('new')}
                  />
                  <strong>Use a new delivery address</strong>
                </label>
              </div>
            ) : null}

            {selectedAddressId === 'new' ? (
              <div className="form-grid" style={{ marginTop: '16px' }}>
                <label className="field">
                  <span>Full Name</span>
                  <input
                    required
                    minLength={2}
                    value={form.fullName}
                    onChange={(e) => updateField('fullName', e.target.value)}
                  />
                </label>

                <label className="field">
                  <span>Phone</span>
                  <input
                    required
                    minLength={7}
                    value={form.phone}
                    onChange={(e) => updateField('phone', e.target.value)}
                  />
                </label>

                <label className="field field-span-2">
                  <span>Address Line 1</span>
                  <input
                    required
                    minLength={3}
                    value={form.line1}
                    onChange={(e) => updateField('line1', e.target.value)}
                  />
                </label>

                <label className="field field-span-2">
                  <span>Address Line 2 (optional)</span>
                  <input
                    value={form.line2}
                    onChange={(e) => updateField('line2', e.target.value)}
                  />
                </label>

                <label className="field">
                  <span>City</span>
                  <input
                    required
                    minLength={2}
                    value={form.city}
                    onChange={(e) => updateField('city', e.target.value)}
                  />
                </label>

                <label className="field">
                  <span>State</span>
                  <input
                    required
                    minLength={2}
                    value={form.state}
                    onChange={(e) => updateField('state', e.target.value)}
                  />
                </label>

                <label className="field">
                  <span>Postal Code</span>
                  <input
                    required
                    minLength={3}
                    value={form.postalCode}
                    onChange={(e) => updateField('postalCode', e.target.value)}
                  />
                </label>

                <label className="field">
                  <span>Country</span>
                  <input
                    required
                    minLength={2}
                    value={form.country}
                    onChange={(e) => updateField('country', e.target.value)}
                  />
                </label>
              </div>
            ) : null}
          </div>

          <div className="card form-card">
            <h2>Payment Method</h2>
            <label className="address-option selected">
              <input type="radio" checked readOnly />
              <div>
                <strong>Cash on Delivery (COD)</strong>
                <p className="muted">Pay in cash when your books arrive.</p>
              </div>
            </label>
          </div>
        </div>

        <aside className="card summary-card">
          <h2>Order Summary</h2>
          <div className="summary-items">
            {cart.items.map((item) => (
              <div key={item.id} className="summary-row">
                <span>
                  {item.product.title} × {item.quantity}
                </span>
                <span>${Number(item.lineTotal).toFixed(2)}</span>
              </div>
            ))}
          </div>
          <div className="summary-row">
            <span>Shipping</span>
            <span>Free</span>
          </div>
          <div className="summary-row summary-total">
            <span>Total (COD)</span>
            <span>${Number(cart.total).toFixed(2)}</span>
          </div>
          <Button type="submit" variant="primary" disabled={submitting} className="full-width">
            {submitting ? 'Placing Order...' : 'Place Order'}
          </Button>
        </aside>
      </form>
    </section>
  )
}
