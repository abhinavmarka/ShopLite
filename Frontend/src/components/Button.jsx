import { Link } from 'react-router-dom'
import './Button.css'

const VARIANT_CLASSES = {
  primary: 'ui-btn--primary',
  secondary: 'ui-btn--secondary',
  pill: 'ui-btn--pill',
  ghost: 'ui-btn--ghost',
  danger: 'ui-btn--danger',
}

const SIZE_CLASSES = {
  sm: 'ui-btn--sm',
  md: 'ui-btn--md',
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  active = false,
  to,
  href,
  type = 'button',
  className = '',
  ...props
}) {
  const classes = [
    'ui-btn',
    VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary,
    SIZE_CLASSES[size] || SIZE_CLASSES.md,
    active ? 'is-active' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {children}
      </Link>
    )
  }

  if (href) {
    return (
      <a href={href} className={classes} {...props}>
        {children}
      </a>
    )
  }

  return (
    <button type={type} className={classes} {...props}>
      {children}
    </button>
  )
}
