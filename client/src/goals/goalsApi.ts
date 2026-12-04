import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adviserQueueSchema,
  changeRequestSchema,
  goalsOverviewSchema,
  meetingSchema,
  type DecisionBody,
  type GoalChangeBody,
} from "@app/shared";
import { apiRequest } from "@/lib/apiClient";

export const GOALS_KEY = ["goals"] as const;
export const ADVISER_QUEUE_KEY = ["adviser", "queue"] as const;

/** GET /api/goals → the signed-in customer's goals, pending changes and next meeting. */
export function useGoals() {
  return useQuery({
    queryKey: GOALS_KEY,
    queryFn: async ({ signal }) => goalsOverviewSchema.parse(await apiRequest("/api/goals", { signal })),
    staleTime: 60 * 1000,
  });
}

/** Every goal change is a request for the adviser to confirm (component 04). */
export function useSubmitGoalChange() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: GoalChangeBody) =>
      changeRequestSchema.parse(await apiRequest("/api/goals/changes", { method: "POST", body })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: GOALS_KEY }),
  });
}

export function useWithdrawGoalChange() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (requestId: string) =>
      apiRequest(`/api/goals/changes/${encodeURIComponent(requestId)}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: GOALS_KEY }),
  });
}

export function useStartPrep() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () =>
      meetingSchema.parse(await apiRequest("/api/goals/prep/start", { method: "POST" })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: GOALS_KEY }),
  });
}

export function useCompletePrep() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (questions: string[]) =>
      meetingSchema.parse(
        await apiRequest("/api/goals/prep/complete", { method: "POST", body: { questions } }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: GOALS_KEY }),
  });
}

/** GET /api/adviser/queue → bankers only. */
export function useAdviserQueue() {
  return useQuery({
    queryKey: ADVISER_QUEUE_KEY,
    queryFn: async ({ signal }) =>
      adviserQueueSchema.parse(await apiRequest("/api/adviser/queue", { signal })),
    staleTime: 30 * 1000,
  });
}

export function useDecideChange() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ requestId, ...body }: DecisionBody & { requestId: string }) =>
      changeRequestSchema.parse(
        await apiRequest(`/api/adviser/changes/${encodeURIComponent(requestId)}/decision`, {
          method: "POST",
          body,
        }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADVISER_QUEUE_KEY }),
  });
}
