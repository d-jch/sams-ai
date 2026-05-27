import { pool } from "./pool.ts";

function buildQuery(
  strings: TemplateStringsArray | string,
  values: unknown[],
): { text: string; args: unknown[] } {
  if (typeof strings === "string") {
    return { text: strings, args: values };
  }

  let text = "";
  const args: unknown[] = [];
  for (let i = 0; i < strings.length; i++) {
    text += strings[i];
    if (i < values.length) {
      args.push(values[i]);
      text += `$${i + 1}`;
    }
  }
  return { text, args };
}

export async function query<T>(
  strings: TemplateStringsArray | string,
  ...values: unknown[]
): Promise<T[]> {
  const client = await pool.connect();
  try {
    const { text, args } = buildQuery(strings, values);
    const result = await client.queryObject<T>({ text, args });
    return result.rows;
  } finally {
    client.release();
  }
}

export async function queryOne<T>(
  strings: TemplateStringsArray | string,
  ...values: unknown[]
): Promise<T | null> {
  const rows = await query<T>(strings, ...values);
  return rows[0] ?? null;
}

export async function execute(
  strings: TemplateStringsArray | string,
  ...values: unknown[]
): Promise<{ rowCount: number }> {
  const client = await pool.connect();
  try {
    const { text, args } = buildQuery(strings, values);
    const result = await client.queryObject({ text, args });
    return { rowCount: result.rowCount ?? 0 };
  } finally {
    client.release();
  }
}
