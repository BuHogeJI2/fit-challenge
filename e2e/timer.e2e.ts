import { expect, test } from "@playwright/test";

test("the bell carries, the warning has two short knocks and no cue clips", async ({ page }) => {
  await page.goto("/#/train/timer");
  const sound = await page.evaluate(async (path) => {
    const { playCue } = await import(path);
    const render = async (tone: string) => {
      const rate = 44100;
      const audio = new OfflineAudioContext(1, rate * 2.2, rate);
      playCue(audio, tone);
      const data = (await audio.startRendering()).getChannelData(0);
      const rms = (start: number, end: number) => {
        const window = data.slice(Math.round(rate * start), Math.round(rate * end));
        return Math.sqrt(window.reduce((total, x) => total + x * x, 0) / window.length);
      };
      return {
        peak: data.reduce((max, x) => Math.max(max, Math.abs(x)), 0),
        attack: rms(0.002, 0.04),
        gap: rms(0.14, 0.17),
        knock: rms(0.19, 0.25),
        secondStrike: rms(0.38, 0.43),
        tail: rms(0.55, 0.65),
        end: rms(2.1, 2.2),
      };
    };
    return {
      start: await render("Work"),
      rest: await render("Rest"),
      warning: await render("Warning"),
      finish: await render("Complete"),
    };
  }, "/src/lib/timer/signals.ts");
  for (const sample of Object.values(sound)) {
    expect(sample.peak).toBeLessThan(1);
    expect(sample.attack).toBeGreaterThan(0.13);
    expect(sample.end).toBe(0);
  }
  expect(sound.start.tail).toBeGreaterThan(0.01);
  expect(sound.rest.secondStrike).toBeGreaterThan(sound.start.secondStrike * 1.6);
  expect(sound.finish.secondStrike).toBeCloseTo(sound.rest.secondStrike, 5);
  expect(sound.finish.tail).toBeCloseTo(sound.rest.tail, 5);
  expect(sound.warning.gap).toBe(0);
  expect(sound.warning.knock).toBeGreaterThan(0.1);
  expect(sound.warning.secondStrike).toBe(0);
});

test("phase colors and sounds follow the clock, including pause during the warning", async ({ page }) => {
  const time = (seconds: number) => new Date(2026, 11, 30, 12, 0, seconds);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.clock.setFixedTime(time(0));
  await page.goto("/#/train/timer");
  await button("Test bell").waitFor();
  const strikes = await page.evaluateHandle(() => {
    const strikes: number[] = [];
    const original = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (at) {
      strikes.push(this.frequency.value);
      original.call(this, at);
    };
    return strikes;
  });
  const count = () => strikes.evaluate((frequencies) => frequencies.length);
  await button("Test bell").click();
  const opening = await count();
  expect(opening).toBeGreaterThan(1);
  await page.getByLabel("Rounds", { exact: true }).fill("2");
  await button("Start timer").click();
  const dialog = page.getByRole("dialog", { name: "Round timer" });
  async function phase(seconds: number, label: string) {
    await page.clock.setFixedTime(time(seconds));
    await expect(dialog.getByText(label, { exact: true })).toBeVisible();
    return dialog.evaluate((node) => getComputedStyle(node).backgroundColor);
  }

  const prepare = await phase(0, "Prepare");
  expect(await count()).toBe(opening);
  const work = await phase(10, "Work");
  expect(await count()).toBe(2 * opening);
  const warning = await phase(180, "Work · Final seconds");
  const warned = await count();
  expect(warned).toBeGreaterThan(2 * opening);
  await button("Pause").click();
  const paused = await phase(200, "Paused · Work");
  await expect(dialog.getByText("00:10", { exact: true })).toBeVisible();
  await button("Resume").click();
  expect(await phase(201, "Work · Final seconds")).toBe(warning);
  expect(await count()).toBe(warned);
  const rest = await phase(210, "Rest");
  expect(await count()).toBe(warned + 2 * opening);
  expect(await phase(270, "Work")).toBe(work);
  expect(await count()).toBe(warned + 3 * opening);
  expect(await phase(440, "Work · Final seconds")).toBe(warning);
  const beforeFinish = await count();
  expect(beforeFinish).toBe(2 * warned + opening);
  const complete = await phase(450, "Complete");
  expect(await count()).toBe(beforeFinish + 2 * opening);
  expect(new Set([prepare, work, warning, paused, rest, complete]).size).toBe(6);
  await button("Skip").click();
  await page.getByLabel("Sound", { exact: true }).uncheck();
  await expect(button("Test bell")).toHaveCount(0);
});
