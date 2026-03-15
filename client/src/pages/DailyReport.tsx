import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Calendar, ChevronLeft, ChevronRight, Loader2, Target, TrendingUp, TrendingDown, AlertTriangle } from "lucide-react";

export default function DailyReport() {
  const [viewDate, setViewDate] = useState<string>(new Date().toISOString().split("T")[0]);

  const { data: dailyReport, isLoading } = trpc.dashboard.dailyReport.useQuery(
    { date: new Date(viewDate) },
    { enabled: !!viewDate }
  );

  const navigateDate = (direction: "prev" | "next") => {
    const current = new Date(viewDate);
    current.setDate(current.getDate() + (direction === "next" ? 1 : -1));
    setViewDate(current.toISOString().split("T")[0]);
  };

  const goToToday = () => {
    setViewDate(new Date().toISOString().split("T")[0]);
  };

  const isToday = viewDate === new Date().toISOString().split("T")[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Daily Report</h1>
        <p className="text-gray-600 mt-1">Compare planned vs actual production output</p>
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

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="animate-spin" size={32} />
        </div>
      ) : dailyReport ? (
        <>
          {/* Summary KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
                  <Target size={16} />
                  Target Sheets
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold text-blue-700">{dailyReport.summary.totalTarget}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
                  <TrendingUp size={16} />
                  Actual Sheets
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold text-green-700">{dailyReport.summary.totalActual}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
                  {dailyReport.summary.variance >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
                  Variance
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className={"text-3xl font-bold " + (dailyReport.summary.variance >= 0 ? "text-green-700" : "text-red-700")}>
                  {dailyReport.summary.variance >= 0 ? "+" : ""}{dailyReport.summary.variance}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
                  {dailyReport.summary.overallAchievement >= 100 ? <TrendingUp size={16} /> : <AlertTriangle size={16} />}
                  Achievement
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className={"text-3xl font-bold " + (dailyReport.summary.overallAchievement >= 100 ? "text-green-700" : dailyReport.summary.overallAchievement >= 75 ? "text-yellow-700" : "text-red-700")}>
                  {dailyReport.summary.overallAchievement}%
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Achievement Progress Bar */}
          <Card>
            <CardHeader>
              <CardTitle>Overall Achievement</CardTitle>
              <CardDescription>
                {dailyReport.summary.totalActual} of {dailyReport.summary.totalTarget} sheets completed
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="w-full bg-gray-200 rounded-full h-4">
                <div
                  className={"h-4 rounded-full transition-all " + (dailyReport.summary.overallAchievement >= 100 ? "bg-green-600" : dailyReport.summary.overallAchievement >= 75 ? "bg-yellow-500" : "bg-red-500")}
                  style={{ width: `${Math.min(dailyReport.summary.overallAchievement, 100)}%` }}
                />
              </div>
              <div className="flex justify-between mt-2 text-sm text-gray-600">
                <span>0%</span>
                <span>50%</span>
                <span>100%</span>
              </div>
            </CardContent>
          </Card>

          {/* Detailed Comparison Table */}
          {dailyReport.comparison.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Detailed Comparison</CardTitle>
                <CardDescription>
                  Project and machine-wise breakdown of planned vs actual output
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Project</TableHead>
                        <TableHead>Machine</TableHead>
                        <TableHead className="text-right">Target Sheets</TableHead>
                        <TableHead className="text-right">Actual Sheets</TableHead>
                        <TableHead className="text-right">Variance</TableHead>
                        <TableHead className="text-right">Achievement</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {dailyReport.comparison.map((row, idx) => (
                        <TableRow key={idx}>
                          <TableCell className="font-medium">{row.projectName}</TableCell>
                          <TableCell>{row.machineName}</TableCell>
                          <TableCell className="text-right">{row.targetSheets}</TableCell>
                          <TableCell className="text-right font-semibold">{row.actualSheets}</TableCell>
                          <TableCell className={"text-right font-semibold " + (row.variance >= 0 ? "text-green-700" : "text-red-700")}>
                            {row.variance >= 0 ? "+" : ""}{row.variance}
                          </TableCell>
                          <TableCell className="text-right">
                            <Badge className={row.achievement >= 100 ? "bg-green-100 text-green-800" : row.achievement >= 75 ? "bg-yellow-100 text-yellow-800" : "bg-red-100 text-red-800"}>
                              {row.achievement}%
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {row.achievement >= 100 ? (
                              <Badge className="bg-green-100 text-green-800">On Target</Badge>
                            ) : row.achievement >= 75 ? (
                              <Badge className="bg-yellow-100 text-yellow-800">Near Target</Badge>
                            ) : row.actualSheets === 0 ? (
                              <Badge className="bg-gray-100 text-gray-800">No Output</Badge>
                            ) : (
                              <Badge className="bg-red-100 text-red-800">Below Target</Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <p className="text-gray-500 text-lg">No production data available for this date.</p>
                <p className="text-gray-400 mt-2">Create a production plan and record actual output to see the comparison.</p>
              </CardContent>
            </Card>
          )}
        </>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-gray-500 text-lg">Unable to load daily report.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
