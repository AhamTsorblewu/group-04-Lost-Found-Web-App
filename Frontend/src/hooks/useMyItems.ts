import { useQuery } from "@tanstack/react-query";
import { getMyItems } from "../api/items";

/** The signed-in user's own listings, removed ones included */
export const useMyItems = () => useQuery({ queryKey: ["my-items"], queryFn: getMyItems });
