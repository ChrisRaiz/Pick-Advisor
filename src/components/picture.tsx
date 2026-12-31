import { useState } from 'react';
import { cn } from '../lib/cn';

// Decoration beside a name, so screen readers skip it. Nothing shows when the file is missing.
export function Picture({ src, className }: { src: string, className?: string }) {
  const [missing, setMissing] = useState<string>();

  return missing === src ? null : (
    <img src={src} alt="" draggable={false} decoding="async" className={cn('select-none', className)} onError={() => setMissing(src)} />
  );
}
