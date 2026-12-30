import { Loading } from "../ui/loading";
import { ExercisesScreen } from "../exercises-screen";
import { WeightScreen } from "../weight-screen";
import { lazy, Suspense } from "react";
import { Redirect, Route, Router, Switch } from "wouter";
import { useAppLocation } from "../../lib/navigation";
import { DatabaseGate } from "../database-gate";
import { ModeNav } from "../mode-nav";
import { Header, JournalActions } from "../journal-shell";
import { ToastProvider } from "../ui";
import { UpdateBanner } from "../update-banner";
import { Overview, NutritionProgress } from "../insights";
import { FoodJournal } from "../food-journal";
import { Workout } from "../workout";
import { TrainingDetailScreen } from "../training-detail-screen";
import { appClasses } from "./app.styles";

const ExerciseDetailScreen = lazy(async () => ({
  default: (await import("../exercise-detail-screen")).ExerciseDetailScreen,
}));
const SettingsScreen = lazy(async () => ({ default: (await import("../settings-screen")).SettingsScreen }));
const RoundTimer = lazy(async () => ({ default: (await import("../round-timer")).RoundTimer }));

function RouteLoading() {
  const [path] = useAppLocation();
  const label = path === "/settings" ? "settings" : path === "/train/timer" ? "round timer" : "exercise";
  return <Loading label={label} compact={path === "/settings"} />;
}

function AppShell() {
  return (
    <div className={appClasses.frame}>
      <Header />
      <UpdateBanner />
      <main className={appClasses.main}>
        <ModeNav />
        <DatabaseGate>
          <JournalActions />
          <Suspense fallback={<RouteLoading />}>
            <Switch>
              <Route path="/today">{null}</Route>
              <Route path="/food">
                <FoodJournal />
              </Route>
              <Route path="/train/timer">
                <RoundTimer />
              </Route>
              <Route path="/workout">
                <Workout />
              </Route>
              <Route path="/weight">
                <WeightScreen />
              </Route>
              <Route path="/exercises/:id">
                {(params) => <ExerciseDetailScreen key={params.id} exerciseId={params.id} />}
              </Route>
              <Route path="/trainings/:id">
                {(params) => <TrainingDetailScreen key={params.id} trainingId={params.id} />}
              </Route>
              <Route path="/progress/nutrition">
                <NutritionProgress />
              </Route>
              <Route path="/progress/weekly">
                <Overview />
              </Route>
              <Route path="/progress/exercises">
                <ExercisesScreen progress />
              </Route>
              <Route path="/exercises">
                <ExercisesScreen />
              </Route>
              <Route path="/settings">
                <SettingsScreen />
              </Route>
              <Route>
                <Redirect to="/today" replace />
              </Route>
            </Switch>
          </Suspense>
        </DatabaseGate>
      </main>
    </div>
  );
}

export function App() {
  return (
    <Router hook={useAppLocation}>
      <ToastProvider>
        <AppShell />
      </ToastProvider>
    </Router>
  );
}
