import { useState } from "react";
import { Icon } from "./Icon";

export function UploadBox({ label = "Upload files" }: { label?: string }) {
  const [files, setFiles] = useState<string[]>([]);
  return (
    <div className="upload-box">
      <Icon name="upload" size={28} />
      <b>{label}</b>
      <p>
        Drag and drop files here, or{" "}
        <button onClick={() => setFiles([...files, "ownership-proof.jpg"])}>browse files</button>
      </p>
      <small>JPG, PNG or PDF · Up to 10 MB each</small>
      {files.map((f, i) => (
        <div className="upload-file" key={f + i}>
          <span>
            <Icon name="file" />
            <b>{f}</b>
          </span>
          <span className="upload-done">
            <Icon name="check" size={15} /> Uploaded
          </span>
          <button onClick={() => setFiles(files.filter((_, x) => x !== i))}>
            <Icon name="close" size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}
