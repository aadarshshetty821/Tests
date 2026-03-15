import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import DashboardLayout from "./components/DashboardLayout";
import Dashboard from "./pages/Dashboard";
import Projects from "./pages/Projects";
import CuttingLists from "./pages/CuttingLists";
import ProductionPlanning from "./pages/ProductionPlanning";
import ActualOutput from "./pages/ActualOutput";
import Machines from "./pages/Machines";
import DailyReport from "./pages/DailyReport";

function DashboardContent() {
  return (
    <Switch>
      <Route path={"/"} component={Dashboard} />
      <Route path={"/projects"} component={Projects} />
      <Route path={"/cutting-lists"} component={CuttingLists} />
      <Route path={"/production-planning"} component={ProductionPlanning} />
      <Route path={"/actual-output"} component={ActualOutput} />
      <Route path={"/machines"} component={Machines} />
      <Route path={"/daily-report"} component={DailyReport} />
      <Route component={NotFound} />
    </Switch>
  );
}

function Router() {
  return (
    <Switch>
      <Route path={"/*"}>
        <DashboardLayout>
          <DashboardContent />
        </DashboardLayout>
      </Route>
      <Route path={"/404"} component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
