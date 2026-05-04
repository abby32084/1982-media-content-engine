import { useState } from "react";
import { useTenant } from "@/lib/tenant-context";
import { useListStudioOutputs, useCreateStudioOutput } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";

const createOutputSchema = z.object({
  studioType: z.string().min(1, "Studio type is required"),
  channel: z.string().optional(),
  draftContent: z.string().optional(),
});

export default function Studio() {
  const { activeTenantId } = useTenant();
  const queryClient = useQueryClient();
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const { data: outputs = [], isLoading } = useListStudioOutputs(
    { 
      tenantId: activeTenantId!,
      ...(typeFilter !== "all" ? { studioType: typeFilter } : {}),
      ...(statusFilter !== "all" ? { status: statusFilter } : {})
    },
    { query: { enabled: !!activeTenantId, queryKey: ["listStudioOutputs", activeTenantId, typeFilter, statusFilter] } }
  );

  const createOutput = useCreateStudioOutput();

  const form = useForm<z.infer<typeof createOutputSchema>>({
    resolver: zodResolver(createOutputSchema),
    defaultValues: {
      studioType: "linkedin_post",
      channel: "",
      draftContent: "",
    },
  });

  const onSubmit = (data: z.infer<typeof createOutputSchema>) => {
    if (!activeTenantId) return;
    createOutput.mutate({
      data: {
        tenantId: activeTenantId,
        studioType: data.studioType,
        channel: data.channel,
        draftContent: data.draftContent,
        status: "draft",
      }
    }, {
      onSuccess: () => {
        setIsCreateOpen(false);
        form.reset();
        queryClient.invalidateQueries({ queryKey: ["listStudioOutputs"] });
      }
    });
  };

  if (!activeTenantId) return null;

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Studio Runner</h1>
          <p className="text-muted-foreground mt-1">Manage content production and outputs.</p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button>New Output</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Create Studio Output</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="studioType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Studio Type</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="linkedin_post">LinkedIn Post</SelectItem>
                          <SelectItem value="newsletter">Newsletter</SelectItem>
                          <SelectItem value="podcast_outline">Podcast Outline</SelectItem>
                          <SelectItem value="short_form_video">Short Form Video</SelectItem>
                          <SelectItem value="long_form_article">Long Form Article</SelectItem>
                          <SelectItem value="twitter_thread">Twitter Thread</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="channel"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Target Channel</FormLabel>
                      <FormControl>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select channel (optional)" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="linkedin_abby">LinkedIn (Abby)</SelectItem>
                            <SelectItem value="linkedin_radicl">LinkedIn (Radicl)</SelectItem>
                            <SelectItem value="newsletter_main">Main Newsletter</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="draftContent"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Draft Content</FormLabel>
                      <FormControl>
                        <Textarea placeholder="Initial draft or notes..." className="min-h-[100px]" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="flex justify-end pt-4">
                  <Button type="submit" disabled={createOutput.isPending}>
                    {createOutput.isPending ? "Creating..." : "Create Output"}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex items-center gap-4">
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Filter by type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="linkedin_post">LinkedIn Post</SelectItem>
            <SelectItem value="newsletter">Newsletter</SelectItem>
            <SelectItem value="short_form_video">Short Form Video</SelectItem>
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="pending_review">Pending Review</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="scheduled">Scheduled</SelectItem>
            <SelectItem value="published">Published</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-4">
        {isLoading ? (
          Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)
        ) : outputs.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground bg-card rounded-lg border border-border">
            No outputs found.
          </div>
        ) : (
          outputs.map((output) => (
            <Card key={output.id}>
              <CardContent className="p-6 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold">Output #{output.id}</h3>
                    <Badge variant="outline">{output.studioType.replace('_', ' ')}</Badge>
                  </div>
                  <div className="text-sm text-muted-foreground mt-2 line-clamp-1 max-w-2xl">
                    {output.draftContent || "No content"}
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    <Badge variant={output.status === 'published' ? 'default' : 'secondary'}>
                      {output.status.replace('_', ' ')}
                    </Badge>
                    <span className="text-xs text-muted-foreground ml-2">
                      Updated {format(new Date(output.updatedAt), "MMM d, yyyy")}
                    </span>
                  </div>
                </div>
                <div>
                  <Button variant="ghost" size="sm">Edit</Button>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
