import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getCategories, getProducts } from '../api'
import { Button, ProductCard } from '../components'
import { useCart } from '../context/cartContext'

export function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { addItem, getItemQuantity } = useCart()

  const q = searchParams.get('q') || ''
  const category = searchParams.get('category') || 'All'
  const sort = searchParams.get('sort') || 'newest'
  const page = Math.max(1, Number(searchParams.get('page')) || 1)

  const [searchInput, setSearchInput] = useState(q)
  const [products, setProducts] = useState([])
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 })
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    getCategories(controller.signal)
      .then((cats) => setCategories(cats || []))
      .catch((err) => {
        if (err.name !== 'AbortError') setCategories([])
      })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    getProducts({ q, category, sort, page, limit: 9 }, controller.signal)
      .then((res) => {
        setProducts(res.products)
        setMeta(res.meta || { page: 1, totalPages: 1, total: res.products.length })
        setError(null)
        setLoading(false)
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        setError(err.message || 'Failed to load books')
        setLoading(false)
      })
    return () => controller.abort()
  }, [q, category, sort, page])

  function updateParam(updates) {
    const next = new URLSearchParams(searchParams)
    Object.entries(updates).forEach(([key, val]) => {
      if (!val || val === 'All') {
        next.delete(key)
      } else {
        next.set(key, String(val))
      }
    })
    setLoading(true)
    setSearchParams(next)
  }

  function handleSearchSubmit(e) {
    e.preventDefault()
    updateParam({ q: searchInput.trim(), page: 1 })
  }

  async function handleAddToCart(book) {
    setNotice(null)
    try {
      await addItem(book, 1)
      setNotice({ type: 'success', text: `Added "${book.title}" to your cart.` })
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
    }
  }

  return (
    <section className="container page-section">
      <div className="section-head">
        <div>
          <h1>All Books</h1>
          <p className="muted">
            {meta.total} {meta.total === 1 ? 'book' : 'books'} available
          </p>
        </div>

        <form className="toolbar-controls" onSubmit={handleSearchSubmit}>
          <input
            type="search"
            className="search-input"
            placeholder="Search title, author..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label="Search books"
          />
          <Button type="submit" variant="primary" size="sm">
            Search
          </Button>
          <select
            className="select-input"
            value={sort}
            onChange={(e) => updateParam({ sort: e.target.value, page: 1 })}
            aria-label="Sort books"
          >
            <option value="newest">Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="title_asc">Title: A–Z</option>
          </select>
        </form>
      </div>

      <div className="genre-filters filter-bar" role="group" aria-label="Filter by category">
        <Button
          variant="pill"
          size="sm"
          active={category === 'All'}
          onClick={() => updateParam({ category: 'All', page: 1 })}
        >
          All
        </Button>
        {categories.map((cat) => (
          <Button
            key={cat.id}
            variant="pill"
            size="sm"
            active={category.toLowerCase() === cat.slug.toLowerCase()}
            onClick={() => updateParam({ category: cat.slug, page: 1 })}
          >
            {cat.name}
          </Button>
        ))}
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
        <div className="state-box error-box">{error}</div>
      ) : products.length === 0 ? (
        <div className="state-box">
          No books matched your filters.{' '}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearchInput('')
              setLoading(true)
              setSearchParams({})
            }}
          >
            Reset filters
          </Button>
        </div>
      ) : (
        <>
          <div className="books-grid">
            {products.map((book, idx) => (
              <ProductCard
                key={book.id}
                index={idx}
                product={book}
                quantity={getItemQuantity(book.id)}
                onAddToCart={handleAddToCart}
              />
            ))}
          </div>

          {meta.totalPages > 1 ? (
            <div className="pagination">
              <Button
                variant="secondary"
                size="sm"
                disabled={meta.page <= 1}
                onClick={() => updateParam({ page: meta.page - 1 })}
              >
                Previous
              </Button>
              <span className="muted">
                Page {meta.page} of {meta.totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={meta.page >= meta.totalPages}
                onClick={() => updateParam({ page: meta.page + 1 })}
              >
                Next
              </Button>
            </div>
          ) : null}
        </>
      )}
    </section>
  )
}
