// Which icon each item category gets. The categories themselves come from the server
// (GET /api/config); this is only how they look, so a category the server adds later still shows
// up, with the default icon, until someone picks a better one here.
const ICONS: Record<string, string> = {
  Electronics: "file",
  "ID Cards": "user",
  Bags: "grid",
  Clothing: "file",
  Books: "file",
  Keys: "lock",
  Accessories: "eye",
  Other: "more",
};

export const categoryIcon = (category: string) => ICONS[category] ?? "grid";
