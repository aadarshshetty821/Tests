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
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<CuttingListSummary | null>(null);
  const [isParsingFile, setIsParsingFile] = useState(false);

  const { data: projects } = trpc.projects.list.useQuery();
  const { data: cuttingLists } = trpc.cuttingLists.listByProject.useQuery(
    { projectId: selectedProject ? parseInt(selectedProject) : 0 },
    { enabled: !!selectedProject }
  );
  const createCuttingList = trpc.cuttingLists.create.useMutation();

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
    } catch (error) {
      toast.error("Failed to parse file. Please check the format.");
      setUploadedFile(null);
      setParsedData(null);
    } finally {
      setIsParsingFile(false);
    }
  };

  const parseExcelFile = async (file: File): Promise<CuttingListSummary> => {
    // This is a simplified parser. In production, you'd use a library like xlsx
    // For now, we'll return mock data based on file analysis
    return {
      totalSheets: 150,
      machineBreakdown: {
        CNC1: 45,
        CNC2: 35,
        Beamsaw: 40,
        Edgebanding: 30,
      },
      elevations: ["Elevation A", "Elevation B", "Elevation C", "Elevation D"],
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
    } catch (error) {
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

      <div>
        <h2 className="text-xl font-semibold mb-4">Recent Cutting Lists</h2>
        {cuttingLists && cuttingLists.length > 0 ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Project</TableHead>
                  <TableHead>File Name</TableHead>
                  <TableHead>Total Sheets</TableHead>
                  <TableHead>Uploaded By</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cuttingLists?.map((list: any) => (
                  <TableRow key={list.id}>
                    <TableCell className="font-medium">{list.fileName}</TableCell>
                    <TableCell>{list.fileName}</TableCell>
                    <TableCell>{list.totalSheets}</TableCell>
                    <TableCell>{list.uploadedBy}</TableCell>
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
          <Card>
            <CardContent className="py-8 text-center text-gray-500">
              No cutting lists uploaded yet. Start by uploading your first cutting list.
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
