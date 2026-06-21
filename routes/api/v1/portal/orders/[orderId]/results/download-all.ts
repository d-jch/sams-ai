import { define } from "../../../../../../../utils.ts";
import { query, queryOne } from "../../../../../../../lib/db/query.ts";
import { getStorage } from "../../../../../../../lib/storage/mod.ts";

const encoder = new TextEncoder();

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeU16(buffer: Uint8Array, offset: number, value: number) {
  buffer[offset] = value & 0xff;
  buffer[offset + 1] = (value >>> 8) & 0xff;
}

function writeU32(buffer: Uint8Array, offset: number, value: number) {
  buffer[offset] = value & 0xff;
  buffer[offset + 1] = (value >>> 8) & 0xff;
  buffer[offset + 2] = (value >>> 16) & 0xff;
  buffer[offset + 3] = (value >>> 24) & 0xff;
}

function concat(parts: Uint8Array[]): Uint8Array {
  const length = parts.reduce((total, part) => total + part.length, 0);
  const result = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

interface ZipEntry {
  name: string;
  data: Uint8Array;
}

function createZipBinary(entries: ZipEntry[]): Uint8Array {
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const checksum = crc32(entry.data);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    writeU32(localHeader, 0, 0x04034b50);
    writeU16(localHeader, 4, 20);
    writeU16(localHeader, 8, 0);
    writeU32(localHeader, 14, checksum);
    writeU32(localHeader, 18, entry.data.length);
    writeU32(localHeader, 22, entry.data.length);
    writeU16(localHeader, 26, nameBytes.length);
    localHeader.set(nameBytes, 30);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    writeU32(centralHeader, 0, 0x02014b50);
    writeU16(centralHeader, 4, 20);
    writeU16(centralHeader, 6, 20);
    writeU16(centralHeader, 10, 0);
    writeU32(centralHeader, 16, checksum);
    writeU32(centralHeader, 20, entry.data.length);
    writeU32(centralHeader, 24, entry.data.length);
    writeU16(centralHeader, 28, nameBytes.length);
    writeU32(centralHeader, 42, offset);
    centralHeader.set(nameBytes, 46);

    localParts.push(localHeader, entry.data);
    centralParts.push(centralHeader);
    offset += localHeader.length + entry.data.length;
  }

  const centralDirectory = concat(centralParts);
  const end = new Uint8Array(22);
  writeU32(end, 0, 0x06054b50);
  writeU16(end, 8, centralParts.length);
  writeU16(end, 10, centralParts.length);
  writeU32(end, 12, centralDirectory.length);
  writeU32(end, 16, offset);

  return concat([...localParts, centralDirectory, end]);
}

async function collectStream(
  stream: ReadableStream<Uint8Array>,
): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const result = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}

export const handler = define.handlers({
  async GET(ctx) {
    const user = ctx.state.user!;
    const orderId = ctx.params.orderId;

    // Verify order belongs to this customer
    // deno-lint-ignore no-explicit-any
    const ownership = await queryOne<any>`
      SELECT o.id FROM orders o
      JOIN customers c ON c.id = o.customer_id
      WHERE o.id = ${orderId}
        AND c.user_id = ${user.id}
        AND o.deleted_at IS NULL
        AND c.deleted_at IS NULL
    `;
    if (!ownership) {
      return Response.json(
        { error: { code: "NOT_FOUND", message: "Order not found" } },
        { status: 404 },
      );
    }

    // Fetch all non-deleted result files for this order, with reaction info
    // deno-lint-ignore no-explicit-any
    const files = await query<any>`
      SELECT rf.id, rf.storage_key, rf.original_filename, rf.mime_type,
             r.sample_name, r.primer_name, r.reaction_index
      FROM result_files rf
      JOIN order_item_reactions r ON r.id = rf.reaction_id
      WHERE rf.order_id = ${orderId} AND rf.deleted_at IS NULL
      ORDER BY r.sample_name, r.reaction_index, rf.uploaded_at
    `;

    if (files.length === 0) {
      return Response.json(
        {
          error: {
            code: "NO_RESULTS",
            message: "No result files available for this order",
          },
        },
        { status: 404 },
      );
    }

    const storage = getStorage();
    const entries: ZipEntry[] = [];

    for (const file of files) {
      const { body } = await storage.download(file.storage_key);
      const data = await collectStream(body);
      const zipPath =
        `${file.sample_name}/${file.primer_name}/${file.original_filename}`;
      entries.push({ name: zipPath, data });
    }

    const zipData = createZipBinary(entries);

    return new Response(zipData, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="results-${orderId}.zip"`,
      },
    });
  },
});
