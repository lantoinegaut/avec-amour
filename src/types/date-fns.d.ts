declare module 'date-fns' {
  export function format(date: Date | number, format: string, options?: { locale?: Locale }): string;
  export function parseISO(dateString: string): Date;
  export function isAfter(date: Date | number, dateToCompare: Date | number): boolean;
  export function isBefore(date: Date | number, dateToCompare: Date | number): boolean;
  export function addDays(date: Date | number, amount: number): Date;
  
  export interface Locale {
    code?: string;
    formatDistance?: (...args: any[]) => any;
    formatRelative?: (...args: any[]) => any;
    localize?: {
      ordinalNumber: (n: number) => string;
      era: any;
      quarter: any;
      month: any;
      day: any;
      dayPeriod: any;
    };
    formatLong?: any;
    match?: any;
    options?: {
      weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
      firstWeekContainsDate?: number;
    };
  }
}

declare module 'date-fns/locale' {
  import { Locale } from 'date-fns';
  const fr: Locale;
  export { fr };
}
