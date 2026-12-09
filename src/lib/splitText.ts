/** Characters for per-letter animation; spaces become non-breaking so they keep their width inside inline-block spans. */
export const splitChars = (text: string) => [...text].map((char) => (char === ' ' ? ' ' : char))
