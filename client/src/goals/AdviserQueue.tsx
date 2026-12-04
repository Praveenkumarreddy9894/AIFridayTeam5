import { useState } from "react";
import { Check, RefreshCcw, X } from "lucide-react";
import { toast } from "sonner";
import type { AdviserChange, AdviserClient, PrepStatus } from "@app/shared";
import { Tile } from "@/components/Tile";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ApiError } from "@/lib/apiClient";
import { formatINR } from "@/lib/utils";
import { useAdviserQueue, useDecideChange } from "@/goals/goalsApi";
import { CHANGE_KIND_LABEL, PREP_STATUS_LABEL } from "@/goals/wording";
import { formatDate } from "@/portfolio/portfolioModel";

const prepBadge = (status: PrepStatus) => (
  <Badge variant={status === "completed" ? "success" : status === "in_progress" ? "ai" : "warning"}>
    {PREP_STATUS_LABEL[status]}
  </Badge>
);

const formatDuration = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}`;

/** Banker home: prep status (08) and the goal-change validation queue (04). Fills whole grid rows. */
export function AdviserQueue() {
  const queue = useAdviserQueue();

  if (queue.isPending) {
    return (
      <>
        <Tile hero tag="Client meetings">
          <p role="status" className="sr-only">
            Loading client meetings…
          </p>
          <Skeleton className="h-10 w-20 bg-primary-foreground/20" />
        </Tile>
        {["Prep completed", "Changes to validate", "Median prep time"].map((tag) => (
          <Tile key={tag} tag={tag}>
            <Skeleton className="h-8 w-20" />
          </Tile>
        ))}
      </>
    );
  }
  if (queue.isError) {
    return (
      <Tile span="4x1" tag="Clients" title="Meeting prep and goal changes">
        <Alert variant="destructive" title="We couldn't load your client queue.">
          Please try again in a moment.
        </Alert>
        <Button variant="secondary" className="w-fit" onClick={() => void queue.refetch()}>
          <RefreshCcw aria-hidden /> Try again
        </Button>
      </Tile>
    );
  }

  const { metrics, clients } = queue.data;
  const changes = clients.flatMap((c) => c.pendingChanges.map((change) => ({ client: c, change })));
  return (
    <>
      <Tile hero tag="Client meetings">
        <p className="font-mono text-[40px] font-bold leading-none">{metrics.meetingsUpcoming}</p>
        <p className="text-sm text-primary-foreground">In the next 14 days</p>
      </Tile>
      <Tile tag="Prep completed">
        <p className="font-mono text-3xl font-bold">
          {metrics.prepCompleted}/{metrics.meetingsUpcoming}
        </p>
        <p className="text-xs text-muted-foreground">Clients who prepared</p>
      </Tile>
      <Tile tag="Changes to validate">
        <p className="font-mono text-3xl font-bold">{metrics.pendingChanges}</p>
        {metrics.pendingChanges > 0 && (
          <Badge variant="warning" className="w-fit">
            Awaiting you
          </Badge>
        )}
      </Tile>
      <Tile tag="Median prep time">
        <p className="font-mono text-3xl font-bold">
          {metrics.medianPrepSeconds === null ? "—" : formatDuration(metrics.medianPrepSeconds)}
        </p>
        <p className="text-xs text-muted-foreground">Target: 5 minutes or less</p>
      </Tile>

      <Tile span="4x1" tag="Meeting prep" title="Upcoming client meetings">
        {clients.length === 0 ? (
          <p className="text-sm text-muted-foreground">No clients with goals or meetings yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Client</TableHead>
                <TableHead>Meeting</TableHead>
                <TableHead>Prep</TableHead>
                <TableHead>Prep time</TableHead>
                <TableHead>Questions</TableHead>
                <TableHead className="text-right">Goals to review</TableHead>
                <TableHead className="text-right">Changes pending</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {clients.map((c) => (
                <PrepRow key={c.customer.id} client={c} />
              ))}
            </TableBody>
          </Table>
        )}
      </Tile>

      <Tile span="4x1" tag="Goal validation" title="Goal changes waiting for you">
        <p className="text-xs text-muted-foreground">
          Only changes you confirm update the client&apos;s goals and suitability record.
        </p>
        {changes.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing to validate.</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2" aria-label="Goal changes waiting for validation">
            {changes.map(({ client, change }) => (
              <ChangeCard key={change.request.id} clientName={client.customer.name} change={change} />
            ))}
          </ul>
        )}
      </Tile>
    </>
  );
}

function PrepRow({ client }: { client: AdviserClient }) {
  const { meeting } = client;
  return (
    <TableRow>
      <TableCell className="font-medium">{client.customer.name}</TableCell>
      <TableCell className="font-mono">
        {meeting ? formatDate(meeting.scheduledFor) : "None booked"}
      </TableCell>
      <TableCell>{meeting ? prepBadge(meeting.prep.status) : "—"}</TableCell>
      <TableCell className="font-mono">
        {meeting?.prep.seconds != null ? formatDuration(meeting.prep.seconds) : "—"}
      </TableCell>
      <TableCell>
        {meeting && meeting.prep.questions.length > 0 ? (
          <details>
            <summary className="cursor-pointer rounded-sm text-xs font-medium text-acc-ink">
              {meeting.prep.questions.length} {meeting.prep.questions.length === 1 ? "question" : "questions"}
            </summary>
            <ol className="mt-1 list-decimal pl-4 text-xs whitespace-normal">
              {meeting.prep.questions.map((q, i) => (
                <li key={i}>{q}</li>
              ))}
            </ol>
          </details>
        ) : (
          <span className="text-xs text-muted-foreground">None</span>
        )}
      </TableCell>
      <TableCell className="text-right font-mono">{client.goalsNeedingReview}</TableCell>
      <TableCell className="text-right font-mono">{client.pendingChanges.length}</TableCell>
    </TableRow>
  );
}

function ChangeCard({ clientName, change }: { clientName: string; change: AdviserChange }) {
  const decide = useDecideChange();
  const [note, setNote] = useState("");
  const { request, current } = change;
  const p = request.proposed;
  const noteId = `note-${request.id}`;

  const act = (decision: "approve" | "reject") =>
    decide.mutate(
      { requestId: request.id, decision, ...(note.trim() ? { note: note.trim() } : {}) },
      {
        onSuccess: () =>
          toast.success(decision === "approve" ? "Change confirmed." : "Change returned to client."),
        onError: (err) =>
          toast.error(
            err instanceof ApiError && err.serverMessage
              ? err.serverMessage
              : "We couldn't save that decision.",
          ),
      },
    );

  const rows: Array<[string, string | undefined, string]> = [
    ["Goal", current?.name, p.name],
    ["Target", current ? formatINR(current.targetAmount) : undefined, formatINR(p.targetAmount)],
    ["Date", current ? formatDate(current.targetDate) : undefined, formatDate(p.targetDate)],
    [
      "Holdings",
      current ? change.currentHoldings.join(", ") || "None" : undefined,
      change.proposedHoldings.join(", ") || "None",
    ],
  ];

  return (
    <li className="flex flex-col gap-3 rounded-xl border border-line2 bg-sunk p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold">{clientName}</span>
        <Badge variant="ai">{CHANGE_KIND_LABEL[request.kind]}</Badge>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead />
            {current && <TableHead>On record</TableHead>}
            <TableHead>{request.kind === "reconfirm" ? "Confirmed as" : "Proposed"}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(([label, was, now]) => (
            <TableRow key={label}>
              <TableHead scope="row">{label}</TableHead>
              {current && <TableCell className="whitespace-normal">{was}</TableCell>}
              <TableCell
                className={
                  was !== undefined && was !== now ? "whitespace-normal font-semibold" : "whitespace-normal"
                }
              >
                {now}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={noteId} className="text-xs font-medium">
          Note to client (optional)
        </label>
        <Input id={noteId} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={decide.isPending} onClick={() => act("approve")}>
          <Check aria-hidden /> Confirm
        </Button>
        <Button size="sm" variant="destructive" disabled={decide.isPending} onClick={() => act("reject")}>
          <X aria-hidden /> Return to client
        </Button>
      </div>
    </li>
  );
}
