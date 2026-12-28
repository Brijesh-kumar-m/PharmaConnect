import type { Query } from "../lib/service";
export function pg([query, ...params]: Query) {
  let i = 0;
  return {
    sql: query
      .replace(
        "json_extract(value,'$.id'),value FROM json_each(?)",
        "elem->>'id',elem::text FROM jsonb_array_elements(?::jsonb) AS line(elem)",
      )
      .replace(/\?/g, () => "$" + ++i),
    params,
  };
}
