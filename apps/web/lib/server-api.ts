import { cookies } from "next/headers";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export type ServerResult<T> = { data: T; status: number } | { data: null; status: number };

/**
 * Server-side fetch that never throws for HTTP errors, so pages can render
 * friendly auth/empty/error states instead of crashing with a 500.
 */
export async function serverApi<T>(path: string): Promise<ServerResult<T>> {
  const cookieStore = await cookies();
  try {
    const response = await fetch(`${API_URL}/api${path}`, {
      headers: { Cookie: cookieStore.toString() },
      cache: "no-store"
    });
    if (!response.ok) return { data: null, status: response.status };
    return { data: (await response.json()) as T, status: response.status };
  } catch {
    // API unreachable
    return { data: null, status: 0 };
  }
}
