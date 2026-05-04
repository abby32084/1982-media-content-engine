import { useState } from "react";
import { useTenant } from "@/lib/tenant-context";
import { useListStudioOutputs, type StudioOutput } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  format,
  isPast,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameDay,
  addMonths,
  subMonths,
  startOfWeek,
  endOfWeek,
  addWeeks,
  subWeeks,
  isToday,
} from "date-fns";
import {
  Calendar as CalendarIcon,
  Clock,
  ChevronLeft,
  ChevronRight,
  LayoutList,
  Grid3x3,
} from "lucide-react";

type ViewMode = "timeline" | "month";

const CHANNEL_COLORS: Record<string, string> = {
  linkedin: "bg-blue-500/10 text-blue-700 border-blue-200 dark:text-blue-300 dark:border-blue-800",
  newsletter: "bg-amber-500/10 text-amber-700 border-amber-200 dark:text-amber-300 dark:border-amber-800",
  instagram: "bg-pink-500/10 text-pink-700 border-pink-200 dark:text-pink-300 dark:border-pink-800",
  twitter: "bg-sky-500/10 text-sky-700 border-sky-200 dark:text-sky-300 dark:border-sky-800",
  youtube: "bg-red-500/10 text-red-700 border-red-200 dark:text-red-300 dark:border-red-800",
};

const channelColor = (ch?: string | null) =>
  ch && CHANNEL_COLORS[ch.toLowerCase()]
    ? CHANNEL_COLORS[ch.toLowerCase()]
    : "bg-muted text-foreground border-border";

