import { Link } from 'react-router-dom'
import './Footer.css'

const DEFAULT_FOOTER_LINKS = [
  { label: 'Books', to: '/products' },
  { label: 'Cart', to: '/cart' },
  { label: 'My Orders', to: '/orders' },
]

export function Footer({
  id = 'about',
  brandText = 'ShopLite — Independent Online Bookstore',
  metaText = 'Powered by React, Express & PostgreSQL',
  links = DEFAULT_FOOTER_LINKS,
}) {
  return (
    <footer id={id} className="footer">
      <div className="container footer-inner">
        <span>{brandText}</span>
        {links.length > 0 ? (
          <nav className="footer-links" aria-label="Footer">
            {links.map((link) => (
              <Link key={link.to + link.label} to={link.to}>
                {link.label}
              </Link>
            ))}
          </nav>
        ) : null}
        {metaText ? <span>{metaText}</span> : null}
      </div>
    </footer>
  )
}
