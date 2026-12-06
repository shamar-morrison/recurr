/** A translation must have exactly the English keys, with any wording. */
export type Strings<T> = { [K in keyof T]: T[K] extends string ? string : Strings<T[K]> };
