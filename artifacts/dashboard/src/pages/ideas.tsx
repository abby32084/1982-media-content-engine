import { useState } from "react";
import { useTenant } from "@/lib/tenant-context";
import { useListIdeas, useGetIdeasSummary, useCreateIdea, useUpdateIdea, getListIdeasQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

const createIdeaSchema = z.object({
  title: z.string().min(1, "Title is required"),
  intent: z.string().optional(),
  status: z.string().optional(),
});

export default function Ideas() {
  const { activeTenantId } = useTenant();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [intentFilter, setIntentFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const { data: ideas = [], isLoading } = useListIdeas(
    { 
      tenantId: activeTenantId!, 
      ...(statusFilter !== "all" ? { status: statusFilter } : {}),
      ...(intentFilter !== "all" ? { intent: intentFilter } : {})
    },
    { query: { enabled: !!activeTenantId, queryKey: ["listIdeas", activeTenantId, statusFilter, intentFilter] } }
  );

  const createIdea = useCreateIdea();
  const updateIdea = useUpdateIdea();

  const form = useForm<z.infer<typeof createIdeaSchema>>({
    resolver: zodResolver(createIdeaSchema),
    defaultValues: {
      title: "",
      intent: "thought_leadership",
      status: "raw",
    },
  });

  const onSubmit = (data: z.infer<typeof createIdeaSchema>) => {
    if (!activeTenantId) return;
    createIdea.mutate({
      data: {
        tenantId: activeTenantId,
        title: data.title,
        intent: data.intent,
        status: data.status,
      }
    }, {
      onSuccess: () => {
        setIsCreateOpen(false);
        form.reset();
        queryClient.invalidateQueries({ queryKey: ["listIdeas"] });
        queryClient.invalidateQueries({ queryKey: ["dashboardSummary"] });
      }
    });
  };

  const filteredIdeas = ideas.filter(i => i.title.toLowerCase().includes(search.toLowerCase()));

  if (!activeTenantId) return null;

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Idea Backlog</h1>
          <p className="text-muted-foreground mt-1">Capture and refine content concepts.</p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button>New Idea</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Capture Idea</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Title</FormLabel>
                      <FormControl>
                        <Input placeholder="What's the idea?" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="intent"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Intent</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select intent" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="personal_brand">Personal Brand</SelectItem>
                          <SelectItem value="radicl_promotional">Promotional</SelectItem>
                          <SelectItem value="thought_leadership">Thought Leadership</SelectItem>
                          <SelectItem value="educational">Educational</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Status</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select status" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="raw">Raw</SelectItem>
                          <SelectItem value="developing">Developing</SelectItem>
                          <SelectItem value="ready">Ready</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="flex justify-end pt-4">
                  <Button type="submit" disabled={createIdea.isPending}>
                    {createIdea.isPending ? "Saving..." : "Save Idea"}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex items-center gap-4">
        <Input 
          placeholder="Search ideas..." 
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xs"
        />
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="raw">Raw</SelectItem>
            <SelectItem value="developing">Developing</SelectItem>
            <SelectItem value="ready">Ready</SelectItem>
            <SelectItem value="in_studio">In Studio</SelectItem>
            <SelectItem value="published">Published</SelectItem>
            <SelectItem value="archived">Archived</SelectItem>
          </SelectContent>
        </Select>
        <Select value={intentFilter} onValueChange={setIntentFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Filter by intent" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Intents</SelectItem>
            <SelectItem value="personal_brand">Personal Brand</SelectItem>
            <SelectItem value="radicl_promotional">Promotional</SelectItem>
            <SelectItem value="thought_leadership">Thought Leadership</SelectItem>
            <SelectItem value="educational">Educational</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-4">
        {isLoading ? (
          Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)
        ) : filteredIdeas.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground bg-card rounded-lg border border-border">
            No ideas found matching your criteria.
          </div>
        ) : (
          filteredIdeas.map((idea) => (
            <Card key={idea.id}>
              <CardContent className="p-6 flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-lg">{idea.title}</h3>
                  <div className="flex items-center gap-2 mt-2">
                    <Badge variant={idea.status === 'ready' ? 'default' : 'secondary'}>
                      {idea.status.replace('_', ' ')}
                    </Badge>
                    {idea.intent && (
                      <Badge variant="outline" className="text-muted-foreground">
                        {idea.intent.replace('_', ' ')}
                      </Badge>
                    )}
                    <span className="text-xs text-muted-foreground ml-2">
                      {format(new Date(idea.createdAt), "MMM d, yyyy")}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Select 
                    value={idea.status} 
                    onValueChange={(val) => {
                      updateIdea.mutate({ id: idea.id, data: { status: val } }, {
                        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["listIdeas"] })
                      });
                    }}
                  >
                    <SelectTrigger className="w-[140px] h-8">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="raw">Raw</SelectItem>
                      <SelectItem value="developing">Developing</SelectItem>
                      <SelectItem value="ready">Ready</SelectItem>
                      <SelectItem value="in_studio">In Studio</SelectItem>
                      <SelectItem value="archived">Archived</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
