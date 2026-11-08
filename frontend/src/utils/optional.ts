// React DOM and library props disagree about explicitly supplied undefined.
// Omit those values when crossing a boundary that requires absent properties.
type DefinedProperties<T> = {
  [Key in keyof T as undefined extends T[Key] ? never : Key]: T[Key];
} & {
  [Key in keyof T as undefined extends T[Key] ? Key : never]?: Exclude<
    T[Key],
    undefined
  >;
};

export function omitUndefined<T extends object>(
  value: T
): DefinedProperties<T> {
  return Object.fromEntries(
    Object.entries(value).filter(([, item]) => item !== undefined)
  ) as DefinedProperties<T>;
}
