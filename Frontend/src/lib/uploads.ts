// Client-side checks for files chosen in the browser. They save a round trip; the server
// still checks the type (from the file's bytes), the size and the count on every upload.

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const PROOF_TYPES = [...PHOTO_TYPES, "application/pdf"];
export const MAX_PHOTOS = 5;

const EXTENSIONS: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  pdf: "application/pdf",
};

export const formatBytes = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

const typeOf = (file: File) =>
  file.type || EXTENSIONS[file.name.split(".").pop()?.toLowerCase() ?? ""] || "";

export type FileRules = {
  types: string[];
  /** e.g. "JPG, PNG or WebP" */
  label: string;
  /** most files allowed in total, including `current` */
  max: number;
};

/** Adds `incoming` to `current` where the rules allow, and says why anything was left out */
export function addFiles(current: File[], incoming: File[], rules: FileRules) {
  const files = [...current];
  const problems: string[] = [];
  for (const file of incoming) {
    if (!rules.types.includes(typeOf(file))) {
      problems.push(`${file.name}: only ${rules.label} files are allowed.`);
    } else if (file.size > MAX_FILE_BYTES) {
      problems.push(`${file.name} is larger than 10 MB.`);
    } else if (file.size === 0) {
      problems.push(`${file.name} is empty.`);
    } else if (files.some((f) => f.name === file.name && f.size === file.size)) {
      // already chosen
    } else if (files.length >= rules.max) {
      problems.push(
        `${file.name} wasn't added: you can add at most ${rules.max} file${rules.max === 1 ? "" : "s"}.`,
      );
    } else {
      files.push(file);
    }
  }
  return { files, problems };
}
