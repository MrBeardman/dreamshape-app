import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'icon'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary: gold metal, at most one per screen. secondary: outlined. ghost: text only.
   *  danger: red text (solid red only with `solid`, inside a confirm dialog). icon: 32px square. */
  variant?: ButtonVariant
  /** Compact size for buttons inside cards and rows. */
  size?: 'md' | 'sm'
  /** Filled red; only for the confirm step of a destructive action. */
  solid?: boolean
  /** Full width. 'mobile' = full width below 768px only (desktop buttons are never full width outside sheets). */
  block?: boolean | 'mobile'
  /** Leading icon (an svg element, e.g. from lucide-react). */
  icon?: ReactNode
}

/**
 * The one button. Variants and metrics live in styles/components/button.css.
 * Press feedback is scale(0.97) on pointer-down; hit area is at least 44px.
 */
const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', solid, block, icon, className, type = 'button', children, ...rest },
  ref
) {
  const classes = [
    'ds-btn',
    `ds-btn--${variant}`,
    size === 'sm' && 'ds-btn--sm',
    solid && 'ds-btn--solid',
    block === true && 'ds-btn--block',
    block === 'mobile' && 'ds-btn--block-mobile',
    className,
  ].filter(Boolean).join(' ')

  return (
    <button ref={ref} type={type} className={classes} {...rest}>
      {icon}
      {children}
    </button>
  )
})

export default Button
