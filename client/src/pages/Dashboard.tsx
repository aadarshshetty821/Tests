import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { Loader2, TrendingUp, TrendingDown, FileText } from "lucide-react";
import { useLocation } from "wouter";

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const { data: projectsProgress, isLoading: isLoadingProgress } = trpc.dashboard.allProjectsProgress.useQuery();
  const { data: machineUtilization, isLoading: isLoadingMachines } = trpc.dashboard.machineUtilization.useQuery(
    {
      startDate: new Date(new Date().setDate(new Date().getDate() - 30)),
      endDate: new Date(),
    }
  );
  const { data: todayReport } = trpc.dashboard.dailyReport.useQuery(
    { date: new Date() }
  );

  const getCompletionColor = (percentage: number) => {
    if (percentage >= 100) return "bg-green-100 text-green-800";
    if (percentage >= 75) return "bg-blue-100 text-blue-800";
    if (percentage >= 50) return "bg-yellow-100 text-yellow-800";
    return "bg-red-100 text-red-800";
  };

  const getCompletionStatus = (percentage: number) => {
    if (percentage >= 100) return "Completed";
    if (percentage >= 75) return "On Track";
    if (percentage >= 50) return "In Progress";
    return "Behind";
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-gray-600 mt-1">Production analytics and project progress</p>
      </div>

      {/* Project Progress Overview */}
      <div>
        <h2 className="text-xl font-semibold mb-4">Project Progress</h2>
        {isLoadingProgress ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="animate-spin" size={24} />
          </div>
        ) : projectsProgress && projectsProgress.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {projectsProgress.map((item) => {
              const percentage = parseFloat(item.progress?.completionPercentage || "0");
              return (
                <Card key={item.project.id}>
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="text-lg">{item.project.name}</CardTitle>
                        <CardDescription>{item.project.type.replace(/_/g, " ")}</CardDescription>
                      </div>
                      <Badge className={getCompletionColor(percentage)}>
                        {getCompletionStatus(percentage)}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span>Progress</span>
                        <span className="font-semibold">{percentage.toFixed(1)}%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-blue-600 h-2 rounded-full transition-all"
                          style={{ width: `${Math.min(percentage, 100)}%` }}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div>
                        <p className="text-gray-600">Planned</p>
                        <p className="font-semibold">{item.progress?.totalPlannedSheets || 0}</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Actual</p>
                        <p className="font-semibold">{item.progress?.totalActualSheets || 0}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : (
          <Card>
            <CardContent className="py-8 text-center text-gray-500">
              No projects yet
            </CardContent>
          </Card>
        )}
      </div>

      {/* Machine Utilization */}
      <div>
        <h2 className="text-xl font-semibold mb-4">Machine Utilization</h2>
        {isLoadingMachines ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="animate-spin" size={24} />
          </div>
        ) : machineUtilization && machineUtilization.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Utilization Rate</CardTitle>
                <CardDescription>Actual vs Planned Production</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={machineUtilization}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="machine.name" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="plannedSheets" fill="#3b82f6" name="Planned" />
                    <Bar dataKey="actualSheets" fill="#10b981" name="Actual" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Efficiency Metrics</CardTitle>
                <CardDescription>Machine performance summary</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {machineUtilization.map((item) => {
                    const utilization = parseFloat(item.utilization);
                    const isOverPerforming = utilization > 100;
                    return (
                      <div key={item.machine.id} className="flex items-center justify-between p-3 border rounded">
                        <div>
                          <p className="font-semibold">{item.machine.name}</p>
                          <p className="text-sm text-gray-600">{item.machine.type}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="text-right">
                            <p className="font-semibold">{utilization.toFixed(1)}%</p>
                            <p className="text-xs text-gray-600">{item.actualSheets}/{item.plannedSheets}</p>
                          </div>
                          {isOverPerforming ? (
                            <TrendingUp className="text-green-600" size={20} />
                          ) : (
                            <TrendingDown className="text-red-600" size={20} />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>
        ) : (
          <Card>
            <CardContent className="py-8 text-center text-gray-500">
              No machine data available
            </CardContent>
          </Card>
        )}
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Projects</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{projectsProgress?.length || 0}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Active Machines</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{machineUtilization?.length || 0}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Planned</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">
              {projectsProgress?.reduce((sum, p) => sum + (p.progress?.totalPlannedSheets || 0), 0) || 0}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Produced</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">
              {projectsProgress?.reduce((sum, p) => sum + (p.progress?.totalActualSheets || 0), 0) || 0}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Today's Daily Report Summary */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Today's Production Summary</CardTitle>
              <CardDescription>
                {new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
              </CardDescription>
            </div>
            <Button variant="outline" onClick={() => setLocation("/daily-report")} className="gap-2">
              <FileText size={16} />
              View Full Report
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {todayReport ? (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-blue-50 p-4 rounded-lg text-center">
                  <p className="text-sm text-gray-600">Target</p>
                  <p className="text-2xl font-bold text-blue-700">{todayReport.summary.totalTarget}</p>
                  <p className="text-xs text-gray-500">sheets</p>
                </div>
                <div className="bg-green-50 p-4 rounded-lg text-center">
                  <p className="text-sm text-gray-600">Actual</p>
                  <p className="text-2xl font-bold text-green-700">{todayReport.summary.totalActual}</p>
                  <p className="text-xs text-gray-500">sheets</p>
                </div>
                <div className={"p-4 rounded-lg text-center " + (todayReport.summary.overallAchievement >= 100 ? "bg-green-50" : todayReport.summary.overallAchievement >= 75 ? "bg-yellow-50" : "bg-red-50")}>
                  <p className="text-sm text-gray-600">Achievement</p>
                  <p className={"text-2xl font-bold " + (todayReport.summary.overallAchievement >= 100 ? "text-green-700" : todayReport.summary.overallAchievement >= 75 ? "text-yellow-700" : "text-red-700")}>
                    {todayReport.summary.overallAchievement}%
                  </p>
                  <p className="text-xs text-gray-500">overall</p>
                </div>
              </div>
              {todayReport.summary.totalTarget === 0 && todayReport.summary.totalActual === 0 && (
                <p className="text-center text-gray-500 text-sm">No production plan or output recorded for today.</p>
              )}
            </div>
          ) : (
            <div className="text-center py-4 text-gray-500">
              Unable to load today's report.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
