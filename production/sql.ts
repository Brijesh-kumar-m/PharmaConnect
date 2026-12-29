import type { Query } from "../lib/service";
export function pg([query, ...params]: Query) {
  // Bind pre-serialized inventory as text so postgres.js does not encode it as a JSON string again.
  let i = 0;
  return {
    sql: query
      .replace(
        "json_extract(value,'$.id'),value FROM json_each(?)",
        "elem->>'id',elem::text FROM jsonb_array_elements(?::text::jsonb) AS line(elem)",
      )
      .replace(/\?/g, () => "$" + ++i),
    params,
  };
}
