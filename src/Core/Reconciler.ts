export function reconcile_record<
  TDef extends Record<string, unknown>,
  K extends string | number
>(
  definitions: Record<K, Partial<TDef>>,
  defaults: TDef
): Record<K, TDef> {
  const result = {} as Record<K, TDef>;
  for (const key of Object.keys(definitions) as K[]) {
    result[key] = { ...defaults, ...definitions[key] };
  }
  return result;
}

export function reconcile_list<TDef extends Record<string, unknown>>(
  definitions: Partial<TDef>[],
  defaults: TDef
): TDef[] {
  return definitions.map((entry) => ({ ...defaults, ...entry }));
}
