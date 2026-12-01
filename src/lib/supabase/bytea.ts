/**
 * Chuyen doi Uint8Array <-> chuoi PostgreSQL bytea hex (\x...) hoac base64.
 */
export function encodeByteaHex(bytes: Uint8Array): string {
  return "\\x" + Buffer.from(bytes).toString("hex");
}

export function decodeBytea(value: string | null | undefined): Uint8Array | null {
  if (!value) return null;

  if (value.startsWith("\\x") || value.startsWith("\\X")) {
    return new Uint8Array(Buffer.from(value.slice(2), "hex"));
  }

  return new Uint8Array(Buffer.from(value, "base64"));
}
