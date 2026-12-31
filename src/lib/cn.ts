import { clsx } from 'clsx';
import type { ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Joins class names, where a later one replaces an earlier one for the same thing
export const cn = (...classes: ClassValue[]) => twMerge(clsx(classes));
