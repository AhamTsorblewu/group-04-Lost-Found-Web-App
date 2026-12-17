import { timelineStages } from "../lib/claims";
import type { Claim } from "../types/api";
import { Icon } from "./Icon";

/** A claim's progress, built from its recorded history */
export function Timeline({ claim }: { claim: Pick<Claim, "status" | "history"> }) {
  return (
    <div className="timeline">
      {timelineStages(claim).map((stage, i) => (
        <div className={stage.state} key={`${stage.label}-${i}`}>
          <span>{stage.state.startsWith("done") ? <Icon name="check" size={14} /> : i + 1}</span>
          <div>
            <b>{stage.label}</b>
            <small>{stage.note}</small>
          </div>
        </div>
      ))}
    </div>
  );
}
