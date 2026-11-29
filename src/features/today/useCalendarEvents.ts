/**
 * useCalendarEvents.ts
 * Today's phone-calendar events (empty when the calendar link is off).
 * Refreshes when the app returns to the foreground.
 */
import { useEffect } from "react";
import { AppState } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { eventsForDay } from "@/src/lib/calendar";
import { dateKey } from "@/src/lib/dates";

export function useCalendarEvents(day: Date, enabled: boolean) {
  const queryClient = useQueryClient();
  const key = ["calendar", dateKey(day), enabled] as const;

  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") queryClient.invalidateQueries({ queryKey: ["calendar"] });
    });
    return () => sub.remove();
  }, [queryClient]);

  return useQuery({
    queryKey: key,
    queryFn: () => (enabled ? eventsForDay(day) : Promise.resolve([])),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}
