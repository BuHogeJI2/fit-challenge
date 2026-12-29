import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../components/app";
import { addSet, createExercise, createTraining, db, listSetsForExercise, updateExercise } from "../lib/db";
import { resetDatabase } from "./db-test-utils";

type TUser = ReturnType<typeof userEvent.setup>;

const renderAt = (hash: string) => {
  window.location.hash = hash;
  return render(<App />);
};

const openLogSet = async (user: TUser) => {
  await user.click(await screen.findByRole("button", { name: "Log set" }));
  return screen.getByRole("dialog", { name: "Log set" });
};

const history = () => screen.findByRole("list", { name: "History" });

describe("Exercises mode", () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 9, 19, 9, 0, 0));
    await resetDatabase();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("keeps explicitly selected exercises across search filters",async()=>{
    await createExercise({name:"Bench",metric:"reps_weight"});
    await createExercise({name:"Pull",metric:"reps"});
    const user=userEvent.setup();
    renderAt("#/exercises?view=library");
    await user.click(await screen.findByRole("button",{name:"Assign groups"}));
    await user.click(screen.getByRole("checkbox",{name:"Bench"}));
    await user.type(screen.getByLabelText("Search exercises"),"Pull");
    expect(screen.getByText("Outside filter · Bench")).toBeVisible();
    await user.selectOptions(screen.getByLabelText("Assign group"),"Chest");
    await user.click(screen.getByRole("button",{name:"Apply to 1"}));
    await screen.findByText(/Updated 1 exercise/);
    const all=await db.exercises.toArray();
    expect(all.find(e=>e.name==="Bench")?.group).toBe("Chest");
    expect(all.find(e=>e.name==="Pull")?.group).toBeUndefined();
  });

  it("creates the first exercise and opens it", async () => {
    const user = userEvent.setup();
    renderAt("#/exercises");

    expect(await screen.findByText("Create your first exercise to log a set.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Exercises" }));
    expect(screen.getByText("Add the exercises you train, then log your sets.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "New exercise" }));
    const sheet = screen.getByRole("dialog", { name: "New exercise" });
    await user.type(within(sheet).getByLabelText("Name"), "Push-ups");
    await user.click(within(sheet).getByRole("button", { name: "Add exercise" }));

    expect(await screen.findByRole("heading", { name: "Push-ups" })).toBeInTheDocument();
    expect(window.location.hash).toMatch(/^#\/exercises\/.+/);
    expect(screen.getByText("No sets yet. Log the first one below.")).toBeInTheDocument();
  });

  it("logs a set for each metric type", async () => {
    const pushUps = await createExercise({ name: "Push-ups", metric: "reps" });
    const squat = await createExercise({ name: "Goblet squat", metric: "reps_weight" });
    const plank = await createExercise({ name: "Plank", metric: "time" });
    const user = userEvent.setup();

    const { unmount } = renderAt(`#/exercises/${pushUps.id}`);
    let sheet = await openLogSet(user);
    await user.type(within(sheet).getByLabelText("Reps"), "20");
    await user.click(within(sheet).getByRole("button", { name: "Log set" }));
    expect(await within(await history()).findByRole("button", { name: "Edit set: 20 reps" })).toBeInTheDocument();
    unmount();

    renderAt(`#/exercises/${squat.id}`);
    sheet = await openLogSet(user);
    await user.type(within(sheet).getByLabelText("Reps"), "12");
    await user.type(within(sheet).getByLabelText("Weight in kg"), "22,5");
    await user.click(within(sheet).getByRole("button", { name: "Log set" }));
    expect(await within(await history()).findByText("12 × 22.5")).toBeInTheDocument();
    cleanup();

    renderAt(`#/exercises/${plank.id}`);
    sheet = await openLogSet(user);
    await user.click(within(sheet).getByRole("button",{name:"New training"}));
    await user.type(within(sheet).getByLabelText("Minutes"), "1");
    await user.type(within(sheet).getByLabelText("Seconds"), "45");
    await user.click(within(sheet).getByRole("button", { name: "Log set" }));
    expect(await within(await history()).findByText("1:45")).toBeInTheDocument();
    expect((await listSetsForExercise(plank.id))[0]).toMatchObject({ seconds: 105, reps: null });
  });

  it("rejects input that does not fit the metric", async () => {
    const plank = await createExercise({ name: "Plank", metric: "time" });
    const user = userEvent.setup();
    renderAt(`#/exercises/${plank.id}`);

    const sheet = await openLogSet(user);
    await user.type(within(sheet).getByLabelText("Minutes"), "1");
    await user.type(within(sheet).getByLabelText("Seconds"), "75");
    await user.click(within(sheet).getByRole("button", { name: "Log set" }));

    expect(within(sheet).getByRole("alert")).toHaveTextContent("Enter the time in minutes and seconds");
    expect(await listSetsForExercise(plank.id)).toEqual([]);
  });

  it("prefills from the last set and backdates a set", async () => {
    const pushUps = await createExercise({ name: "Push-ups", metric: "reps" });
    await addSet({ target:{newTraining:true}, exerciseId: pushUps.id, date: "2026-10-15", reps: 28, weightKg: null, seconds: null });
    const user = userEvent.setup();
    renderAt(`#/exercises/${pushUps.id}`);

    const sheet = await openLogSet(user);
    expect(within(sheet).getByLabelText("Reps")).toHaveValue("28");
    expect(within(sheet).getByText(/Last set: 15.10/)).toBeInTheDocument();
    await user.click(within(sheet).getByRole("button", { name: "26" }));
    fireEvent.change(within(sheet).getByLabelText("Date"), { target: { value: "2026-10-17" } });
    await user.click(within(sheet).getByRole("button", { name: "Log set" }));

    expect(await within(await history()).findByRole("heading", { name: "Saturday, 17.10.2026" })).toBeInTheDocument();
  });

  it("repeats the last set today and undoes it", async () => {
    const pushUps = await createExercise({ name: "Push-ups", metric: "reps" });
    await addSet({ target:{newTraining:true}, exerciseId: pushUps.id, date: "2026-10-15", reps: 28, weightKg: null, seconds: null });
    const user = userEvent.setup();
    renderAt(`#/exercises/${pushUps.id}`);

    await user.click(await screen.findByRole("button", { name: "Repeat 28" }));

    expect(await within(await history()).findByRole("heading", { name: "Today" })).toBeInTheDocument();
    expect(await listSetsForExercise(pushUps.id)).toHaveLength(2);

    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(await within(await history()).findByRole("heading", { name: /15.10/ })).toBeInTheDocument();
    await vi.waitFor(() => expect(within(screen.getByRole("list", { name: "History" })).queryByRole("heading", { name: "Today" })).not.toBeInTheDocument());
  });

  it("repeats the last set of a past day into that day and undoes it", async () => {
    const pushUps = await createExercise({ name: "Push-ups", metric: "reps" });
    const earlier = await addSet({ target:{newTraining:true}, exerciseId: pushUps.id, date: "2026-10-15", reps: 30, weightKg: null, seconds: null });
    vi.setSystemTime(new Date(2026, 9, 19, 9, 1, 0));
    await addSet({ target:{trainingId:earlier.trainingId}, exerciseId: pushUps.id, date: "2026-10-15", reps: 25, weightKg: null, seconds: null });
    await addSet({ target:{newTraining:true}, exerciseId: pushUps.id, date: "2026-10-17", reps: 20, weightKg: null, seconds: null });
    const user = userEvent.setup();
    renderAt(`#/exercises/${pushUps.id}`);

    await user.click(await screen.findByRole("button", { name: "Repeat 25 reps for Thursday, 15.10.2026" }));

    expect(await screen.findByText("Logged 25 reps · 15.10")).toBeInTheDocument();
    expect(within(await history()).queryByRole("heading", { name: "Today" })).not.toBeInTheDocument();
    const sets = await listSetsForExercise(pushUps.id);
    expect(sets.filter((set) => set.date === "2026-10-15").map((set) => set.reps).sort()).toEqual([25, 25, 30]);
    expect(sets.filter((set) => set.date === "2026-10-17")).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Undo" }));
    await vi.waitFor(async () => expect(await listSetsForExercise(pushUps.id)).toHaveLength(3));
  });

  it("repeats a weighted set with its own load, not the charted one", async () => {
    const squat = await createExercise({ name: "Goblet squat", metric: "reps_weight" });
    await addSet({ target:{newTraining:true}, exerciseId: squat.id, date: "2026-10-15", reps: 12, weightKg: 24, seconds: null });
    await addSet({ target:{newTraining:true}, exerciseId: squat.id, date: "2026-10-17", reps: 15, weightKg: 20, seconds: null });
    await updateExercise(squat.id, { progressWeightKg: 20 });
    const user = userEvent.setup();
    renderAt(`#/exercises/${squat.id}`);

    await user.click(await screen.findByRole("button", { name: "Repeat 12 × 24 kg for Thursday, 15.10.2026" }));

    expect(await screen.findByText("Logged 12 × 24 kg · 15.10")).toBeInTheDocument();
    const repeated = (await listSetsForExercise(squat.id)).filter((set) => set.date === "2026-10-15");
    expect(repeated.map(({ reps, weightKg }) => ({ reps, weightKg }))).toEqual([
      { reps: 12, weightKg: 24 },
      { reps: 12, weightKg: 24 },
    ]);
  });

  it("repeats a hold into its own day", async () => {
    const plank = await createExercise({ name: "Plank", metric: "time" });
    await addSet({ target:{newTraining:true}, exerciseId: plank.id, date: "2026-10-18", reps: null, weightKg: null, seconds: 75 });
    const user = userEvent.setup();
    renderAt(`#/exercises/${plank.id}`);

    await user.click(await screen.findByRole("button", { name: "Repeat 1:15 for Yesterday" }));

    expect(await screen.findByText("Logged 1:15 · 18.10")).toBeInTheDocument();
    const sets = await listSetsForExercise(plank.id);
    expect(sets.map(({ date, seconds }) => ({ date, seconds }))).toEqual([
      { date: "2026-10-18", seconds: 75 },
      { date: "2026-10-18", seconds: 75 },
    ]);
  });

  it("shows the error and no undo when a day repeat fails", async () => {
    const pushUps = await createExercise({ name: "Push-ups", metric: "reps" });
    await addSet({ target:{newTraining:true}, exerciseId: pushUps.id, date: "2026-10-15", reps: 25, weightKg: null, seconds: null });
    const user = userEvent.setup();
    renderAt(`#/exercises/${pushUps.id}`);
    const repeat = await screen.findByRole("button", { name: "Repeat 25 reps for Thursday, 15.10.2026" });

    vi.spyOn(db.sets, "add").mockImplementationOnce(
      () => Promise.reject(new Error("disk")) as ReturnType<typeof db.sets.add>,
    );
    await user.click(repeat);

    expect(await screen.findByText("Could not log the set. Nothing was changed.")).toBeInTheDocument();
    expect(screen.queryByText(/^Logged /)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();
    expect(await listSetsForExercise(pushUps.id)).toHaveLength(1);
  });

  it("edits a set, deletes it and brings it back", async () => {
    const pushUps = await createExercise({ name: "Push-ups", metric: "reps" });
    const set = await addSet({ target:{newTraining:true}, exerciseId: pushUps.id, date: "2026-10-19", reps: 20, weightKg: null, seconds: null });
    const user = userEvent.setup();
    renderAt(`#/exercises/${pushUps.id}`);

    await user.click(await screen.findByRole("button", { name: "Edit set: 20 reps" }));
    let sheet = screen.getByRole("dialog", { name: "Edit set" });
    await user.clear(await within(sheet).findByLabelText("Reps"));
    await user.type(within(sheet).getByLabelText("Reps"), "22");
    await user.click(within(sheet).getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("button", { name: "Edit set: 22 reps" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Edit set: 22 reps" }));
    sheet = screen.getByRole("dialog", { name: "Edit set" });
    await user.click(within(sheet).getByRole("button", { name: "Delete set" }));
    expect(await screen.findByText("Deleted set: 22 reps")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "History" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(await screen.findByRole("button", { name: "Edit set: 22 reps" })).toBeInTheDocument();
    expect(await db.sets.get(set.id)).toMatchObject({ reps: 22, createdAt: set.createdAt });
  });

  it("keeps the metric locked after the last set is deleted", async () => {
    const pushUps = await createExercise({ name: "Push-ups", metric: "reps" });
    const set = await addSet({ target:{newTraining:true}, exerciseId: pushUps.id, date: "2026-10-19", reps: 20, weightKg: null, seconds: null });
    await db.sets.delete(set.id);
    const user = userEvent.setup();
    renderAt(`#/exercises/${pushUps.id}`);

    await user.click(await screen.findByRole("button", { name: "Edit" }));
    const sheet = screen.getByRole("dialog", { name: "Edit exercise" });

    expect(within(sheet).getByRole("radio", { name: /Time/ })).toBeDisabled();
    expect(within(sheet).getByText("This is fixed after the first logged set.")).toBeInTheDocument();
  });

  it("archives an exercise and keeps its history", async () => {
    const pushUps = await createExercise({ name: "Push-ups", metric: "reps" });
    await addSet({ target:{newTraining:true}, exerciseId: pushUps.id, date: "2026-10-19", reps: 20, weightKg: null, seconds: null });
    const user = userEvent.setup();
    renderAt(`#/exercises/${pushUps.id}`);

    await user.click(await screen.findByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Archive exercise" }));

    expect(await screen.findByText(/Archived\. Its history is kept/)).toBeInTheDocument();
    expect(within(await history()).getByRole("button", { name: "Edit set: 20 reps" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Log set" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Repeat / })).not.toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Training" }));
    await user.click(await screen.findByRole("button", { name: "Exercises" }));
    expect(await screen.findByText("Archived (1)")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Exercises" })).not.toBeInTheDocument();
  });

  it("charts reps at the selected weight and keeps the sentence in step", async () => {
    const squat = await createExercise({ name: "Goblet squat", metric: "reps_weight" });
    await addSet({ target:{newTraining:true}, exerciseId: squat.id, date: "2026-10-11", reps: 14, weightKg: 20, seconds: null });
    await addSet({ target:{newTraining:true}, exerciseId: squat.id, date: "2026-10-18", reps: 12, weightKg: 24, seconds: null });
    const user = userEvent.setup();
    renderAt(`#/exercises/${squat.id}`);

    await userEvent.setup().click(await screen.findByRole("button",{name:"Advanced"}));
    expect(await screen.findByRole("button", { name: "24 kg", pressed: true })).toBeInTheDocument();
    expect(screen.getByText("Best day 12 reps at 24 kg on 18.10.")).toBeInTheDocument();
    expect(screen.getByText("18.10 · 12 reps at 24 kg")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "20 kg" }));

    expect(await screen.findByText("11.10 · 14 reps at 20 kg")).toBeInTheDocument();
    expect(screen.getByText("Best day 14 reps at 20 kg on 11.10.")).toBeInTheDocument();
    expect((await db.exercises.get(squat.id))?.progressWeightKg).toBe(20);
  });

  it("charts the day total by default and switches to the best set", async () => {
    const pushUps = await createExercise({ name: "Push-ups", metric: "reps" });
    await addSet({ target:{newTraining:true}, exerciseId: pushUps.id, date: "2026-10-15", reps: 10, weightKg: null, seconds: null });
    const parent19 = await createTraining({date:"2026-10-19"});
    for (let index = 0; index < 3; index += 1) {
      await addSet({ target:{trainingId:parent19.id}, exerciseId: pushUps.id, date: "2026-10-19", reps: 10, weightKg: null, seconds: null });
    }
    const user = userEvent.setup();
    renderAt(`#/exercises/${pushUps.id}`);

    await userEvent.setup().click(await screen.findByRole("button",{name:"Advanced"}));
    expect(await screen.findByRole("button", { name: "Day total", pressed: true })).toBeInTheDocument();
    expect(screen.getByText("Best day 30 reps, up 20 since 15.10.")).toBeInTheDocument();
    expect(screen.getByText("19.10 · 30 reps")).toBeInTheDocument();
    expect(screen.getByRole("figure")).toHaveAccessibleName(/total of each day, 2 days/);
    expect(screen.queryByTestId("chart-bar-2026-10-17")).toBeNull();
    fireEvent.click(screen.getByTestId("chart-bar-2026-10-15"));
    expect(screen.getByText("15.10 · 10 reps")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Best set" }));

    expect(await screen.findByText("Best set 10 reps, same as 15.10.")).toBeInTheDocument();
    expect(screen.getByText("15.10 · 10 reps")).toBeInTheDocument();
    expect(screen.getByRole("figure")).toHaveAccessibleName(/best of each day, 2 days/);
    expect(screen.getByRole("figure").querySelector("polyline")).not.toBeNull();
    expect((await db.exercises.get(pushUps.id))?.progressView).toBe("best");

    await user.click(screen.getByRole("link", { name: "Training" }));
    await user.click(await screen.findByRole("button", { name: "Exercises" }));
    const list = await screen.findByRole("list", { name: "Exercises" });
    expect(within(list).getByRole("link")).toHaveTextContent("Today · 3 sets · 30 reps");
  });

  it("runs day total bars to today and groups a long history by week", async () => {
    const pushUps = await createExercise({ name: "Push-ups", metric: "reps" });
    await addSet({ target:{newTraining:true}, exerciseId: pushUps.id, date: "2026-10-12", reps: 10, weightKg: null, seconds: null });
    const { unmount } = renderAt(`#/exercises/${pushUps.id}`);

    await userEvent.setup().click(await screen.findByRole("button",{name:"Advanced"}));
    expect(await screen.findByRole("figure")).toHaveAccessibleName(/total of each day, 1 day/);
    expect(screen.getByText("12.10 · 10 reps")).toBeInTheDocument();
    unmount();

    await addSet({ target:{newTraining:true}, exerciseId: pushUps.id, date: "2026-07-01", reps: 5, weightKg: null, seconds: null });
    await addSet({ target:{newTraining:true}, exerciseId: pushUps.id, date: "2026-10-14", reps: 20, weightKg: null, seconds: null });
    renderAt(`#/exercises/${pushUps.id}`);

    await userEvent.setup().click(await screen.findByRole("button",{name:"Advanced"}));
    expect(await screen.findByRole("figure")).toHaveAccessibleName(/total of each week, 2 weeks/);
    expect(screen.getByText("Week of 12.10 · 30 reps")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("chart-bar-2026-06-29"));
    expect(screen.getByText("Week of 29.06 · 5 reps")).toBeInTheDocument();
  });

  it("lists exercises with progress and logs from the list", async () => {
    const pushUps = await createExercise({ name: "Push-ups", metric: "reps" });
    const plank = await createExercise({ name: "Plank", metric: "time" });
    await addSet({ target:{newTraining:true}, exerciseId: pushUps.id, date: "2026-10-15", reps: 18, weightKg: null, seconds: null });
    await addSet({ target:{newTraining:true}, exerciseId: pushUps.id, date: "2026-10-19", reps: 29, weightKg: null, seconds: null });
    await addSet({ target:{newTraining:true}, exerciseId: plank.id, date: "2026-10-13", reps: null, weightKg: null, seconds: 90 });
    const user = userEvent.setup();
    renderAt("#/exercises");

    expect(await screen.findByRole('button',{name:'History',pressed:true})).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Exercises" }));
    const list = await screen.findByRole("list", { name: "Exercises" });
    const rows = within(list).getAllByRole("link");
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringContaining("Plank"),
      expect.stringContaining("Push-ups"),
    ]);
    expect(rows[0]).toHaveTextContent(/Last 13.10 · 1 set/);
    expect(rows[1]).toHaveTextContent("Today · 1 set · 29 reps");

    await user.click(screen.getByRole("button", { name: "Log set" }));
    const sheet = screen.getByRole("dialog", { name: "Log set" });
    await user.click(within(sheet).getByRole("button", { name: "Plank" }));
    await user.clear(within(sheet).getByLabelText("Minutes"));
    await user.type(within(sheet).getByLabelText("Minutes"), "2");
    await user.clear(within(sheet).getByLabelText("Seconds"));
    await user.click(within(sheet).getByRole("button", { name: "Log set" }));

    expect(await screen.findByText("Set logged.")).toBeInTheDocument();
    expect((await listSetsForExercise(plank.id)).map((set) => set.seconds ?? 0).sort((a, b) => a - b)).toEqual([90, 120]);
  });

  it("keeps weighted library rows short", async () => {
    const squat = await createExercise({ name: "Squat", metric: "reps_weight" });
    const press = await createExercise({ name: "Press", metric: "reps_weight" });
    const parent16 = await createTraining({date:"2026-10-16"});
    for (const weightKg of [60, 60, 60]) {
      await addSet({ target:{trainingId:parent16.id}, exerciseId: squat.id, date: "2026-10-16", reps: 8, weightKg, seconds: null });
    }
    const parent19 = await createTraining({date:"2026-10-19"});
    for (const weightKg of [20, 22.5, 25]) {
      await addSet({ target:{trainingId:parent19.id}, exerciseId: press.id, date: "2026-10-19", reps: 6, weightKg, seconds: null });
    }
    renderAt("#/exercises?view=library");

    const rows = within(await screen.findByRole("list", { name: "Exercises" })).getAllByRole("link");
    expect(rows[0]).toHaveTextContent("Today · 3 sets · mixed weights");
    expect(rows[1]).toHaveTextContent("Last 16.10 · 3 sets at 60 kg");
  });

  it("tracks sessions by how often, without values", async () => {
    const user = userEvent.setup();
    renderAt("#/exercises?view=library");

    await user.click(await screen.findByRole("button", { name: "New exercise" }));
    const form = screen.getByRole("dialog", { name: "New exercise" });
    await user.type(within(form).getByLabelText("Name"), "Boxing");
    await user.click(within(form).getByRole("radio", { name: /Sessions/ }));
    await user.click(within(form).getByRole("button", { name: "Add exercise" }));

    expect(await screen.findByText("No sessions yet. Log the first one below.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Log session" }));
    const sheet = screen.getByRole("dialog", { name: "Log session" });
    expect(within(sheet).queryByRole("textbox", { name: /Reps|Minutes/ })).toBeNull();
    fireEvent.change(within(sheet).getByLabelText("Date"), { target: { value: "2026-10-13" } });
    await user.type(within(sheet).getByLabelText("Note, optional"), "Sparring");
    await user.click(within(sheet).getByRole("button", { name: "Log session" }));

    await user.click(await screen.findByRole("button", { name: "Log today" }));
    expect(await screen.findByText("Logged session")).toBeInTheDocument();
    await userEvent.setup().click(await screen.findByRole("button",{name:"Advanced"}));
    expect(await screen.findByText("2 sessions in the last 4 weeks.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Day total" })).toBeNull();
    expect(screen.getByRole("figure")).toHaveAccessibleName(/sessions of each week, 2 weeks/);
    expect(screen.getByText("Week of 12.10 · 1 session")).toBeInTheDocument();
    const days = await history();
    expect(within(days).getAllByText("1 session")).toHaveLength(2);
    expect(within(days).getAllByRole("button", { name: "Edit session" })).toHaveLength(2);

    await user.click(screen.getByRole("link", { name: "Library" }));
    const list = await screen.findByRole("list", { name: "Exercises" });
    expect(within(list).getByRole("link")).toHaveTextContent("Today · 2 sessions in 4 weeks");
    await user.click(screen.getByRole("button", { name: "Log set" }));
    await user.click(within(screen.getByRole("dialog", { name: "Log session" })).getByRole("button", { name: "Log session" }));
    expect(await screen.findByText("Session logged.")).toBeInTheDocument();
  });

  it("shows a not-found state for an unknown exercise", async () => {
    renderAt("#/exercises/missing-id");

    expect(await screen.findByRole("heading", { name: "Not found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to training" })).toHaveAttribute("href", "#/exercises");
  });

  it("draws a short hold and low reps without negative ticks", async () => {
    const plank = await createExercise({ name: "Plank", metric: "time" });
    await addSet({ target:{newTraining:true}, exerciseId: plank.id, date: "2026-10-19", reps: null, weightKg: null, seconds: 5 });
    const { unmount } = renderAt(`#/exercises/${plank.id}`);

    await userEvent.setup().click(await screen.findByRole("button",{name:"Advanced"}));
    expect(await screen.findByText("19.10 · 0:05")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Storage is not available" })).not.toBeInTheDocument();
    unmount();

    const pullUps = await createExercise({ name: "Pull-ups", metric: "reps" });
    await addSet({ target:{newTraining:true}, exerciseId: pullUps.id, date: "2026-10-18", reps: 1, weightKg: null, seconds: null });
    await addSet({ target:{newTraining:true}, exerciseId: pullUps.id, date: "2026-10-19", reps: 2, weightKg: null, seconds: null });
    renderAt(`#/exercises/${pullUps.id}`);

    await userEvent.setup().click(await screen.findByRole("button",{name:"Advanced"}));
    const chart = await screen.findByRole("figure");
    const ticks = Array.from(chart.querySelectorAll("text")).map((node) => node.textContent ?? "");
    expect(ticks.filter((text) => /^-|\u2212/.test(text))).toEqual([]);
  });

  it("falls back to an existing weight when the selected one has no sets left", async () => {
    const squat = await createExercise({ name: "Goblet squat", metric: "reps_weight" });
    await addSet({ target:{newTraining:true}, exerciseId: squat.id, date: "2026-10-11", reps: 14, weightKg: 20, seconds: null });
    const heavy = await addSet({ target:{newTraining:true}, exerciseId: squat.id, date: "2026-10-18", reps: 12, weightKg: 24, seconds: null });
    await updateExercise(squat.id, { progressWeightKg: 24 });
    const user = userEvent.setup();
    renderAt(`#/exercises/${squat.id}`);

    await userEvent.setup().click(await screen.findByRole("button",{name:"Advanced"}));
    await user.click(await screen.findByRole("button", { name: "Edit set: 12 × 24 kg" }));
    await user.click(within(screen.getByRole("dialog", { name: "Edit set" })).getByRole("button", { name: "Delete set" }));

    expect(await screen.findByText("Best day 14 reps at 20 kg on 11.10.")).toBeInTheDocument();
    expect(screen.getByText("11.10 · 14 reps at 20 kg")).toBeInTheDocument();
    expect(await db.sets.get(heavy.id)).toBeUndefined();
  });

  it("follows an edited set to its new weight when the old one is gone", async () => {
    const squat = await createExercise({ name: "Goblet squat", metric: "reps_weight" });
    await addSet({ target:{newTraining:true}, exerciseId: squat.id, date: "2026-10-11", reps: 14, weightKg: 20, seconds: null });
    await addSet({ target:{newTraining:true}, exerciseId: squat.id, date: "2026-10-18", reps: 12, weightKg: 24, seconds: null });
    await updateExercise(squat.id, { progressWeightKg: 24 });
    const user = userEvent.setup();
    renderAt(`#/exercises/${squat.id}`);

    await userEvent.setup().click(await screen.findByRole("button",{name:"Advanced"}));
    await user.click(await screen.findByRole("button", { name: "Edit set: 12 × 24 kg" }));
    const sheet = screen.getByRole("dialog", { name: "Edit set" });
    await user.clear(within(sheet).getByLabelText("Weight in kg"));
    await user.type(within(sheet).getByLabelText("Weight in kg"), "22");
    await user.click(within(sheet).getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Best day 12 reps at 22 kg on 18.10.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "22 kg", pressed: true })).toBeInTheDocument();
  });

  it("highlights the best set at the selected weight only", async () => {
    const squat = await createExercise({ name: "Goblet squat", metric: "reps_weight" });
    await addSet({ target:{newTraining:true}, exerciseId: squat.id, date: "2026-10-19", reps: 15, weightKg: 20, seconds: null });
    await addSet({ target:{newTraining:true}, exerciseId: squat.id, date: "2026-10-19", reps: 12, weightKg: 24, seconds: null });
    await updateExercise(squat.id, { progressWeightKg: 24 });
    renderAt(`#/exercises/${squat.id}`);

    const heavy = await screen.findByRole("button", { name: "Edit set: 12 × 24 kg" });
    const light = screen.getByRole("button", { name: "Edit set: 15 × 20 kg" });
    expect(heavy.className).toContain("font-semibold");
    expect(light.className).not.toContain("font-semibold");
  });
});
