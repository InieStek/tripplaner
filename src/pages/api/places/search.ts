import type { APIRoute } from "astro";
import { searchPlacesForPlanning } from "@/lib/trip-planning-service";

export const GET: APIRoute = async ({ url }) => {
  const query = url.searchParams.get("q")?.trim() ?? "";

  const result = await searchPlacesForPlanning(query);
  if (!result.ok) {
    return Response.json({ error: result.message, suggestions: [] }, { status: 503 });
  }

  return Response.json({ suggestions: result.suggestions });
};
