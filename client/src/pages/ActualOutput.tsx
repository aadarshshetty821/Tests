import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface OutputDetail {
  projectId: number;
  projectName: string;
  machineId: number;
  machineName: string;
  actualSheets: number;
  notes?: string;
}

export default function ActualOutput() {
  const [isOpen, setIsOpen] = useState(false);
  const [outputDate, setOutputDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [uploadMethod, setUploadMethod] = useState<"file_upload" | "manual_entry">("manual_entry");
  const [outputDetails, setOutputDetails] = useState<OutputDetail[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>("");
  const [selectedMachine, setSelectedMachine] = useState<string>("");
  const [actualSheets, setActualSheets] = useState<string>("");
  const [notes, setNotes] = useState<string>("");

  const { data: projects } = trpc.projects.list.useQuery();
  const { data: machines } = trpc.machines.list.useQuery();
  const { data: existingOutput } = trpc.actualOutputs.getByDate.useQuery(
    { date: new Date(outputDate) },
    { enabled: !!outputDate }
  );

  const createOutput = trpc.actualOutputs.create.useMutation();

  const handleAddDetail = () => {
    if (!selectedProject || !selectedMachine || !actualSheets) {
      toast.error("Please fill required fields");
      return;
    }

    const project = projects?.find((p) => p.id === parseInt(selectedProject));
    const machine = machines?.find((m) => m.id === parseInt(selectedMachine));

    if (!project || !machine) {
      toast.error("Invalid project or machine");
      return;
    }

    if (
      outputDetails.some(
        (d) => d.projectId === parseInt(selectedProject) && d.machineId === parseInt(selectedMachine)
      )
    ) {
      toast.error("This project-machine combination already exists");
      return;
    }

    setOutputDetails([
      ...outputDetails,
      {
        projectId: parseInt(selectedProject),
        projectName: project.name,
        machineId: parseInt(selectedMachine),
        machineName: machine.name,
        actualSheets: parseInt(actualSheets),
        notes: notes || undefined,
      },
    ]);

    setSelectedProject("");
    setSelectedMachine("");
    setActualSheets("");
    setNotes("");
  };

  const handleRemoveDetail = (index: number) => {
    setOutputDetails(outputDetails.filter((_, i) => i !== index));
  };

  const handleCreateOutput = async () => {
    if (outputDetails.length === 0) {
      toast.error("Please add at least one output entry");
      return;
    }

    try {
      await createOutput.mutateAsync({
        outputDate: new Date(outputDate),
        uploadMethod,
        details: outputDetails.map((d) => ({
          projectId: d.projectId,
          machineId: d.machineId,
          actualSheets: d.actualSheets,
          notes: d.notes,
        })),
      });

      toast.success("Actual output recorded successfully");
      setOutputDetails([]);
      setIsOpen(false);
    } catch (error) {
      toast.error("Failed to record actual output");
    }
  };

  const totalActualSheets = outputDetails.reduce((sum, d) => sum + d.actualSheets, 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Actual Output</h1>
          <p className="text-gray-600 mt-1">Record end-of-day production output</p>
        </div>
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus size={20} />
              Record Output
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle>Record Actual Production Output</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="date">Output Date</Label>
                  <Input
                    id="date"
                    type="date"
                    value={outputDate}
                    onChange={(e) => setOutputDate(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="method">Upload Method</Label>
                  <Select value={uploadMethod} onValueChange={(value: any) => setUploadMethod(value)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="manual_entry">Manual Entry</SelectItem>
                      <SelectItem value="file_upload">File Upload</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {existingOutput && (
                <div className="bg-yellow-50 p-3 rounded text-sm">
                  <strong>Note:</strong> Output already exists for this date. Updating will replace it.
                </div>
              )}

              <div className="space-y-3 border-t pt-4">
                <h3 className="font-semibold">Add Production Output</h3>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <Label htmlFor="project">Project</Label>
                    <Select value={selectedProject} onValueChange={setSelectedProject}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select project" />
                      </SelectTrigger>
                      <SelectContent>
                        {projects?.map((project) => (
                          <SelectItem key={project.id} value={project.id.toString()}>
                            {project.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="machine">Machine</Label>
                    <Select value={selectedMachine} onValueChange={setSelectedMachine}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select machine" />
                      </SelectTrigger>
                      <SelectContent>
                        {machines?.map((machine) => (
                          <SelectItem key={machine.id} value={machine.id.toString()}>
                            {machine.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="sheets">Actual Sheets</Label>
                    <Input
                      id="sheets"
                      type="number"
                      placeholder="0"
                      value={actualSheets}
                      onChange={(e) => setActualSheets(e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="notes">Notes</Label>
                  <Textarea
                    id="notes"
                    placeholder="Any issues or notes..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
                <Button onClick={handleAddDetail} variant="outline" className="w-full">
                  Add Output Entry
                </Button>
              </div>

              {outputDetails.length > 0 && (
                <div className="space-y-2 border-t pt-4">
                  <h3 className="font-semibold">Output Summary ({outputDetails.length} items)</h3>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Project</TableHead>
                          <TableHead>Machine</TableHead>
                          <TableHead>Actual Sheets</TableHead>
                          <TableHead>Notes</TableHead>
                          <TableHead className="text-right">Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {outputDetails.map((detail, idx) => (
                          <TableRow key={idx}>
                            <TableCell>{detail.projectName}</TableCell>
                            <TableCell>{detail.machineName}</TableCell>
                            <TableCell>{detail.actualSheets}</TableCell>
                            <TableCell className="text-sm text-gray-600">{detail.notes || "-"}</TableCell>
                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleRemoveDetail(idx)}
                              >
                                Remove
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                  <div className="bg-blue-50 p-3 rounded text-sm">
                    <strong>Total Actual Sheets: {totalActualSheets}</strong>
                  </div>
                </div>
              )}

              <Button
                onClick={handleCreateOutput}
                disabled={createOutput.isPending || outputDetails.length === 0}
                className="w-full"
              >
                {createOutput.isPending ? <Loader2 className="animate-spin mr-2" size={20} /> : null}
                Record Output
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Today's Output Status</CardTitle>
          <CardDescription>Production output for today</CardDescription>
        </CardHeader>
        <CardContent>
          {existingOutput ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <span className="font-semibold">{new Date(existingOutput.outputDate).toLocaleDateString()}</span>
                <Badge>{existingOutput.uploadMethod.replace(/_/g, " ")}</Badge>
              </div>
              <p className="text-gray-500">Output details loading...</p>
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-gray-500">No output recorded for today yet</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
