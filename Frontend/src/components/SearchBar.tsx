import { Icon } from "./Icon";

export function SearchBar({
  onSearch,
  value,
  onChange,
}: {
  onSearch?: () => void;
  value?: string;
  onChange?: (value: string) => void;
}) {
  return (
    <div className="search-bar">
      <Icon name="search" />
      <input
        placeholder="Search for an item, e.g. laptop, keys, ID card..."
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") onSearch?.();
        }}
      />
      <button className="btn btn-primary" onClick={onSearch}>
        Search
      </button>
    </div>
  );
}