export default function CalendarPage() {
  const { activeTenantId } = useTenant();
  const [viewMode, setViewMode] = useState<ViewMode>("timeline");
  const [channelFilter, setChannelFilter] = useState<string>("all");
  const [currentDate, setCurrentDate] = useState(new Date());

  const { data: allOutputs = [], isLoading } = useListStudioOutputs(
    { tenantId: activeTenantId!, status: "scheduled" },
    { query: { enabled: !!activeTenantId, queryKey: ["listStudioOutputs", activeTenantId, "scheduled"] } }
  );

  const channels = ["all", ...Array.from(new Set(allOutputs.map((o) => o.channel).filter(Boolean) as string[]))];

  const outputs = allOutputs
    .filter((o) => channelFilter === "all" || o.channel === channelFilter)
    .sort((a, b) => {
      if (!a.scheduledAt) return 1;
      if (!b.scheduledAt) return -1;
      return new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime();
    });

  if (!activeTenantId) return null;

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Content Calendar</h1>
          <p className="text-muted-foreground mt-1">
            {isLoading ? "Loading…" : `${outputs.length} scheduled piece${outputs.length !== 1 ? "s" : ""}`}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Channel filter */}
          <div className="flex items-center gap-1 flex-wrap">
            {channels.map((ch) => (
              <button
                key={ch}
                onClick={() => setChannelFilter(ch)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition-all ${
                  channelFilter === ch
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-card border-border text-muted-foreground hover:border-primary/50"
                }`}
              >
                {ch === "all" ? "All channels" : ch}
              </button>
            ))}
          </div>

          {/* View toggle */}
          <div className="flex border border-border rounded-md overflow-hidden ml-2">
            <button
              onClick={() => setViewMode("timeline")}
              className={`px-3 py-1.5 flex items-center gap-1.5 text-xs transition-colors ${
                viewMode === "timeline" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
              Timeline
            </button>
            <button
              onClick={() => setViewMode("month")}
              className={`px-3 py-1.5 flex items-center gap-1.5 text-xs transition-colors ${
                viewMode === "month" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"
              }`}
            >
              <Grid3x3 className="w-3.5 h-3.5" />
              Month
            </button>
          </div>
        </div>
      </div>

      {/* Month navigator (both views) */}
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={() =>
            setCurrentDate(viewMode === "month" ? subMonths(currentDate, 1) : subWeeks(currentDate, 1))
          }
        >
          <ChevronLeft className="w-4 h-4" />
        </Button>
        <span className="text-sm font-medium min-w-[140px] text-center">
          {viewMode === "month"
            ? format(currentDate, "MMMM yyyy")
            : `Week of ${format(startOfWeek(currentDate), "MMM d")} – ${format(endOfWeek(currentDate), "MMM d, yyyy")}`}
        </span>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={() =>
            setCurrentDate(viewMode === "month" ? addMonths(currentDate, 1) : addWeeks(currentDate, 1))
          }
        >
          <ChevronRight className="w-4 h-4" />
        </Button>
        <Button variant="ghost" size="sm" className="text-xs h-8" onClick={() => setCurrentDate(new Date())}>
          Today
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-28 w-full" />)}
        </div>
      ) : viewMode === "timeline" ? (
        <TimelineView outputs={outputs} currentDate={currentDate} />
      ) : (
        <MonthView outputs={outputs} currentDate={currentDate} />
      )}
    </div>
  );
}

/* ── Timeline View ─────────────────────────────────────────────── */

function TimelineView({
  outputs,
  currentDate,
}: {
  outputs: StudioOutput[];
  currentDate: Date;
}) {
  const weekStart = startOfWeek(currentDate);
  const weekEnd = endOfWeek(currentDate);

  const inWindow = outputs.filter((o) => {
    if (!o.scheduledAt) return false;
    const d = new Date(o.scheduledAt);
    return d >= weekStart && d <= weekEnd;
  });

  const outside = outputs.filter((o) => {
    if (!o.scheduledAt) return true;
    const d = new Date(o.scheduledAt);
    return d < weekStart || d > weekEnd;
  });

  const visible = inWindow.length > 0 ? inWindow : outside.slice(0, 10);

  if (visible.length === 0) {
    return <EmptyState label="No content scheduled for this week." />;
  }

  return (
    <div className="relative border-l-2 border-muted pl-8 ml-4 space-y-6 pb-12">
      {visible.map((output) => {
        const isDone = output.scheduledAt ? isPast(new Date(output.scheduledAt)) : false;
        return (
          <div key={output.id} className="relative max-w-3xl">
            <div
              className={`absolute -left-[41px] p-2 rounded-full border-2 bg-background ${
                isDone ? "border-muted-foreground text-muted-foreground" : "border-primary text-primary"
              }`}
            >
              <Clock className="w-4 h-4" />
            </div>

            <Card className={isDone ? "opacity-60" : ""}>
              <CardContent className="p-5">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <div className="font-semibold flex items-center gap-2">
                      {output.scheduledAt
                        ? format(new Date(output.scheduledAt), "EEEE, MMM d, yyyy")
                        : "Unscheduled"}
                      {output.scheduledAt && (
                        <span className="text-sm font-normal text-muted-foreground">
                          at {format(new Date(output.scheduledAt), "h:mm a")}
                        </span>
                      )}
                    </div>
                    {isDone && (
                      <span className="text-xs text-muted-foreground mt-0.5 block">Published</span>
                    )}
                  </div>
                  <div className="flex gap-2 flex-wrap justify-end">
                    <Badge variant="outline">{output.studioType.replace(/_/g, " ")}</Badge>
                    {output.channel && (
                      <Badge variant="outline" className={channelColor(output.channel)}>
                        {output.channel}
                      </Badge>
                    )}
                  </div>
                </div>

                <div className="text-sm text-foreground bg-muted/50 p-4 rounded-md line-clamp-3">
                  {output.draftContent || "No content preview available."}
                </div>
              </CardContent>
            </Card>
          </div>
        );
      })}
    </div>
  );
}

/* ── Month View ───────────────────────────────────────────────── */

function MonthView({
  outputs,
  currentDate,
}: {
  outputs: StudioOutput[];
  currentDate: Date;
}) {
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const calStart = startOfWeek(monthStart);
  const calEnd = endOfWeek(monthEnd);
  const days = eachDayOfInterval({ start: calStart, end: calEnd });

  const byDay = (day: Date) =>
    outputs.filter((o) => o.scheduledAt && isSameDay(new Date(o.scheduledAt), day));

  if (outputs.length === 0) {
    return <EmptyState label="No content scheduled this month." />;
  }

  return (
    <div className="rounded-lg border border-border overflow-hidden">
      {/* Day headers */}
      <div className="grid grid-cols-7 bg-muted/50 border-b border-border">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div key={d} className="py-2 text-center text-xs font-medium text-muted-foreground">
            {d}
          </div>
        ))}
      </div>

      {/* Day cells */}
      <div className="grid grid-cols-7 divide-x divide-border">
        {days.map((day) => {
          const items = byDay(day);
          const isCurrentMonth = day.getMonth() === currentDate.getMonth();
          const today = isToday(day);

          return (
            <div
              key={day.toISOString()}
              className={`min-h-[96px] p-1.5 border-b border-border ${
                isCurrentMonth ? "bg-card" : "bg-muted/20"
              }`}
            >
              <div
                className={`text-xs font-medium w-6 h-6 flex items-center justify-center rounded-full mb-1 ${
                  today
                    ? "bg-primary text-primary-foreground"
                    : isCurrentMonth
                    ? "text-foreground"
                    : "text-muted-foreground"
                }`}
              >
                {format(day, "d")}
              </div>

              <div className="space-y-0.5">
                {items.slice(0, 3).map((o) => (
                  <div
                    key={o.id}
                    className={`text-[10px] leading-tight px-1.5 py-0.5 rounded border truncate ${channelColor(o.channel)}`}
                    title={o.draftContent?.slice(0, 120) ?? o.studioType}
                  >
                    {o.channel ?? o.studioType.replace(/_/g, " ")}
                  </div>
                ))}
                {items.length > 3 && (
                  <div className="text-[10px] text-muted-foreground px-1">+{items.length - 3} more</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function EmptyState({ label }: { label: string }) {
  return (
    <div className="text-center py-16 text-muted-foreground bg-card rounded-lg border border-border">
      <CalendarIcon className="w-12 h-12 mx-auto mb-4 text-muted-foreground/40" />
      <p className="font-medium">{label}</p>
      <p className="text-sm mt-1">Studio outputs with a scheduled date will appear here.</p>
    </div>
  );
}
