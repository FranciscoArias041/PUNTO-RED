import { forwardRef, InputHTMLAttributes } from 'react'
const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className='', ...rest }, ref) => {
  return <input ref={ref} className={`input ${className}`} {...rest} />
})
export default Input