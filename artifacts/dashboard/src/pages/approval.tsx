import { useState } from "react";
import { useTenant } from "@/lib/tenant-context";
import { useListPendingApproval, useUpdateStudioOutput, type StudioOutput } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { Check, X, MessageSquare, ChevronDown, ChevronUp, ClipboardCheck } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function Approval() {
  const { activeTenantId } = useTenant();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: outputs = [], isLoading } = useListPendingApproval(
    { tenantId: activeTenantId! },
    { query: { enabled: !!activeTenantId, queryKey: ["listPendingApproval", activeTenantId] } }
  );

  const updateOutput = useUpdateStudioOutput();

  const [notes, setNotes] = useState<Record<number, string>>({});
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});

  const toggleExpand = (id: number) =>
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));

  const handleAction = (id: number, status: "approved" | "rejected") => {
    const reviewNotes = notes[id]?.trim() || undefined;
    updateOutput.mutate(
      {
        id,
        data: {
          status,
          ...(status === "approved" ? { approvedAt: new Date().toISOString() } : {}),
          ...(reviewNotes ? { reviewNotes } : {}),
        },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["listPendingApproval"] });
          queryClient.invalidateQueries({ queryKey: ["dashboardSummary"] });
          toast({
            title: status === "approved" ? "Approved" : "Rejected",
            description: `Output #${id} has been ${status}.`,
          });
        },
        onError: () => {
          toast({ title: "Error", description: "Failed to update output.", variant: "destructive" });
        },
      }
    );
  };

  if (!activeTenantId) return null;

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Approval Queue</h1>
          <p className="text-muted-foreground mt-1">
            {isLoading
              ? "Loading…"
              : outputs.length === 0
              ? "Queue is clear"
              : `${outputs.length} output${outputs.length !== 1 ? "s" : ""} awaiting review`}
          </p>
        </div>
        {!isLoading && outputs.length > 0 && (
          <Badge variant="outline" className="bg-amber-500/10 text-amber-700 border-amber-200 dark:text-amber-300 dark:border-amber-800 text-sm px-3 py-1">
            {outputs.length} pending
          </Badge>
        )}
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {isLoading ? (
          Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-64 w-full" />)
        ) : outputs.length === 0 ? (
          <div className="col-span-full text-center py-16 text-muted-foreground bg-card rounded-lg border border-border">
            <ClipboardCheck className="w-12 h-12 mx-auto mb-4 text-muted-foreground/40" />
            <p className="font-medium">Queue is clear</p>
            <p className="text-sm mt-1">All studio outputs have been reviewed.</p>
          </div>
        ) : (
          (outputs as StudioOutput[]).map((output) => (
            <OutputCard
              key={output.id}
              output={output}
              note={notes[output.id] ?? ""}
              onNoteChange={(v) => setNotes((prev) => ({ ...prev, [output.id]: v }))}
              isExpanded={!!expanded[output.id]}
              onToggleExpand={() => toggleExpand(output.id)}
              onApprove={() => handleAction(output.id, "approved")}
              onReject={() => handleAction(output.id, "rejected")}
              isPending={updateOutput.isPending}
            />
          ))
        )}
      </div>
    </div>
  );
}

/* ── Output Card ─────────────────────────────────────────────────── */

function OutputCard({
  output,
  note,
  onNoteChange,
  isExpanded,
  onToggleExpand,
  onApprove,
  onReject,
  isPending,
}: {
  output: StudioOutput;
  note: string;
  onNoteChange: (v: string) => void;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onApprove: () => void;
  onReject: () => void;
  isPending: boolean;
}) {
  const content = output.draftContent ?? "";
  const needsToggle = content.length > 300;

  return (
    <Card className="flex flex-col border border-border">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <CardTitle className="text-base leading-tight">
            Output #{output.id}
            {output.studioType && (
              <span className="font-normal text-muted-foreground ml-2 text-sm">
                — {output.studioType.replace(/_/g, " ")}
              </span>
            )}
          </CardTitle>
          <Badge variant="outline">{output.studioType.replace(/_/g, " ")}</Badge>
        </div>
        <div className="text-xs text-muted-foreground mt-1 flex items-center gap-2 flex-wrap">
          <span>Created {format(new Date(output.createdAt), "MMM d, yyyy 'at' h:mm a")}</span>
          {output.channel && (
            <>
              <span className="opacity-40">·</span>
              <Badge variant="secondary" className="text-xs">{output.channel}</Badge>
            </>
          )}
        </div>
      </CardHeader>

      <CardContent className="flex-1 space-y-4">
        {/* Draft content */}
        <div>
          <p className="text-xs font-medium text-muted-foreground mb-1.5 uppercase tracking-wide">Draft</p>
          <div className="bg-muted/50 p-4 rounded-md text-sm whitespace-pre-wrap relative">
            <div className={needsToggle && !isExpanded ? "max-h-36 overflow-hidden" : ""}>
              {content || "No draft content provided."}
            </div>
            {needsToggle && !isExpanded && (
              <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-muted/80 to-transparent rounded-b-md" />
            )}
          </div>
          {needsToggle && (
            <button
              onClick={onToggleExpand}
              className="text-xs text-muted-foreground flex items-center gap-1 mt-1 hover:text-foreground transition-colors"
            >
              {isExpanded ? (
                <><ChevronUp className="w-3 h-3" /> Show less</>
              ) : (
                <><ChevronDown className="w-3 h-3" /> Show full draft</>
              )}
            </button>
          )}
        </div>

        {/* Existing review notes (from previous review) */}
        {output.reviewNotes && (
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-1.5 uppercase tracking-wide">Previous notes</p>
            <div className="text-sm text-muted-foreground bg-card border border-border rounded-md px-3 py-2 italic">
              {output.reviewNotes}
            </div>
          </div>
        )}

        {/* Inline review notes textarea */}
        <div>
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5 mb-1.5">
            <MessageSquare className="w-3.5 h-3.5" />
            Review note (optional)
          </label>
          <Textarea
            value={note}
            onChange={(e) => onNoteChange(e.target.value)}
            placeholder="Add feedback for the record…"
            className="text-sm resize-none h-20"
            disabled={isPending}
          />
        </div>
      </CardContent>

      <CardFooter className="flex justify-end gap-2 pt-4 border-t border-border">
        <Button
          variant="outline"
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
          onClick={onReject}
          disabled={isPending}
        >
          <X className="w-4 h-4 mr-2" />
          Reject
        </Button>
        <Button
          onClick={onApprove}
          disabled={isPending}
          className="bg-primary text-primary-foreground"
        >
          <Check className="w-4 h-4 mr-2" />
          Approve
        </Button>
      </CardFooter>
    </Card>
  );
}
