import { useState } from "react";
import { fileUrl } from "../api/client";
import type { Claim } from "../types/api";
import { Icon } from "./Icon";

/** One proof-of-ownership file. The server checks who may open it, on every request. */
export function ProofFile({ file, position }: { file: Claim["proofFiles"][number]; position: number }) {
  const [broken, setBroken] = useState(false);
  const isImage = file.format !== "pdf" && !broken;
  const kind = file.format ? file.format.toUpperCase() : "File";
  const href = fileUrl(file.url);
  return (
    <div className="evidence">
      {isImage ? (
        <img src={href} alt={`Proof file ${position}`} onError={() => setBroken(true)} />
      ) : (
        <span className="evidence-doc">
          <Icon name="file" size={28} />
        </span>
      )}
      <div>
        <b>Proof file {position}</b>
        <small>{kind}</small>
        <a className="btn btn-secondary" href={href} target="_blank" rel="noopener noreferrer">
          <Icon name="eye" size={16} /> View attachment
        </a>
      </div>
    </div>
  );
}
