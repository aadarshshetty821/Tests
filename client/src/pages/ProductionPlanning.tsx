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
import { Plus, Loader2, Calendar } from "lucide-react";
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
  const [planDetails, setPlanDetails] = useState<PlanDetail[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>("");
  const [selectedMachine, setSelectedMachine] = useState<string>("");
  const [targetSheets, setTargetSheets] = useState<string>("");

  const { data: projects } = trpc.projects.list.useQuery();
  const { data: machines } = trpc.machines.list.useQuery();
  const { data: existingPlan } = trpc.productionPlans.getByDate.useQuery(
    { date: new Date(planDate) },
    { enabled: !!planDate }
  );

  const createPlan = trpc.productionPlans.create.useMutation();

  const handleAddDetail = () => {
    if (!selectedProject || !selectedMachine || !targetSheets) {
      toast.error("Please fill all fields");
      return;
    }

    const project = projects?.find((p) => p.id === parseInt(selectedProject));
    const machine = machines?.find((m) => m.id === parseInt(selectedMachine));

    if (!project || !machine) {
      toast.error("Invalid project or machine");
      return;
    }

    // Check if already added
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
    } catch (error) {
      toast.error("Failed to create production plan");
    }
  };

  const totalTargetSheets = planDetails.reduce((sum, d) => sum + d.targetSheets, 0);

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

              {existingPlan && (
                <div className="bg-yellow-50 p-3 rounded text-sm">
                  <strong>Note:</strong> A plan already exists for this date. Creating a new one will replace it.
                </div>
              )}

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
                        {machines?.map((machine) => (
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

      <Card>
        <CardHeader>
          <CardTitle>Today's Plan</CardTitle>
          <CardDescription>Production targets for today</CardDescription>
        </CardHeader>
        <CardContent>
          {existingPlan ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Calendar size={20} />
                <span className="font-semibold">{new Date(existingPlan.planDate).toLocaleDateString()}</span>
                <Badge>{existingPlan.status}</Badge>
              </div>
              {/* Plan details will be shown here */}
              <p className="text-gray-500">Plan details loading...</p>
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-gray-500">No production plan for today. Create one to get started!</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
