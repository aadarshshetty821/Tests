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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Loader2, Calendar, ChevronLeft, ChevronRight, Trash2, CheckCircle, Play } from "lucide-react";
import { toast } from "sonner";

interface PlanDetail {
  projectId: number;
  projectName: string;
  machineId: number;
  machineName: string;
  targetSheets: number;
}

export default function ProductionPlanning() {
  const [isOpen, setIsOpen] = useState(false);
  const [planDate, setPlanDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [viewDate, setViewDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [planDetails, setPlanDetails] = useState<PlanDetail[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>("");
  const [selectedMachine, setSelectedMachine] = useState<string>("");
  const [targetSheets, setTargetSheets] = useState<string>("");

  const utils = trpc.useUtils();
  const { data: projects } = trpc.projects.list.useQuery();
  const { data: machinesList } = trpc.machines.list.useQuery();
  const { data: existingPlan, isLoading: isLoadingPlan } = trpc.productionPlans.getByDate.useQuery(
    { date: new Date(viewDate) },
    { enabled: !!viewDate }
  );
  const { data: planDetailsList, isLoading: isLoadingDetails } = trpc.productionPlans.getDetails.useQuery(
    { planId: existingPlan?.id ?? 0 },
    { enabled: !!existingPlan?.id }
  );

  const createPlan = trpc.productionPlans.create.useMutation({
    onSuccess: () => {
      utils.productionPlans.getByDate.invalidate();
      utils.productionPlans.getDetails.invalidate();
    },
  });
  const updateStatus = trpc.productionPlans.updateStatus.useMutation({
    onSuccess: () => {
      utils.productionPlans.getByDate.invalidate();
    },
  });
  const deletePlanMutation = trpc.productionPlans.deletePlan.useMutation({
    onSuccess: () => {
      utils.productionPlans.getByDate.invalidate();
      utils.productionPlans.getDetails.invalidate();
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
    if (!selectedProject || !selectedMachine || !targetSheets) {
      toast.error("Please fill all fields");
      return;
    }

    const project = projects?.find((p) => p.id === parseInt(selectedProject));
    const machine = machinesList?.find((m) => m.id === parseInt(selectedMachine));

    if (!project || !machine) {
      toast.error("Invalid project or machine");
      return;
    }

    if (
      planDetails.some(
        (d) => d.projectId === parseInt(selectedProject) && d.machineId === parseInt(selectedMachine)
      )
    ) {
      toast.error("This project-machine combination already exists");
      return;
    }

    setPlanDetails([
      ...planDetails,
      {
        projectId: parseInt(selectedProject),
        projectName: project.name,
        machineId: parseInt(selectedMachine),
        machineName: machine.name,
        targetSheets: parseInt(targetSheets),
      },
    ]);

    setSelectedProject("");
    setSelectedMachine("");
    setTargetSheets("");
  };

  const handleRemoveDetail = (index: number) => {
    setPlanDetails(planDetails.filter((_, i) => i !== index));
  };

  const handleCreatePlan = async () => {
    if (planDetails.length === 0) {
      toast.error("Please add at least one production target");
      return;
    }

    try {
      await createPlan.mutateAsync({
        planDate: new Date(planDate),
        details: planDetails.map((d) => ({
          projectId: d.projectId,
          machineId: d.machineId,
          targetSheets: d.targetSheets,
        })),
      });

      toast.success("Production plan created successfully");
      setPlanDetails([]);
      setIsOpen(false);
      setViewDate(planDate);
    } catch {
      toast.error("Failed to create production plan");
    }
  };

  const handleActivatePlan = async () => {
    if (!existingPlan) return;
    try {
      await updateStatus.mutateAsync({ planId: existingPlan.id, status: "active" });
      toast.success("Plan activated");
    } catch {
      toast.error("Failed to activate plan");
    }
  };

  const handleCompletePlan = async () => {
    if (!existingPlan) return;
    try {
      await updateStatus.mutateAsync({ planId: existingPlan.id, status: "completed" });
      toast.success("Plan marked as completed");
    } catch {
      toast.error("Failed to complete plan");
    }
  };

  const handleDeletePlan = async () => {
    if (!existingPlan) return;
    try {
      await deletePlanMutation.mutateAsync({ planId: existingPlan.id });
      toast.success("Plan deleted");
    } catch {
      toast.error("Failed to delete plan");
    }
  };

  const totalTargetSheets = planDetails.reduce((sum, d) => sum + d.targetSheets, 0);
  const isToday = viewDate === new Date().toISOString().split("T")[0];

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      draft: "bg-gray-100 text-gray-800",
      active: "bg-blue-100 text-blue-800",
      completed: "bg-green-100 text-green-800",
      cancelled: "bg-red-100 text-red-800",
    };
    return styles[status] || "bg-gray-100 text-gray-800";
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Production Planning</h1>
          <p className="text-gray-600 mt-1">Create and manage daily production plans</p>
        </div>
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus size={20} />
              Create Plan
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle>Create Production Plan</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="date">Plan Date</Label>
                <Input
                  id="date"
                  type="date"
                  value={planDate}
                  onChange={(e) => setPlanDate(e.target.value)}
                />
              </div>

              <div className="space-y-3 border-t pt-4">
                <h3 className="font-semibold">Add Production Targets</h3>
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
                    <Label htmlFor="sheets">Target Sheets</Label>
                    <Input
                      id="sheets"
                      type="number"
                      placeholder="0"
                      value={targetSheets}
                      onChange={(e) => setTargetSheets(e.target.value)}
                    />
                  </div>
                </div>
                <Button onClick={handleAddDetail} variant="outline" className="w-full">
                  Add Target
                </Button>
              </div>

              {planDetails.length > 0 && (
                <div className="space-y-2 border-t pt-4">
                  <h3 className="font-semibold">Plan Details ({planDetails.length} items)</h3>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Project</TableHead>
                          <TableHead>Machine</TableHead>
                          <TableHead>Target Sheets</TableHead>
                          <TableHead className="text-right">Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {planDetails.map((detail, idx) => (
                          <TableRow key={idx}>
                            <TableCell>{detail.projectName}</TableCell>
                            <TableCell>{detail.machineName}</TableCell>
                            <TableCell>{detail.targetSheets}</TableCell>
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
                    <strong>Total Target Sheets: {totalTargetSheets}</strong>
                  </div>
                </div>
              )}

              <Button
                onClick={handleCreatePlan}
                disabled={createPlan.isPending || planDetails.length === 0}
                className="w-full"
              >
                {createPlan.isPending ? <Loader2 className="animate-spin mr-2" size={20} /> : null}
                Create Production Plan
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
              {isToday && <Badge className="bg-green-100 text-green-800">Today</Badge>}
            </div>
            <div className="flex gap-2">
              {!isToday && (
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

      {/* Plan Details */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Production Plan</CardTitle>
              <CardDescription>
                {existingPlan
                  ? "Plan #" + existingPlan.id + " - Created " + new Date(existingPlan.createdAt).toLocaleDateString()
                  : "No plan for this date"}
              </CardDescription>
            </div>
            {existingPlan && (
              <div className="flex items-center gap-2">
                <Badge className={getStatusBadge(existingPlan.status)}>
                  {existingPlan.status.charAt(0).toUpperCase() + existingPlan.status.slice(1)}
                </Badge>
                {existingPlan.status === "draft" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleActivatePlan}
                    disabled={updateStatus.isPending}
                    className="gap-1"
                  >
                    <Play size={14} />
                    Activate
                  </Button>
                )}
                {existingPlan.status === "active" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleCompletePlan}
                    disabled={updateStatus.isPending}
                    className="gap-1"
                  >
                    <CheckCircle size={14} />
                    Complete
                  </Button>
                )}
                {(existingPlan.status === "draft" || existingPlan.status === "cancelled") && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={handleDeletePlan}
                    disabled={deletePlanMutation.isPending}
                    className="text-red-500 hover:text-red-700"
                  >
                    <Trash2 size={14} />
                  </Button>
                )}
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {isLoadingPlan || isLoadingDetails ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="animate-spin" size={24} />
            </div>
          ) : existingPlan && planDetailsList && planDetailsList.length > 0 ? (
            <div className="space-y-4">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Project</TableHead>
                      <TableHead>Machine</TableHead>
                      <TableHead className="text-right">Target Sheets</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {planDetailsList.map((detail) => (
                      <TableRow key={detail.id}>
                        <TableCell className="font-medium">
                          {"projectName" in detail ? String(detail.projectName) : "Project #" + detail.projectId}
                        </TableCell>
                        <TableCell>
                          {"machineName" in detail ? String(detail.machineName) : "Machine #" + detail.machineId}
                        </TableCell>
                        <TableCell className="text-right font-semibold">
                          {detail.targetSheets}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="bg-blue-50 p-3 rounded text-sm flex justify-between items-center">
                <strong>Total Target Sheets</strong>
                <strong className="text-lg">
                  {planDetailsList.reduce((sum, d) => sum + d.targetSheets, 0)}
                </strong>
              </div>
            </div>
          ) : existingPlan ? (
            <div className="text-center py-8">
              <p className="text-gray-500">Plan exists but has no details.</p>
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-gray-500 mb-4">No production plan for this date.</p>
              <Button
                variant="outline"
                onClick={() => {
                  setPlanDate(viewDate);
                  setIsOpen(true);
                }}
              >
                <Plus size={16} className="mr-2" />
                Create Plan for This Date
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
