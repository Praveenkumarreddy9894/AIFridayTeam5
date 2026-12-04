import { Link } from "react-router-dom";
import { ArrowRight, ClipboardList } from "lucide-react";
import type { Meeting } from "@app/shared";
import { Tile } from "@/components/Tile";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PREP_STATUS_LABEL } from "@/goals/wording";
import { formatDate } from "@/portfolio/portfolioModel";

/** Customer home: the next adviser meeting and a way into the prep flow (component 07). */
export function MeetingPrepTile({ meeting }: { meeting: Meeting | null }) {
  return (
    <Tile
      span="2x1"
      tag="Adviser meeting"
      title={meeting ? `Next meeting: ${formatDate(meeting.scheduledFor)}` : "No meeting booked"}
      action={
        meeting && (
          <Badge variant={meeting.prep.status === "completed" ? "success" : "warning"}>
            {PREP_STATUS_LABEL[meeting.prep.status]}
          </Badge>
        )
      }
    >
      <p className="text-sm text-muted-foreground">
        {meeting
          ? "Look over your goals and send your questions ahead, so the meeting can focus on what matters to you. Takes about 5 minutes."
          : "When a meeting with your adviser is booked, you can prepare for it here."}
      </p>
      {meeting && (
        <Button asChild className="mt-auto w-fit">
          <Link to="/prep">
            <ClipboardList aria-hidden />
            {meeting.prep.status === "completed" ? "Review my prep" : "Prepare for the meeting"}
            <ArrowRight aria-hidden />
          </Link>
        </Button>
      )}
    </Tile>
  );
}
