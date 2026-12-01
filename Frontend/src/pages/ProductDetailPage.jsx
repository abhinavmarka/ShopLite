import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { getProductById } from '../api'
import { Button } from '../components'
import { useCart } from '../context/cartContext'

export function ProductDetailPage() {
  const { id } = useParams()
  const { addItem, getItemQuantity } = useCart()
  const [book, setBook] = useState(null)
  const [quantity, setQuantity] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    getProductById(id, controller.signal)
      .then((data) => {
        setBook(data)
        setError(null)
        setLoading(false)
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        setError(err.message || 'Book not found')
        setLoading(false)
      })
    return () => controller.abort()
  }, [id])

  async function handleAdd() {
    if (!book) return
    setNotice(null)
    try {
      await addItem(book, quantity)
      setNotice({
        type: 'success',
        text: `Added ${quantity} ${quantity === 1 ? 'copy' : 'copies'} of "${book.title}" to cart.`,
      })
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
    }
  }

  if (loading) {
    return (
      <section className="container page-section">
        <div className="state-box">Loading book details...</div>
      </section>
    )
  }

  if (error || !book) {
    return (
      <section className="container page-section">
        <div className="state-box error-box">{error || 'Book not found'}</div>
        <div style={{ marginTop: '16px' }}>
          <Button to="/products" variant="secondary">
            Back to Books
          </Button>
        </div>
      </section>
    )
  }

  const inCartQty = getItemQuantity(book.id)
  const outOfStock = book.stock <= 0

  return (
    <section className="container page-section">
      <div style={{ marginBottom: '20px' }}>
        <Button to="/products" variant="ghost" size="sm">
          ← Back to Books
        </Button>
      </div>

      <div className="detail-grid">
        <div
          className="detail-cover"
          style={{ backgroundColor: book.coverColor || '#2d3a4a' }}
        >
          <span className="product-card-genre">{book.genre}</span>
          <h2>{book.title}</h2>
          <p>by {book.author}</p>
        </div>

        <div className="detail-info">
          <div className="detail-meta">
            <span className="badge">{book.genre}</span>
            <span className={`product-card-stock ${outOfStock ? 'out' : ''}`}>
              {outOfStock ? 'Out of stock' : `${book.stock} in stock`}
            </span>
          </div>

          <h1>{book.title}</h1>
          <p className="detail-author">by {book.author}</p>
          <p className="detail-price">${Number(book.price).toFixed(2)}</p>
          <p className="detail-desc">{book.description}</p>

          {book.isbn ? (
            <p className="muted" style={{ fontSize: '0.9rem', marginBottom: '20px' }}>
              ISBN: <code>{book.isbn}</code>
            </p>
          ) : null}

          {notice ? (
            <div className={`alert ${notice.type === 'error' ? 'alert-error' : 'alert-success'}`}>
              {notice.text}
            </div>
          ) : null}

          <div className="detail-actions">
            <label className="qty-label">
              Qty
              <input
                type="number"
                min={1}
                max={Math.max(1, book.stock)}
                value={quantity}
                disabled={outOfStock}
                onChange={(e) =>
                  setQuantity(
                    Math.max(1, Math.min(book.stock || 1, Number(e.target.value) || 1))
                  )
                }
                className="qty-input"
              />
            </label>

            <Button
              variant="primary"
              disabled={outOfStock}
              onClick={handleAdd}
            >
              {outOfStock ? 'Out of stock' : 'Add to Cart'}
            </Button>

            {inCartQty > 0 ? (
              <Button to="/cart" variant="secondary">
                View Cart ({inCartQty} in cart)
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  )
}
