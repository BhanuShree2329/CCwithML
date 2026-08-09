import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Download, Trash2, Upload, LineChart as LineIcon } from "lucide-react";
import { toast } from "sonner";
import { ProtectedRoute } from "@/components/protected-route";

export const Route = createFileRoute("/app/dataset")({ component: DatasetPage });

const rows = Array.from({ length: 12 }).map((_, i) => ({
  ts: `2026-07-${(19 - Math.floor(i/3)).toString().padStart(2, "0")} 10:${(30 - i).toString().padStart(2, "0")}`,
  sensors: `[${Array.from({length:5}).map(() => Math.round(Math.random()*100)).join(",")}]`,
  gesture: ["HELLO","THANK","STUDY","OXFORD","WATER","HELP"][i % 6],
  conf: (92 + Math.random()*7).toFixed(1),
  user: ["alex","priya","marcus","sam"][i % 4],
}));

function DatasetPage() {
  return (
    <ProtectedRoute allowedRoles={["admin"]}>
      <DatasetPageContent />
    </ProtectedRoute>
  );
}

function DatasetPageContent() {
  return (
    <div>
      <PageHeader title="Dataset" description="Manage training samples and inspect raw signals."
        actions={<div className="flex gap-2"><Button variant="outline" onClick={() => toast.success("Downloaded")}><Download className="mr-1.5 h-4 w-4"/>Download</Button><Button className="bg-gradient-to-r from-[oklch(0.72_0.17_250)] to-[oklch(0.82_0.14_200)] text-white" onClick={() => toast.success("Upload started")}><Upload className="mr-1.5 h-4 w-4"/>Upload CSV</Button></div>}/>
      <Card className="p-5">
        <Table>
          <TableHeader>
            <TableRow><TableHead>Timestamp</TableHead><TableHead>Sensor Values</TableHead><TableHead>Gesture</TableHead><TableHead>Confidence</TableHead><TableHead>User</TableHead><TableHead className="text-right">Actions</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r, i) => (
              <TableRow key={i}>
                <TableCell className="font-mono text-xs">{r.ts}</TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">{r.sensors}</TableCell>
                <TableCell><span className="font-medium">{r.gesture}</span></TableCell>
                <TableCell>{r.conf}%</TableCell>
                <TableCell className="text-muted-foreground">{r.user}</TableCell>
                <TableCell className="text-right">
                  <Button size="sm" variant="ghost"><LineIcon className="h-4 w-4"/></Button>
                  <Button size="sm" variant="ghost" className="text-destructive"><Trash2 className="h-4 w-4"/></Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
