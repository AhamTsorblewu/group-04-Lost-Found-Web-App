import { Icon } from "./Icon";

export function Timeline({ status }: { status: string }) {
  const stagesByStatus: Record<string, { label: string; state: string; note: string }[]> = {
    Pending: [
      { label: "Claim submitted", state: "done", note: "Submission received" },
      { label: "Awaiting review", state: "current", note: "Current stage" },
      { label: "Finder decision", state: "", note: "Upcoming" },
    ],
    "Under Review": [
      { label: "Claim submitted", state: "done", note: "Submission received" },
      { label: "Under review", state: "current", note: "Finder is reviewing" },
      { label: "Finder decision", state: "", note: "Upcoming" },
    ],
    Approved: [
      { label: "Claim submitted", state: "done", note: "Submission received" },
      { label: "Finder review", state: "done", note: "Review completed" },
      { label: "Approved", state: "done", note: "Claim approved" },
    ],
    Rejected: [
      { label: "Claim submitted", state: "done", note: "Submission received" },
      { label: "Finder review", state: "done", note: "Review completed" },
      { label: "Rejected", state: "current result-rejected", note: "Claim rejected" },
    ],
    Disputed: [
      { label: "Claim submitted", state: "done", note: "Submission received" },
      { label: "Finder review", state: "done", note: "Decision recorded" },
      { label: "Disputed", state: "current result-disputed", note: "Escalated" },
      { label: "Admin review", state: "", note: "Upcoming" },
    ],
  };
  const stages = stagesByStatus[status] || stagesByStatus.Pending;
  return (
    <div className="timeline">
      {stages.map((stage, i) => (
        <div className={stage.state} key={stage.label}>
          <span>{stage.state === "done" ? <Icon name="check" size={14} /> : i + 1}</span>
          <div>
            <b>{stage.label}</b>
            <small>{stage.note}</small>
          </div>
        </div>
      ))}
    </div>
  );
}
