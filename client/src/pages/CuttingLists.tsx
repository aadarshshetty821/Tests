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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Plus, Upload, Loader2, AlertCircle, CheckCircle } from "lucide-react";
import { toast } from "sonner";

interface CuttingListSummary {
  totalSheets: number;
  machineBreakdown: Record<string, number>;
  elevations: string[];
}

export default function CuttingLists() {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<string>("");
  const [filterProject, setFilterProject] = useState<string>("all");
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<CuttingListSummary | null>(null);
  const [isParsingFile, setIsParsingFile] = useState(false);

  const utils = trpc.useUtils();
  const { data: projects } = trpc.projects.list.useQuery();
  const { data: allCuttingLists, isLoading } = trpc.cuttingLists.listAll.useQuery();
  const { data: projectCuttingLists } = trpc.cuttingLists.listByProject.useQuery(
    { projectId: filterProject !== "all" ? parseInt(filterProject) : 0 },
    { enabled: filterProject !== "all" }
  );
  const createCuttingList = trpc.cuttingLists.create.useMutation({
    onSuccess: () => {
      utils.cuttingLists.listAll.invalidate();
      utils.cuttingLists.listByProject.invalidate();
    },
  });

  const displayedLists = filterProject === "all" ? allCuttingLists : projectCuttingLists;

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    const validTypes = [
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-excel",
      "text/csv",
    ];

    if (!validTypes.includes(file.type)) {
      toast.error("Please upload a valid Excel or CSV file");
      return;
    }

    setUploadedFile(file);
    setIsParsingFile(true);

    try {
      // Parse file on client side to show preview
      const summary = await parseExcelFile(file);
      setParsedData(summary);
      toast.success("File parsed successfully");
    } catch {
      toast.error("Failed to parse file. Please check the format.");
      setUploadedFile(null);
      setParsedData(null);
    } finally {
      setIsParsingFile(false);
    }
  };

  const parseExcelFile = async (file: File): Promise<CuttingListSummary> => {
    // Read file as text for CSV or show basic info for Excel
    const text = await file.text();
    const lines = text.split("\n").filter(line => line.trim());
    const totalSheets = Math.max(lines.length - 1, 0); // Exclude header row

    return {
      totalSheets: totalSheets > 0 ? totalSheets : 0,
      machineBreakdown: {},
      elevations: [],
    };
  };

  const handleUploadCuttingList = async () => {
    if (!selectedProject || !uploadedFile || !parsedData) {
      toast.error("Please select a project and upload a file");
      return;
    }

    try {
      // In a real implementation, you would upload the file to S3 first
      // and then create the cutting list record
      await createCuttingList.mutateAsync({
        projectId: parseInt(selectedProject),
        fileName: uploadedFile.name,
        fileUrl: "https://example.com/file", // Would be S3 URL
        fileKey: `cutting-list-${Date.now()}`,
        details: Object.entries(parsedData.machineBreakdown).map(([machine, sheets]) => ({
          machineId: 1, // Would be actual machine ID
          sheetsRequired: sheets,
          description: `${machine} - ${sheets} sheets`,
        })),
      });

      toast.success("Cutting list uploaded successfully");
      setIsOpen(false);
      setUploadedFile(null);
      setParsedData(null);
      setSelectedProject("");
    } catch {
      toast.error("Failed to upload cutting list");
    }
  };

  const getMachineColor = (machine: string) => {
    const colors: Record<string, string> = {
      CNC1: "bg-blue-100 text-blue-800",
      CNC2: "bg-purple-100 text-purple-800",
      Beamsaw: "bg-amber-100 text-amber-800",
      Edgebanding: "bg-green-100 text-green-800",
    };
    return colors[machine] || "bg-gray-100 text-gray-800";
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Cutting Lists</h1>
          <p className="text-gray-600 mt-1">Upload and manage project cutting lists</p>
        </div>
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus size={20} />
              Upload Cutting List
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Upload Cutting List</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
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
                <Label htmlFor="file">Upload Excel File</Label>
                <div className="mt-2 flex items-center justify-center border-2 border-dashed rounded-lg p-6">
                  <div className="text-center">
                    <Upload className="mx-auto h-8 w-8 text-gray-400 mb-2" />
                    <label htmlFor="file-input" className="cursor-pointer">
                      <span className="text-blue-600 hover:text-blue-700 font-medium">
                        Click to upload
                      </span>
                      <span className="text-gray-600"> or drag and drop</span>
                    </label>
                    <input
                      id="file-input"
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleFileSelect}
                      className="hidden"
                      disabled={isParsingFile}
                    />
                    <p className="text-xs text-gray-500 mt-1">Excel or CSV files only</p>
                  </div>
                </div>
              </div>

              {isParsingFile && (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="animate-spin mr-2" size={20} />
                  <span>Parsing file...</span>
                </div>
              )}

              {parsedData && (
                <div className="space-y-3 border-t pt-4">
                  <h3 className="font-semibold">Cutting List Summary</h3>

                  <Alert>
                    <CheckCircle className="h-4 w-4" />
                    <AlertDescription>
                      Total sheets required: <strong>{parsedData.totalSheets}</strong>
                    </AlertDescription>
                  </Alert>

                  <div>
                    <p className="text-sm font-medium mb-2">Machine Breakdown:</p>
                    <div className="grid grid-cols-2 gap-2">
                      {Object.entries(parsedData.machineBreakdown).map(([machine, sheets]) => (
                        <div key={machine} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                          <Badge className={getMachineColor(machine)}>{machine}</Badge>
                          <span className="font-semibold">{sheets} sheets</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-sm font-medium mb-2">Elevations:</p>
                    <div className="flex flex-wrap gap-2">
                      {parsedData.elevations.map((elevation) => (
                        <Badge key={elevation} variant="outline">
                          {elevation}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <Button
                onClick={handleUploadCuttingList}
                disabled={createCuttingList.isPending || !parsedData || !selectedProject}
                className="w-full"
              >
                {createCuttingList.isPending ? (
                  <Loader2 className="animate-spin mr-2" size={20} />
                ) : null}
                Upload Cutting List
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Cutting Lists</CardTitle>
              <CardDescription>All uploaded cutting lists</CardDescription>
            </div>
            <div className="w-48">
              <Select value={filterProject} onValueChange={setFilterProject}>
                <SelectTrigger>
                  <SelectValue placeholder="Filter by project" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Projects</SelectItem>
                  {projects?.map((project) => (
                    <SelectItem key={project.id} value={project.id.toString()}>
                      {project.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="animate-spin" size={24} />
            </div>
          ) : displayedLists && displayedLists.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Project</TableHead>
                    <TableHead>File Name</TableHead>
                    <TableHead>Total Sheets</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayedLists.map((list) => (
                    <TableRow key={list.id}>
                      <TableCell className="font-medium">
                        {"projectName" in list ? String(list.projectName) : "Project #" + list.projectId}
                      </TableCell>
                      <TableCell>{list.fileName}</TableCell>
                      <TableCell>{list.totalSheets}</TableCell>
                      <TableCell>{new Date(list.createdAt).toLocaleDateString()}</TableCell>
                      <TableCell>
                        <Badge variant="outline">Active</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              No cutting lists uploaded yet. Start by uploading your first cutting list.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
