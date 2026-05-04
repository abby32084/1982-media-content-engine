import { useState } from "react";
import { useTenant } from "@/lib/tenant-context";
import {
  useListIdeas,
  useGetIdeasSummary,
  useCreateIdea,
  useUpdateIdea,
  useDeleteIdea,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from "@/components/ui/sheet";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { Plus, ExternalLink, Trash2, ArrowRight, Search } from "lucide-react";
import { Label } from "@/components/ui/label";

const STATUS_OPTIONS = [
  { value: "raw", label: "Raw" },
  { value: "developing", label: "Developing" },
  { value: "ready", label: "Ready" },
  { value: "in_studio", label: "In Studio" },
  { value: "published", label: "Published" },
  { value: "archived", label: "Archived" },
];

const INTENT_OPTIONS = [
  { value: "personal_brand", label: "Personal Brand" },
  { value: "radicl_promotional", label: "Promotional" },
  { value: "thought_leadership", label: "Thought Leadership" },
  { value: "educational", label: "Educational" },
];

const SOURCE_OPTIONS = [
  { value: "notion", label: "Notion" },
  { value: "manual", label: "Manual" },
  { value: "claude", label: "Claude" },
  { value: "conversation", label: "Conversation" },
  { value: "research", label: "Research" },
];

function statusBadgeVariant(status: string): "default" | "secondary" | "outline" | "destructive" {
  if (status === "ready") return "default";
  if (status === "published") return "default";
  if (status === "archived") return "outline";
  return "secondary";
}

const createIdeaSchema = z.object({
  title: z.string().min(1, "Title is required"),
  rawCapture: z.string().optional(),
  intent: z.string().optional(),
  status: z.string().optional(),
  sourceType: z.string().optional(),
  audienceLane: z.string().optional(),
  notes: z.string().optional(),
});

export default function Ideas() {
  const { activeTenantId } = useTenant();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [statusFilter, setStatusFilter] = useState("all");
  const [intentFilter, setIntentFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [sort, setSort] = useState("newest");
  const [search, setSearch] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedIdea, setSelectedIdea] = useState<any | null>(null);
  const [editNotes, setEditNotes] = useState("");
  const [editStatus, setEditStatus] = useState("");

  const queryParams = {
    tenantId: activeTenantId!,
    ...(statusFilter !== "all" ? { status: statusFilter } : {}),
    ...(intentFilter !== "all" ? { intent: intentFilter } : {}),
    ...(sourceFilter !== "all" ? { sourceType: sourceFilter } : {}),
    ...(search.trim() ? { search: search.trim() } : {}),
    sort: sort as "newest" | "oldest" | "priority",
  };

  const { data: ideas = [], isLoading } = useListIdeas(queryParams, {
    query: {
      enabled: !!activeTenantId,
      queryKey: ["listIdeas", activeTenantId, statusFilter, intentFilter, sourceFilter, sort, search],
    },
  });

  const { data: summary } = useGetIdeasSummary(
    { tenantId: activeTenantId! },
    { query: { enabled: !!activeTenantId, queryKey: ["ideasSummary", activeTenantId] } }
  );

  const createIdea = useCreateIdea();
  const updateIdea = useUpdateIdea();
  const deleteIdea = useDeleteIdea();

  const form = useForm<z.infer<typeof createIdeaSchema>>({
    resolver: zodResolver(createIdeaSchema),
    defaultValues: { title: "", rawCapture: "", intent: "thought_leadership", status: "raw", sourceType: "manual" },
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["listIdeas"] });
    queryClient.invalidateQueries({ queryKey: ["ideasSummary"] });
    queryClient.invalidateQueries({ queryKey: ["dashboardSummary"] });
  };

  const onSubmit = (data: z.infer<typeof createIdeaSchema>) => {
    if (!activeTenantId) return;
    createIdea.mutate(
      { data: { tenantId: activeTenantId, ...data } },
      {
        onSuccess: () => {
          setIsCreateOpen(false);
          form.reset();
          invalidate();
          toast({ title: "Idea captured" });
        },
      }
    );
  };

  const openDetail = (idea: any) => {
    setSelectedIdea(idea);
    setEditNotes(idea.notes ?? "");
    setEditStatus(idea.status);
  };

  const saveDetail = () => {
    if (!selectedIdea) return;
    updateIdea.mutate(
      { id: selectedIdea.id, data: { status: editStatus, notes: editNotes } },
      {
        onSuccess: (updated) => {
          setSelectedIdea(updated);
          invalidate();
          toast({ title: "Idea updated" });
        },
      }
    );
  };

  const handleStatusChange = (ideaId: number, newStatus: string) => {
    updateIdea.mutate(
      { id: ideaId, data: { status: newStatus } },
      { onSuccess: () => invalidate() }
    );
  };

  const handleDelete = (ideaId: number) => {
    deleteIdea.mutate({ id: ideaId }, {
      onSuccess: () => {
        setSelectedIdea(null);
        invalidate();
        toast({ title: "Idea deleted" });
      },
    });
  };

  if (!activeTenantId) return null;

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Idea Backlog</h1>
          <p className="text-muted-foreground mt-1">
            {summary ? `${summary.total} ideas — ${summary.recentCount} this week` : "Capture and refine content concepts."}
          </p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button className="flex items-center gap-2">
              <Plus className="h-4 w-4" /> New Idea
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[520px]">
            <DialogHeader>
              <DialogTitle>Capture Idea</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField control={form.control} name="title" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl><Input placeholder="What's the idea?" autoFocus {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="rawCapture" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Raw Capture <span className="text-muted-foreground font-normal">(optional)</span></FormLabel>
                    <FormControl><Textarea placeholder="Brain dump — any context, observations, or draft copy…" rows={3} {...field} /></FormControl>
                  </FormItem>
                )} />
                <div className="grid grid-cols-2 gap-4">
                  <FormField control={form.control} name="intent" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Intent</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          {INTENT_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="status" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Status</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          {STATUS_OPTIONS.slice(0, 3).map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <FormField control={form.control} name="sourceType" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Source</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          {SOURCE_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="audienceLane" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Audience Lane <span className="text-muted-foreground font-normal">(opt)</span></FormLabel>
                      <FormControl><Input placeholder="e.g. Founders" {...field} /></FormControl>
                    </FormItem>
                  )} />
                </div>
                <div className="flex justify-end pt-2">
                  <Button type="submit" disabled={createIdea.isPending}>
                    {createIdea.isPending ? "Saving…" : "Save Idea"}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Summary bar */}
      {summary && (
        <div className="flex flex-wrap gap-2">
          {Object.entries(summary.byStatus).map(([s, count]) => (
            <button
              key={s}
              onClick={() => setStatusFilter(statusFilter === s ? "all" : s)}
              className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border transition-colors
                ${statusFilter === s
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-muted text-muted-foreground border-border hover:bg-muted/80"
                }`}
            >
              <span className="capitalize">{s.replace(/_/g, " ")}</span>
              <span className="font-bold">{count as number}</span>
            </button>
          ))}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search ideas…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={intentFilter} onValueChange={setIntentFilter}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="Intent" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Intents</SelectItem>
            {INTENT_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={sourceFilter} onValueChange={setSourceFilter}>
          <SelectTrigger className="w-[140px]"><SelectValue placeholder="Source" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Sources</SelectItem>
            {SOURCE_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger className="w-[130px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="newest">Newest</SelectItem>
            <SelectItem value="oldest">Oldest</SelectItem>
            <SelectItem value="priority">Priority</SelectItem>
          </SelectContent>
        </Select>
        {(statusFilter !== "all" || intentFilter !== "all" || sourceFilter !== "all" || search) && (
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground"
            onClick={() => {
              setStatusFilter("all");
              setIntentFilter("all");
              setSourceFilter("all");
              setSearch("");
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      {/* Ideas list */}
      <div className="grid gap-3">
        {isLoading ? (
          Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)
        ) : ideas.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground bg-card rounded-lg border border-border">
            <Lightbulb className="w-10 h-10 mx-auto mb-3 text-muted-foreground/40" />
            <p className="text-sm">No ideas match your filters.</p>
          </div>
        ) : (
          ideas.map((idea) => (
            <Card
              key={idea.id}
              className="cursor-pointer hover:border-primary/40 transition-colors"
              onClick={() => openDetail(idea)}
            >
              <CardContent className="p-5 flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold truncate">{idea.title}</h3>
                  {idea.rawCapture && (
                    <p className="text-sm text-muted-foreground mt-1 line-clamp-1">{idea.rawCapture}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <Badge variant={statusBadgeVariant(idea.status)} className="text-xs">
                      {idea.status.replace(/_/g, " ")}
                    </Badge>
                    {idea.intent && (
                      <Badge variant="outline" className="text-xs text-muted-foreground capitalize">
                        {idea.intent.replace(/_/g, " ")}
                      </Badge>
                    )}
                    {idea.sourceType && idea.sourceType !== "manual" && (
                      <Badge variant="outline" className="text-xs text-muted-foreground capitalize">
                        {idea.sourceType}
                      </Badge>
                    )}
                    {idea.notionPageId && (
                      <span className="text-xs text-muted-foreground/60 flex items-center gap-1">
                        <ExternalLink className="h-3 w-3" /> Notion
                      </span>
                    )}
                    <span className="text-xs text-muted-foreground ml-auto">
                      {format(new Date(idea.createdAt), "MMM d, yyyy")}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                  <Select
                    value={idea.status}
                    onValueChange={(val) => handleStatusChange(idea.id, val)}
                  >
                    <SelectTrigger className="w-[130px] h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUS_OPTIONS.map(o => (
                        <SelectItem key={o.value} value={o.value} className="text-xs">{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Idea Detail Panel */}
      <Sheet open={!!selectedIdea} onOpenChange={(open) => { if (!open) setSelectedIdea(null); }}>
        <SheetContent className="w-full sm:max-w-[520px] overflow-y-auto">
          {selectedIdea && (
            <>
              <SheetHeader className="mb-6">
                <SheetTitle className="text-xl">{selectedIdea.title}</SheetTitle>
                <SheetDescription className="flex items-center gap-2 flex-wrap">
                  <Badge variant={statusBadgeVariant(editStatus)}>
                    {editStatus.replace(/_/g, " ")}
                  </Badge>
                  {selectedIdea.notionPageId && (
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <ExternalLink className="h-3 w-3" />
                      Synced from Notion
                    </span>
                  )}
                  <span className="text-xs text-muted-foreground ml-auto">
                    ID #{selectedIdea.id}
                  </span>
                </SheetDescription>
              </SheetHeader>

              <div className="space-y-6">
                {selectedIdea.rawCapture && (
                  <div>
                    <Label className="text-xs text-muted-foreground uppercase tracking-wide mb-2 block">Raw Capture</Label>
                    <p className="text-sm bg-muted/50 rounded-md p-3 leading-relaxed">{selectedIdea.rawCapture}</p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <Label className="text-xs text-muted-foreground uppercase tracking-wide mb-1 block">Intent</Label>
                    <p className="capitalize">{selectedIdea.intent?.replace(/_/g, " ") || "—"}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground uppercase tracking-wide mb-1 block">Source</Label>
                    <p className="capitalize">{selectedIdea.sourceType || "—"}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground uppercase tracking-wide mb-1 block">Audience Lane</Label>
                    <p>{selectedIdea.audienceLane || "—"}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground uppercase tracking-wide mb-1 block">Priority</Label>
                    <p>{selectedIdea.priority ?? "—"}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground uppercase tracking-wide mb-1 block">Format Hints</Label>
                    <p className="text-muted-foreground">{selectedIdea.formatHints || "—"}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground uppercase tracking-wide mb-1 block">Tags</Label>
                    <p className="text-muted-foreground">{selectedIdea.intentTags || "—"}</p>
                  </div>
                </div>

                <div>
                  <Label className="text-xs text-muted-foreground uppercase tracking-wide mb-2 block">Status</Label>
                  <Select value={editStatus} onValueChange={setEditStatus}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUS_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-xs text-muted-foreground uppercase tracking-wide mb-2 block">Notes</Label>
                  <Textarea
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="Add notes, context, or next steps…"
                    rows={4}
                  />
                </div>

                <div className="text-xs text-muted-foreground space-y-1">
                  <p>Created: {format(new Date(selectedIdea.createdAt), "MMM d, yyyy h:mm a")}</p>
                  <p>Updated: {format(new Date(selectedIdea.updatedAt), "MMM d, yyyy h:mm a")}</p>
                  {selectedIdea.notionPageId && (
                    <p className="font-mono text-muted-foreground/60">Notion: {selectedIdea.notionPageId}</p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-border">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:bg-destructive/10"
                    onClick={() => handleDelete(selectedIdea.id)}
                    disabled={deleteIdea.isPending}
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete
                  </Button>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" disabled title="Phase 2 — Promote to Studio">
                      <ArrowRight className="h-4 w-4 mr-2" />
                      To Studio
                    </Button>
                    <Button size="sm" onClick={saveDetail} disabled={updateIdea.isPending}>
                      {updateIdea.isPending ? "Saving…" : "Save Changes"}
                    </Button>
                  </div>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function Lightbulb(props: any) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/>
      <path d="M9 18h6"/><path d="M10 22h4"/>
    </svg>
  );
}
