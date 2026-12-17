import { Icon } from "./Icon";

export function StateBlock({
  icon,
  title,
  text,
  action,
  onClick,
}: {
  icon: string;
  title: string;
  text: string;
  action: string;
  onClick: () => void;
}) {
  return (
    <div className="state-block">
      <span className="verify-icon">
        <Icon name={icon} size={32} />
      </span>
      <h1>{title}</h1>
      <p>{text}</p>
      <button className="btn btn-primary" onClick={onClick}>
        {action}
      </button>
    </div>
  );
}
