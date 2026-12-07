import * as React from 'react';
import { cn } from '../../lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'outline' | 'secondary' | 'ghost' | 'destructive' | 'link';
  size?: 'default' | 'sm' | 'lg' | 'icon';
}

const VARIANT_CLASSES: Record<NonNullable<ButtonProps['variant']>, string> = {
  default: 'bg-[#0A0D14] text-white hover:bg-[#1E2433]',
  outline: 'border border-[#E6E8EC] bg-white text-[#0A0D14] hover:bg-[#F4F5F7]',
  secondary: 'bg-[#F4F5F7] text-[#0A0D14] hover:bg-[#E6E8EC]',
  ghost: 'text-[#646B7A] hover:bg-[#F4F5F7] hover:text-[#0A0D14]',
  destructive: 'bg-[#B91C1C] text-white hover:bg-[#991B1B]',
  link: 'text-[#1246A8] underline-offset-4 hover:underline',
};

const SIZE_CLASSES: Record<NonNullable<ButtonProps['size']>, string> = {
  default: 'h-9 px-4 py-2 text-xs',
  sm: 'h-8 px-3 text-xs',
  lg: 'h-10 px-5 text-sm',
  icon: 'h-8 w-8',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'default', type = 'button', ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3659C9]/30 disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
