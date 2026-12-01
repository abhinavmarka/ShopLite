import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getBackendHealth, getCategories, getProducts } from '../api'
import { Button, ProductCard } from '../components'
import { useCart } from '../context/cartContext'

export function HomePage() {
  const navigate = useNavigate()
  const { addItem, getItemQuantity } = useCart()
  const [books, setBooks] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [backendOnline, setBackendOnline] = useState(null)
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [notice, setNotice] = useState(null)

  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      getBackendHealth(controller.signal),
      getProducts({ limit: 12 }, controller.signal),
      getCategories(controller.signal),
    ])
      .then(([healthData, productsRes, cats]) => {
        setBackendOnline(healthData.database === 'connected')
        setBooks(productsRes.products || [])
        setCategories(cats || [])
        setLoading(false)
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        setBackendOnline(false)
        setError(err.message || 'Could not load books from ShopLite server')
        setLoading(false)
      })

    return () => controller.abort()
  }, [])

  async function handleAddToCart(book) {
    setNotice(null)
    try {
      await addItem(book, 1)
      setNotice({ type: 'success', text: `Added "${book.title}" to your cart.` })
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
    }
  }

  function handleSearchSubmit(e) {
    e.preventDefault()
    const trimmed = searchQuery.trim()
    navigate(trimmed ? `/products?q=${encodeURIComponent(trimmed)}` : '/products')
  }

  const visibleBooks =
    selectedCategory === 'All'
      ? books
      : books.filter((b) => b.genre === selectedCategory)

  const showcaseBooks = books.slice(0, 3)

  return (
    <>
      <section className="hero">
        <div className="hero-orb hero-orb--one" aria-hidden="true" />
        <div className="hero-orb hero-orb--two" aria-hidden="true" />

        <div className="container hero-grid">
          <div className="hero-content">
            <div className="status-pill reveal-1">
              <span
                className={`status-dot ${
                  backendOnline === true
                    ? 'online'
                    : backendOnline === false
                      ? 'offline'
                      : ''
                }`}
              />
              <span>
                {backendOnline === null
                  ? 'Connecting to ShopLite API...'
                  : backendOnline
                    ? 'ShopLite API + PostgreSQL live'
                    : 'ShopLite API offline'}
              </span>
            </div>

            <h1 className="reveal-2">
              Stories worth keeping on your shelf.
            </h1>
            <p className="reveal-3">
              Discover curated fiction, science fiction, design, and non-fiction
              editions — delivered right to your door.
            </p>

            <form className="hero-actions reveal-4" onSubmit={handleSearchSubmit}>
              <input
                type="search"
                className="search-input"
                placeholder="Search by title or author..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search books"
              />
              <Button type="submit" variant="primary">
                Search Books
              </Button>
              <Button to="/products" variant="secondary">
                Browse Catalogue
              </Button>
            </form>
          </div>

          <div className="hero-showcase" aria-label="Featured book stack">
            {showcaseBooks.length > 0
              ? showcaseBooks.map((book, idx) => (
                  <Link
                    key={book.id}
                    to={`/products/${book.id}`}
                    className={`showcase-book showcase-book--${idx + 1}`}
                    style={{ backgroundColor: book.coverColor || '#2d3a4a' }}
                  >
                    <span className="product-card-spine" aria-hidden="true" />
                    <span className="product-card-genre">{book.genre}</span>
                    <div>
                      <strong className="showcase-title">{book.title}</strong>
                      <span className="showcase-author">{book.author}</span>
                    </div>
                  </Link>
                ))
              : [0, 1, 2].map((idx) => (
                  <div
                    key={idx}
                    className={`showcase-book showcase-book--${idx + 1} skeleton-box`}
                    aria-hidden="true"
                  />
                ))}
          </div>
        </div>
      </section>

      <section id="catalog" className="catalog">
        <div className="container">
          <div className="catalog-header">
            <div>
              <h2>Featured Books</h2>
              <p className="muted">Handpicked reads across every shelf</p>
            </div>
            <div className="genre-filters" role="group" aria-label="Filter by category">
              <Button
                variant="pill"
                size="sm"
                active={selectedCategory === 'All'}
                onClick={() => setSelectedCategory('All')}
              >
                All
              </Button>
              {categories.map((cat) => (
                <Button
                  key={cat.id}
                  variant="pill"
                  size="sm"
                  active={selectedCategory === cat.name}
                  onClick={() => setSelectedCategory(cat.name)}
                >
                  {cat.name}
                </Button>
              ))}
            </div>
          </div>

          {notice ? (
            <div className={`alert ${notice.type === 'error' ? 'alert-error' : 'alert-success'}`}>
              {notice.text}
            </div>
          ) : null}

          {loading ? (
            <div className="books-grid" aria-label="Loading books">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="skeleton-card" />
              ))}
            </div>
          ) : error ? (
            <div className="state-box error-box">Unable to load books: {error}</div>
          ) : visibleBooks.length === 0 ? (
            <div className="state-box">No books found in this category yet.</div>
          ) : (
            <div className="books-grid">
              {visibleBooks.map((book, idx) => (
                <ProductCard
                  key={book.id}
                  index={idx}
                  product={book}
                  quantity={getItemQuantity(book.id)}
                  onAddToCart={handleAddToCart}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  )
}
