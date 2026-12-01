/**
 * queries.ts
 * TanStack Query bindings over the local SQLite repo. Reads are synchronous
 * and cheap, so one query loads everything the tabs need; any local write
 * (repo.emitLocalChange) or completed sync invalidates it.
 */
import { useEffect, useMemo } from "react";
import { AppState } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { addDays, dateKey, startOfWeek } from "@/src/lib/dates";
import { computeStats } from "@/src/features/insights/stats";
import { domainKeyResolver, toProject, toTask } from "./model";
import * as repo from "./repo";
import { getAnchor } from "@/src/features/rituals/anchor";
import { shutdownStreak } from "@/src/features/rituals/state";

export const FLOW_QUERY_KEY = ["flow", "local"] as const;

function loadAll() {
  const today = new Date();
  const domains = repo.listDomains();
  const domainOf = domainKeyResolver(domains);
  // Lifetime sessions feed milestones; the heatmap only needs 5 weeks
  const sessions = repo.listFocusSessions("0000");
  const health = repo.listHealthLogs(dateKey(addDays(startOfWeek(today), -28)));
  return {
    today,
    domains,
    tasks: repo.listTasks().map((r) => toTask(r, domainOf, today)),
    projects: repo.listProjects().map((r) => toProject(r, domainOf)),
    sessions,
    health,
    anchorId: getAnchor(dateKey(today)),
    shutdownStreak: shutdownStreak(today),
  };
}

/** Raw-ish data: tasks, projects, domains, sessions, health. */
export function useFlowData() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const refresh = () => queryClient.invalidateQueries({ queryKey: FLOW_QUERY_KEY });
    const unsubscribe = repo.onLocalChange(refresh);
    // "today" moves on: recompute when the app returns to the foreground
    const appState = AppState.addEventListener("change", (s) => {
      if (s === "active") refresh();
    });
    return () => {
      unsubscribe();
      appState.remove();
    };
  }, [queryClient]);

  return useQuery({
    queryKey: FLOW_QUERY_KEY,
    queryFn: loadAll,
    staleTime: Infinity, // only invalidated by writes / sync
    gcTime: Infinity,
  });
}

/** Derived numbers for every screen, plus the data they were derived from. */
export function useFlowStats() {
  const { data } = useFlowData();
  return useMemo(() => {
    if (!data) return null;
    return {
      ...computeStats({
        today: data.today,
        tasks: data.tasks,
        sessions: data.sessions,
        health: data.health,
        anchorId: data.anchorId,
        shutdownStreak: data.shutdownStreak,
      }),
      projects: data.projects,
      domains: data.domains,
    };
  }, [data]);
}
