import * as React from 'react';
import { cn } from '../../lib/utils';

export function Avatar({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'relative flex h-8 w-8 shrink-0 overflow-hidden rounded-full bg-[#E2EAFA] text-[#3659C9] items-center justify-center text-xs font-semibold',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function AvatarImage({
  className,
  src,
  alt = '',
}: {
  className?: string;
  src?: string | null;
  alt?: string;
}) {
  if (!src) return null;
  return <img src={src} alt={alt} className={cn('aspect-square h-full w-full object-cover', className)} />;
}

export function AvatarFallback({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <span className={cn('flex h-full w-full items-center justify-center', className)}>{children}</span>;
}
