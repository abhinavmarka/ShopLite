import { Link } from 'react-router-dom'
import { Button } from './Button'
import './ProductCard.css'

export function ProductCard({
  product,
  quantity = 0,
  onAddToCart,
  actionLabel,
  busy = false,
  index = 0,
}) {
  const {
    id,
    title,
    author,
    genre,
    price,
    stock,
    description,
    coverColor = '#2d3a4a',
  } = product

  const outOfStock = stock !== undefined && stock <= 0
  const label = outOfStock
    ? 'Out of stock'
    : actionLabel || (quantity > 0 ? `Add another (${quantity})` : 'Add to cart')

  return (
    <article
      className="product-card"
      style={{ '--stagger': `${Math.min(index, 8) * 55}ms` }}
    >
      <Link
        to={`/products/${id}`}
        className="product-card-cover"
        style={{ backgroundColor: coverColor }}
      >
        <span className="product-card-spine" aria-hidden="true" />
        <span className="product-card-glow" aria-hidden="true" />
        {genre ? <span className="product-card-genre">{genre}</span> : null}
        <h3 className="product-card-title">{title}</h3>
      </Link>

      <div className="product-card-body">
        <div className="product-card-meta">
          {author ? <p className="product-card-author">by {author}</p> : <span />}
          {stock !== undefined ? (
            <span className={`product-card-stock ${outOfStock ? 'out' : ''}`}>
              {outOfStock ? 'Out of stock' : `${stock} in stock`}
            </span>
          ) : null}
        </div>

        {description ? <p className="product-card-desc">{description}</p> : null}

        <div className="product-card-footer">
          <span className="product-card-price">${Number(price).toFixed(2)}</span>
          <div className="product-card-actions">
            <Button to={`/products/${id}`} variant="ghost" size="sm">
              Details
            </Button>
            {onAddToCart ? (
              <Button
                variant="secondary"
                size="sm"
                disabled={outOfStock || busy}
                onClick={() => onAddToCart(product)}
              >
                {label}
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  )
}
