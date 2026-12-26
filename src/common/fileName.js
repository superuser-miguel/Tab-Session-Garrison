import { sliceTextByBytes } from "./sliceTextByBytes";

// downloads.download() refuses a path when Firefox would have to change any part of it, so
// everything Firefox would change has to be replaced beforehand: besides the usual \ / : * ? " < > |
// also %, invisible characters (text direction marks, the joiner inside some emoji, soft hyphens),
// control characters and every space other than the plain and the ideographic one.
const RESERVED = /[\\/:*?"<>|.%]/g;
const ODD_SPACES = /[\t\n\r\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f]/g;
const INVISIBLE = /[\p{Cc}\p{Cf}\p{Cs}]/gu;

// Most file systems allow 255 bytes for a name, and Firefox adds ".part" while it writes. A longer
// name is accepted at first and the download fails afterwards.
const MAX_BYTES = 250;

const byteLength = text => new TextEncoder().encode(text).length;

// A path may not begin with a space of any kind, nor with "~", which stands for the home folder.
export const cleanFileName = text =>
  text
    .replace(RESERVED, "-")
    .replace(ODD_SPACES, " ")
    .replace(INVISIBLE, "")
    .trimStart()
    .replace(/^~/, "-");

export const cleanFolderPath = path =>
  path
    .split(/[\\/]/)
    .map(part => limitBytes(cleanFileName(part), MAX_BYTES).trimEnd())
    .filter(part => part !== "")
    .join("/");

// Clean compose(name), shortening only `name` when the result is too long. compose() puts the parts
// that must survive (date, tags, id) around it. `suffix` is what the caller appends.
export const fitFileName = (compose, name, suffix = "") => {
  const max = MAX_BYTES - byteLength(suffix);
  const full = cleanFileName(compose(name));
  const excess = byteLength(full) - max;
  if (excess <= 0) return full;

  const cleaned = cleanFileName(name);
  const room = Math.max(byteLength(cleaned) - excess, 0);
  const shortened = cleanFileName(compose(limitBytes(cleaned, room)));
  return byteLength(shortened) <= max ? shortened : null;
};

// Without the replacement character a cut in the middle of a letter leaves behind.
export const limitBytes = (text, bytes) =>
  sliceTextByBytes(text, bytes)
    .replace(/\ufffd+$/, "")
    .trimEnd();
