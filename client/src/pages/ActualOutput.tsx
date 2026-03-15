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
import { Plus, Loader2, Calendar, ChevronLeft, ChevronRight } from "lucide-react";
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
  const [viewDate, setViewDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [uploadMethod, setUploadMethod] = useState<"file_upload" | "manual_entry">("manual_entry");
  const [outputDetails, setOutputDetails] = useState<OutputDetail[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>("");
  const [selectedMachine, setSelectedMachine] = useState<string>("");
  const [actualSheets, setActualSheets] = useState<string>("");
  const [notes, setNotes] = useState<string>("");

  const utils = trpc.useUtils();
  const { data: projects } = trpc.projects.list.useQuery();
  const { data: machinesList } = trpc.machines.list.useQuery();
  const { data: existingOutput, isLoading: isLoadingOutput } = trpc.actualOutputs.getByDate.useQuery(
    { date: new Date(viewDate) },
    { enabled: !!viewDate }
  );
  const { data: outputDetailsList, isLoading: isLoadingDetails } = trpc.actualOutputs.getDetails.useQuery(
    { outputId: existingOutput?.id ?? 0 },
    { enabled: !!existingOutput?.id }
  );
  const { data: dailyReport } = trpc.dashboard.dailyReport.useQuery(
    { date: new Date(viewDate) },
    { enabled: !!viewDate }
  );

  const createOutput = trpc.actualOutputs.create.useMutation({
    onSuccess: () => {
      utils.actualOutputs.getByDate.invalidate();
      utils.actualOutputs.getDetails.invalidate();
      utils.dashboard.dailyReport.invalidate();
    },
  });

  const navigateDate = (direction: "prev" | "next") => {
    const current = new Date(viewDate);
    current.setDate(current.getDate() + (direction === "next" ? 1 : -1));
    setViewDate(current.toISOString().split("T")[0]);
  };

  const goToToday = () => {
    setViewDate(new Date().toISOString().split("T")[0]);
  };

  const handleAddDetail = () => {
    if (!selectedProject || !selectedMachine || !actualSheets) {
      toast.error("Please fill required fields");
      return;
    }

    const project = projects?.find((p) => p.id === parseInt(selectedProject));
    const machine = machinesList?.find((m) => m.id === parseInt(selectedMachine));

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
      setViewDate(outputDate);
    } catch {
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
                  <Select value={uploadMethod} onValueChange={(value: "file_upload" | "manual_entry") => setUploadMethod(value)}>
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
                        {machinesList?.map((machine) => (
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

      {/* Date Navigation */}
      <Card>
        <CardContent className="py-4">
          <div className="flex items-center justify-between">
            <Button variant="outline" size="sm" onClick={() => navigateDate("prev")}>
              <ChevronLeft size={16} className="mr-1" />
              Previous Day
            </Button>
            <div className="flex items-center gap-3">
              <Calendar size={20} className="text-gray-500" />
              <span className="text-lg font-semibold">
                {new Date(viewDate + "T00:00:00").toLocaleDateString("en-US", {
                  weekday: "long",
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </span>
              {viewDate === new Date().toISOString().split("T")[0] && (
                <Badge className="bg-green-100 text-green-800">Today</Badge>
              )}
            </div>
            <div className="flex gap-2">
              {viewDate !== new Date().toISOString().split("T")[0] && (
                <Button variant="outline" size="sm" onClick={goToToday}>
                  Today
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => navigateDate("next")}>
                Next Day
                <ChevronRight size={16} className="ml-1" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Output Details */}
      <Card>
        <CardHeader>
          <CardTitle>Actual Output</CardTitle>
          <CardDescription>
            {existingOutput
              ? "Output recorded via " + existingOutput.uploadMethod.replace(/_/g, " ")
              : "No output recorded for this date"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingOutput || isLoadingDetails ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="animate-spin" size={24} />
            </div>
          ) : existingOutput && outputDetailsList && outputDetailsList.length > 0 ? (
            <div className="space-y-4">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Project</TableHead>
                      <TableHead>Machine</TableHead>
                      <TableHead className="text-right">Actual Sheets</TableHead>
                      <TableHead>Notes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {outputDetailsList.map((detail) => (
                      <TableRow key={detail.id}>
                        <TableCell className="font-medium">
                          {"projectName" in detail ? String(detail.projectName) : "Project #" + detail.projectId}
                        </TableCell>
                        <TableCell>
                          {"machineName" in detail ? String(detail.machineName) : "Machine #" + detail.machineId}
                        </TableCell>
                        <TableCell className="text-right font-semibold">
                          {detail.actualSheets}
                        </TableCell>
                        <TableCell className="text-sm text-gray-600">
                          {detail.notes || "-"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="bg-blue-50 p-3 rounded text-sm flex justify-between items-center">
                <strong>Total Actual Sheets</strong>
                <strong className="text-lg">
                  {outputDetailsList.reduce((sum, d) => sum + d.actualSheets, 0)}
                </strong>
              </div>
            </div>
          ) : existingOutput ? (
            <div className="text-center py-8">
              <p className="text-gray-500">Output exists but has no details.</p>
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-gray-500 mb-4">No output recorded for this date.</p>
              <Button
                variant="outline"
                onClick={() => {
                  setOutputDate(viewDate);
                  setIsOpen(true);
                }}
              >
                <Plus size={16} className="mr-2" />
                Record Output for This Date
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Daily Comparison */}
      {dailyReport && dailyReport.comparison.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Plan vs Actual Comparison</CardTitle>
            <CardDescription>
              Overall Achievement: {dailyReport.summary.overallAchievement}%
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-4 mb-4">
                <div className="bg-blue-50 p-3 rounded text-center">
                  <p className="text-sm text-gray-600">Target</p>
                  <p className="text-xl font-bold">{dailyReport.summary.totalTarget}</p>
                </div>
                <div className="bg-green-50 p-3 rounded text-center">
                  <p className="text-sm text-gray-600">Actual</p>
                  <p className="text-xl font-bold">{dailyReport.summary.totalActual}</p>
                </div>
                <div className={"p-3 rounded text-center " + (dailyReport.summary.variance >= 0 ? "bg-green-50" : "bg-red-50")}>
                  <p className="text-sm text-gray-600">Variance</p>
                  <p className={"text-xl font-bold " + (dailyReport.summary.variance >= 0 ? "text-green-700" : "text-red-700")}>
                    {dailyReport.summary.variance >= 0 ? "+" : ""}{dailyReport.summary.variance}
                  </p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Project</TableHead>
                      <TableHead>Machine</TableHead>
                      <TableHead className="text-right">Target</TableHead>
                      <TableHead className="text-right">Actual</TableHead>
                      <TableHead className="text-right">Variance</TableHead>
                      <TableHead className="text-right">Achievement</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {dailyReport.comparison.map((row, idx) => (
                      <TableRow key={idx}>
                        <TableCell className="font-medium">{row.projectName}</TableCell>
                        <TableCell>{row.machineName}</TableCell>
                        <TableCell className="text-right">{row.targetSheets}</TableCell>
                        <TableCell className="text-right">{row.actualSheets}</TableCell>
                        <TableCell className={"text-right font-semibold " + (row.variance >= 0 ? "text-green-700" : "text-red-700")}>
                          {row.variance >= 0 ? "+" : ""}{row.variance}
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge className={row.achievement >= 100 ? "bg-green-100 text-green-800" : row.achievement >= 75 ? "bg-yellow-100 text-yellow-800" : "bg-red-100 text-red-800"}>
                            {row.achievement}%
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
