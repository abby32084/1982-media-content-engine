import { useTenant } from "@/lib/tenant-context";
import { useListPerformanceRecords, useCreatePerformanceRecord, useGetStudioOutput } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { Eye, ThumbsUp, MousePointerClick, Bookmark, Share2, MessageSquare } from "lucide-react";

const createPerformanceSchema = z.object({
  channel: z.string().min(1, "Channel is required"),
  postUrl: z.string().url().optional().or(z.literal("")),
  impressions: z.coerce.number().optional(),
  engagements: z.coerce.number().optional(),
  clicks: z.coerce.number().optional(),
  saves: z.coerce.number().optional(),
  shares: z.coerce.number().optional(),
  comments: z.coerce.number().optional(),
});

export default function Performance() {
  const { activeTenantId } = useTenant();
  const queryClient = useQueryClient();
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const { data: records = [], isLoading } = useListPerformanceRecords(
    { tenantId: activeTenantId! },
    { query: { enabled: !!activeTenantId, queryKey: ["listPerformanceRecords", activeTenantId] } }
  );

  const createRecord = useCreatePerformanceRecord();

  const form = useForm<z.infer<typeof createPerformanceSchema>>({
    resolver: zodResolver(createPerformanceSchema),
    defaultValues: {
      channel: "linkedin",
      postUrl: "",
    },
  });

  const onSubmit = (data: z.infer<typeof createPerformanceSchema>) => {
    if (!activeTenantId) return;
    createRecord.mutate({
      data: {
        tenantId: activeTenantId,
        channel: data.channel,
        postUrl: data.postUrl,
        impressions: data.impressions,
        engagements: data.engagements,
        clicks: data.clicks,
        saves: data.saves,
        shares: data.shares,
        comments: data.comments,
      }
    }, {
      onSuccess: () => {
        setIsCreateOpen(false);
        form.reset();
        queryClient.invalidateQueries({ queryKey: ["listPerformanceRecords"] });
      }
    });
  };

  if (!activeTenantId) return null;

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Performance</h1>
          <p className="text-muted-foreground mt-1">Track content metrics across channels.</p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button>Log Metrics</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Log Performance Record</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="channel"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Channel</FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="postUrl"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Post URL</FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="grid grid-cols-3 gap-4 pt-4 border-t border-border">
                  <FormField control={form.control} name="impressions" render={({ field }) => (
                    <FormItem><FormLabel>Impressions</FormLabel><FormControl><Input type="number" {...field} /></FormControl></FormItem>
                  )} />
                  <FormField control={form.control} name="engagements" render={({ field }) => (
                    <FormItem><FormLabel>Engagements</FormLabel><FormControl><Input type="number" {...field} /></FormControl></FormItem>
                  )} />
                  <FormField control={form.control} name="clicks" render={({ field }) => (
                    <FormItem><FormLabel>Clicks</FormLabel><FormControl><Input type="number" {...field} /></FormControl></FormItem>
                  )} />
                  <FormField control={form.control} name="saves" render={({ field }) => (
                    <FormItem><FormLabel>Saves</FormLabel><FormControl><Input type="number" {...field} /></FormControl></FormItem>
                  )} />
                  <FormField control={form.control} name="shares" render={({ field }) => (
                    <FormItem><FormLabel>Shares</FormLabel><FormControl><Input type="number" {...field} /></FormControl></FormItem>
                  )} />
                  <FormField control={form.control} name="comments" render={({ field }) => (
                    <FormItem><FormLabel>Comments</FormLabel><FormControl><Input type="number" {...field} /></FormControl></FormItem>
                  )} />
                </div>
                <div className="flex justify-end pt-4">
                  <Button type="submit" disabled={createRecord.isPending}>
                    {createRecord.isPending ? "Saving..." : "Save Record"}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4">
        {isLoading ? (
          Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-32 w-full" />)
        ) : records.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground bg-card rounded-lg border border-border">
            No performance records logged yet.
          </div>
        ) : (
          records.map((record) => (
            <Card key={record.id}>
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-semibold capitalize">{record.channel}</h3>
                    <p className="text-xs text-muted-foreground mt-1">
                      Logged {format(new Date(record.createdAt), "MMM d, yyyy")}
                    </p>
                  </div>
                  {record.postUrl && (
                    <a href={record.postUrl} target="_blank" rel="noreferrer" className="text-sm text-primary hover:underline">
                      View Post
                    </a>
                  )}
                </div>
                
                <div className="flex flex-wrap gap-6 pt-4 border-t border-border">
                  {record.impressions !== null && <Metric icon={Eye} label="Impressions" value={record.impressions} />}
                  {record.engagements !== null && <Metric icon={ThumbsUp} label="Engagements" value={record.engagements} />}
                  {record.clicks !== null && <Metric icon={MousePointerClick} label="Clicks" value={record.clicks} />}
                  {record.saves !== null && <Metric icon={Bookmark} label="Saves" value={record.saves} />}
                  {record.shares !== null && <Metric icon={Share2} label="Shares" value={record.shares} />}
                  {record.comments !== null && <Metric icon={MessageSquare} label="Comments" value={record.comments} />}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

function Metric({ icon: Icon, label, value }: { icon: any, label: string, value: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="bg-muted p-2 rounded-md text-muted-foreground">
        <Icon className="w-4 h-4" />
      </div>
      <div>
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="font-semibold">{value.toLocaleString()}</div>
      </div>
    </div>
  );
}
