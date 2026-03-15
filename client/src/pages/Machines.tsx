import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Edit2, Loader2, Cog } from "lucide-react";
import { toast } from "sonner";

export default function Machines() {
  const [isOpen, setIsOpen] = useState(false);
  type MachineType = "CNC1" | "CNC2" | "Beamsaw" | "Edgebanding";
  type MachineStatus = "active" | "maintenance" | "inactive";

  const [editingMachine, setEditingMachine] = useState<{
    id: number;
    name: string;
    type: MachineType;
    status: MachineStatus;
  } | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    type: "CNC1" as MachineType,
  });

  const utils = trpc.useUtils();
  const { data: machines, isLoading } = trpc.machines.list.useQuery();
  const createMachine = trpc.machines.create.useMutation({
    onSuccess: () => { utils.machines.list.invalidate(); },
  });
  const updateMachine = trpc.machines.update.useMutation({
    onSuccess: () => { utils.machines.list.invalidate(); },
  });
  const deleteMachine = trpc.machines.delete.useMutation({
    onSuccess: () => { utils.machines.list.invalidate(); },
  });

  const handleCreate = async () => {
    if (!formData.name) {
      toast.error("Machine name is required");
      return;
    }

    try {
      await createMachine.mutateAsync({
        name: formData.name,
        type: formData.type,
      });
      toast.success("Machine created successfully");
      setFormData({ name: "", type: "CNC1" });
      setIsOpen(false);
    } catch {
      toast.error("Failed to create machine");
    }
  };

  const handleEdit = (machine: { id: number; name: string; type: string; status: string }) => {
    setEditingMachine({
      id: machine.id,
      name: machine.name,
      type: machine.type as MachineType,
      status: machine.status as MachineStatus,
    });
  };

  const handleSaveEdit = async () => {
    if (!editingMachine) return;
    try {
      await updateMachine.mutateAsync({
        id: editingMachine.id,
        name: editingMachine.name,
        type: editingMachine.type,
        status: editingMachine.status,
      });
      toast.success("Machine updated successfully");
      setEditingMachine(null);
    } catch {
      toast.error("Failed to update machine");
    }
  };

  const handleDelete = async (id: number) => {
    if (confirm("Are you sure you want to delete this machine?")) {
      try {
        await deleteMachine.mutateAsync({ id });
        toast.success("Machine deleted successfully");
      } catch {
        toast.error("Failed to delete machine");
      }
    }
  };

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      active: "bg-green-100 text-green-800",
      maintenance: "bg-yellow-100 text-yellow-800",
      inactive: "bg-red-100 text-red-800",
    };
    return colors[status] || "bg-gray-100 text-gray-800";
  };

  const getTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      CNC: "bg-blue-100 text-blue-800",
      Beamsaw: "bg-purple-100 text-purple-800",
      Edgebanding: "bg-amber-100 text-amber-800",
      Drilling: "bg-cyan-100 text-cyan-800",
    };
    return colors[type] || "bg-gray-100 text-gray-800";
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Machines</h1>
          <p className="text-gray-600 mt-1">Manage your production machines</p>
        </div>
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus size={20} />
              Add Machine
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Machine</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="name">Machine Name</Label>
                <Input
                  id="name"
                  placeholder="e.g., CNC Router 1"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="type">Machine Type</Label>
                <Select value={formData.type} onValueChange={(value: MachineType) => setFormData({ ...formData, type: value })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CNC1">CNC1</SelectItem>
                    <SelectItem value="CNC2">CNC2</SelectItem>
                    <SelectItem value="Beamsaw">Beamsaw</SelectItem>
                    <SelectItem value="Edgebanding">Edgebanding</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={handleCreate} disabled={createMachine.isPending} className="w-full">
                {createMachine.isPending ? <Loader2 className="animate-spin mr-2" size={20} /> : null}
                Add Machine
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Machines</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{machines?.length || 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Active</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-green-700">
              {machines?.filter(m => m.status === "active").length || 0}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Under Maintenance</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-yellow-700">
              {machines?.filter(m => m.status === "maintenance").length || 0}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Machines</CardTitle>
          <CardDescription>View and manage your production machines</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="animate-spin" size={24} />
            </div>
          ) : machines && machines.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Machine Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {machines.map((machine) => (
                    <TableRow key={machine.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <Cog size={16} className="text-gray-400" />
                          {machine.name}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={getTypeColor(machine.type)}>
                          {machine.type}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className={getStatusColor(machine.status)}>
                          {machine.status}
                        </Badge>
                      </TableCell>
                      <TableCell>{new Date(machine.createdAt).toLocaleDateString()}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex gap-2 justify-end">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEdit(machine)}
                          >
                            <Edit2 size={16} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(machine.id)}
                          >
                            <Trash2 size={16} className="text-red-500" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-gray-500">No machines yet. Add your first machine to get started!</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Machine Dialog */}
      <Dialog open={!!editingMachine} onOpenChange={(open) => { if (!open) setEditingMachine(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Machine</DialogTitle>
          </DialogHeader>
          {editingMachine && (
            <div className="space-y-4">
              <div>
                <Label htmlFor="edit-name">Machine Name</Label>
                <Input
                  id="edit-name"
                  value={editingMachine.name}
                  onChange={(e) => setEditingMachine({ ...editingMachine, name: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="edit-type">Machine Type</Label>
                <Select value={editingMachine.type} onValueChange={(value: MachineType) => setEditingMachine({ ...editingMachine, type: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CNC1">CNC1</SelectItem>
                    <SelectItem value="CNC2">CNC2</SelectItem>
                    <SelectItem value="Beamsaw">Beamsaw</SelectItem>
                    <SelectItem value="Edgebanding">Edgebanding</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="edit-status">Status</Label>
                <Select value={editingMachine.status} onValueChange={(value: MachineStatus) => setEditingMachine({ ...editingMachine, status: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="maintenance">Maintenance</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={handleSaveEdit} disabled={updateMachine.isPending} className="w-full">
                {updateMachine.isPending ? <Loader2 className="animate-spin mr-2" size={20} /> : null}
                Save Changes
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
