import { useId, useRef, useState } from "react";
import { useConfig } from "../config/AppConfig";
import { addFiles, formatBytes, formatLimit, type FileRules } from "../lib/uploads";
import { Icon } from "./Icon";

/**
 * Picks files; sending them is up to the form. Controlled with `files`/`onChange`,
 * or (for screens not yet connected) it keeps its own list.
 */
export function UploadBox({
  label = "Upload files",
  files: controlled,
  onChange,
  kind = "proof",
  max,
  disabled = false,
}: {
  label?: string;
  files?: File[];
  onChange?: (files: File[]) => void;
  /** photos are images only; proof also takes a PDF. The accepted types come from the server. */
  kind?: "photo" | "proof";
  /** fewer files than the server's usual limit (e.g. when some are already attached) */
  max?: number;
  disabled?: boolean;
}) {
  const { uploads } = useConfig();
  const accepted = uploads[kind];
  const limit = max ?? (kind === "photo" ? uploads.maxPhotos : uploads.maxProofFiles);
  const [own, setOwn] = useState<File[]>([]);
  const files = controlled ?? own;
  const [problems, setProblems] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const rules: FileRules = {
    types: accepted.types,
    label: accepted.label,
    max: limit,
    maxBytes: uploads.maxFileBytes,
  };

  const set = (next: File[]) => (onChange ? onChange(next) : setOwn(next));
  const take = (incoming: FileList | null) => {
    if (!incoming?.length || disabled) return;
    const result = addFiles(files, [...incoming], rules);
    setProblems(result.problems);
    set(result.files);
  };

  return (
    <div
      className={`upload-box ${dragging ? "dragging" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        take(e.dataTransfer.files);
      }}
    >
      <Icon name="upload" size={28} />
      <b>{label}</b>
      <p>
        Drag and drop files here, or{" "}
        <button type="button" disabled={disabled} onClick={() => input.current?.click()}>
          browse files
        </button>
      </p>
      <small id={hintId}>
        {accepted.label} · Up to {formatLimit(uploads.maxFileBytes)} each ·{" "}
        {limit - files.length > 0 ? `${limit - files.length} more allowed` : "limit reached"}
      </small>
      <input
        ref={input}
        type="file"
        hidden
        multiple={limit > 1}
        accept={accepted.types.join(",")}
        aria-describedby={hintId}
        data-testid="file-input"
        onChange={(e) => {
          take(e.target.files);
          e.target.value = ""; // so choosing the same file again still fires
        }}
      />
      {problems.length > 0 && (
        <ul className="upload-problems" role="alert">
          {problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      )}
      {files.map((file, i) => (
        <div className="upload-file" key={`${file.name}-${file.size}-${i}`}>
          <span>
            <Icon name="file" />
            <b>{file.name}</b>
            <small>{formatBytes(file.size)}</small>
          </span>
          <span className="upload-done">
            <Icon name="check" size={15} /> Ready to upload
          </span>
          <button
            type="button"
            aria-label={`Remove ${file.name}`}
            onClick={() => {
              setProblems([]);
              set(files.filter((_, x) => x !== i));
            }}
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}
