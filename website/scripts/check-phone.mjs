#!/usr/bin/env node
/**
 * Opens the site in Chromium at 375, 768 and 1280 px, in French and English, and checks
 * what a visitor on a phone needs: the menu, the pad, the text size, the Kabiyè letters,
 * the contact address and the "Everyone" card.
 *
 *   pnpm build && pnpm preview          (in another terminal)
 *   pnpm check:phone https://localhost:4173
 *
 * Chromium is the build playwright-core expects. If it is missing:
 *   pnpm exec playwright-core install chromium-headless-shell
 */

import { chromium } from "playwright-core";

const baseUrl = process.argv[2];
if (!URL.canParse(baseUrl ?? "")) {
  console.error("Usage: pnpm check:phone <address of a running server>");
  process.exit(2);
}

const WIDTHS = [375, 768, 1280];
const LOCALES = ["fr-FR", "en-US"];
const HEIGHTS = { 375: 667, 768: 1024, 1280: 800 };
const TIMEOUT = 4000;
const LETTERS = "ƉɖƐɛƔɣƖɩŊŋƆɔƲʋÑñ";
const ISSUES_URL = "https://github.com/kabiye-lang/kabiye-en-poche/issues";

const isPhone = (width) => width < 768;

/** Loads the page, scrolls through it so every section has faded in, and goes back up. */
async function openPage(context, { textSize } = {}) {
  const page = await context.newPage();
  page.setDefaultTimeout(TIMEOUT);
  if (textSize) {
    const cdp = await context.newCDPSession(page);
    await cdp.send("Page.enable");
    await cdp.send("Page.setFontSizes", { fontSizes: { standard: textSize } });
  }
  await page.goto(baseUrl, { timeout: 20_000 });
  await page.locator("#contribute").waitFor();
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) {
      scrollTo(0, y);
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    }
    scrollTo(0, 0);
    await document.fonts.ready;
  });
  await page.waitForFunction(() =>
    [...document.querySelectorAll('[style*="opacity"]')].every((el) => getComputedStyle(el).opacity === "1"),
  );
  return page;
}

const focusIsOn = (locator) => locator.evaluate((el) => el === document.activeElement);

/** Waits for a condition in the page. Gives false instead of an error when it never comes. */
const becomes = (page, condition, arg) =>
  page.waitForFunction(condition, arg, { timeout: TIMEOUT }).then(
    () => true,
    () => false,
  );

// Each check returns the list of what is wrong. `expect` adds a line when a fact is false.

async function checkMenu({ context, width, expect }) {
  const page = await openPage(context);
  const button = page.locator("nav button[aria-expanded]");

  if (!isPhone(width)) {
    expect(!(await button.isVisible()), "the menu button shows on a wide screen");
    for (const hash of ["#alphabet", "#lessons", "#contribute", "#get-the-app"]) {
      expect(await page.locator(`nav a[href="${hash}"]:visible`).count(), `no ${hash} link in the header`);
    }
    return;
  }

  if (!(await button.isVisible())) {
    expect(false, "no menu button in the header");
    return;
  }
  const isOpen = async () => (await button.getAttribute("aria-expanded")) === "true";
  const panel = page.locator(`[id="${await button.getAttribute("aria-controls")}"]`);
  const opened = async () => {
    if (!(await isOpen())) await button.tap();
    await panel.waitFor({ state: "visible" });
  };
  const closed = () => panel.waitFor({ state: "hidden" }).then(() => true, () => false);

  expect((await button.innerText()).trim() || (await button.getAttribute("aria-label")), "the button has no name");
  expect((await button.boundingBox()).height >= 44, "the button is lower than 44 px");
  expect(!(await isOpen()), "the menu is open at the start");

  // Each link leads to its section, and the title of the section shows under the header.
  for (const hash of ["#alphabet", "#lessons", "#contribute", "#get-the-app"]) {
    await opened();
    expect(await isOpen(), "aria-expanded stays false when the menu is open");
    const link = panel.locator(`a[href="${hash}"]`);
    expect((await link.boundingBox()).height >= 44, `the ${hash} link is lower than 44 px`);
    await link.tap();
    expect(await closed(), `the menu stays open after ${hash}`);
    const titleShows = await becomes(
      page,
      (target) => {
        const title = document.querySelector(target).querySelector("h2, p").getBoundingClientRect();
        const header = document.querySelector("nav").getBoundingClientRect();
        return location.hash === target && title.top >= header.bottom && title.bottom <= innerHeight;
      },
      hash,
    );
    expect(titleShows, `the title of ${hash} is not on the screen after a choice`);
  }

  await page.evaluate(() => scrollTo(0, 0));
  await opened();
  await panel.locator("a").first().focus();
  await page.keyboard.press("Escape");
  expect(await closed(), "Escape does not close the menu");
  expect(await focusIsOn(button), "Escape does not give the focus back to the button");

  // Outside: on plain page, by touch and by mouse, then on another control.
  for (const press of ["tap", "click"]) {
    await opened();
    await button.evaluate((el) => el.blur());
    const box = await panel.boundingBox();
    const point = [8, box.y + box.height + 40];
    if (press === "tap") await page.touchscreen.tap(...point);
    else await page.mouse.click(...point);
    expect(await closed(), `a ${press} outside does not close the menu`);
    expect(await focusIsOn(button), `a ${press} outside does not give the focus back to the button`);
  }
  await opened();
  const language = page.locator("nav button:not([aria-expanded])");
  await language.click();
  expect(await closed(), "a press on another control does not close the menu");
  expect(await focusIsOn(language), "another control loses the focus when it closes the menu");

  // A low screen: the panel ends at the bottom of it, and its last link can be reached.
  await page.setViewportSize({ width, height: 200 });
  await opened();
  const low = await panel.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
    const last = el.querySelector("a:last-of-type").getBoundingClientRect();
    return { bottom: el.getBoundingClientRect().bottom, last: last.bottom, scrolls: el.scrollTop > 0 };
  });
  expect(low.scrolls && low.bottom <= 200.5 && low.last <= 200.5, "the menu does not scroll on a low screen");

  await page.setViewportSize({ width: 768, height: 667 });
  await page.setViewportSize({ width, height: 667 });
  expect(await becomes(page, () => !document.querySelector("nav [aria-expanded=true]")), "the menu is still open after 768 px");
}

async function checkPad({ context, width, expect }) {
  const page = await openPage(context);
  const tiles = page.locator("#alphabet .grid button");
  const text = page.locator("#alphabet [aria-live]").first();
  const pad = text.locator("..");
  const place = () =>
    page.evaluate(() => {
      const box = document.querySelector("#alphabet [aria-live]").parentElement.getBoundingClientRect();
      const next = document.querySelector("#audience").getBoundingClientRect();
      return { top: box.top, bottom: box.bottom, next: next.top + scrollY, screen: document.documentElement.clientHeight };
    });
  /** True when the tile that has the focus, or the given one, is not under something. */
  const isUncovered = (tile) =>
    tile.evaluate((el) => {
      const { left, right, top, bottom } = el.getBoundingClientRect();
      return [top + 4, bottom - 4].every((y) => document.elementFromPoint((left + right) / 2, y) === el);
    });

  // A letter in the middle of the list, with the pad far below the screen.
  const tile = page.locator('#alphabet button[aria-label="ɖ"]');
  await tile.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const before = await place();
  await (isPhone(width) ? tile.tap() : tile.click());
  expect(await becomes(page, () => document.querySelector("#alphabet [aria-live]").innerText === "ɖ"), "the pad does not hold the letter");
  const after = await place();
  expect(Math.abs(after.next - before.next) < 1, "the layout jumps when a letter is tapped");

  if (!isPhone(width)) {
    expect(Math.abs(after.top - before.top) < 1, "the pad moves on a wide screen");
    return;
  }

  expect(after.top >= 0 && Math.abs(after.bottom - after.screen) <= 1, "the pad is not at the bottom of the screen after a tap");
  expect(
    await pad.evaluate((el) => {
      const canvas = document.createElement("canvas").getContext("2d");
      canvas.fillStyle = getComputedStyle(el).backgroundColor;
      canvas.fillRect(0, 0, 1, 1);
      return canvas.getImageData(0, 0, 1, 1).data[3] === 255;
    }),
    "the ground of the pad is not opaque",
  );

  // Fill the pad with every letter, twice.
  await tiles.evaluateAll((all) => [...all, ...all].forEach((el) => el.click()));
  expect(
    await becomes(page, () => {
      const el = document.querySelector("#alphabet [aria-live]");
      return el.scrollHeight > el.clientHeight && el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
    }),
    "long text does not scroll inside the pad, at its end",
  );
  const full = await pad.boundingBox();
  expect(full.height <= after.screen * 0.4, `the pad takes ${Math.round(full.height)} px of ${after.screen}`);

  // The keyboard, in both directions, with the pad at its highest.
  for (const key of ["Tab", "Shift+Tab"]) {
    const count = await tiles.count();
    await tiles.nth(key === "Tab" ? 0 : count - 1).focus();
    const covered = [];
    for (let step = 1; step < count; step++) {
      await page.keyboard.press(key);
      const focused = page.locator(":focus");
      if (!(await isUncovered(focused))) covered.push(await focused.innerText());
    }
    expect(!covered.length, `${key}: the focus is hidden on ${covered.join(" ")}`);
  }

  await pad.locator("button").nth(1).click();
  expect((await pad.evaluate((el) => getComputedStyle(el).position)) === "static", "an empty pad stays at the bottom");
}

/** The computed size of every element that holds text, outside the logo. Hidden ones too:
    a larger text size can change the breakpoint, and the two lists must match. */
const textSizes = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("body *:not(svg, svg *, script)")]
      .filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim()))
      .map((el) => ({
        text: el.textContent.trim().slice(0, 30),
        size: parseFloat(getComputedStyle(el).fontSize),
        display: Boolean(el.closest("h1, h2")) || el.textContent === "Ɖɖ",
      })),
  );

async function checkTextSize({ context, expect }) {
  const normal = await openPage(context);
  const sizes = await textSizes(normal);
  await normal.close();

  const page = await openPage(context, { textSize: 32 });
  const doubled = await textSizes(page);
  expect(sizes.length > 40 && sizes.length === doubled.length, `${sizes.length} texts at 100 %, ${doubled.length} at 200 %`);
  const stuck = doubled.filter(({ size, display }, i) =>
    display ? size < sizes[i].size - 0.01 : Math.abs(size - 2 * sizes[i].size) > 0.01,
  );
  expect(!stuck.length, `${stuck.length} of ${doubled.length} texts do not grow, first "${stuck[0]?.text}"`);

  const faults = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const found = [];
    if (document.documentElement.scrollWidth > width) found.push(`the page is ${document.documentElement.scrollWidth} px wide`);

    const lines = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const parent = node.parentElement;
      if (!node.data.trim() || parent.closest(".sr-only, script")) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const name = node.data.trim().slice(0, 30);
      // The box the text belongs to: its nearest ancestor that is not inline.
      let box = parent;
      while (getComputedStyle(box).display.startsWith("inline") && !box.matches("a, button")) box = box.parentElement;
      const limit = parent.closest("svg") ? { left: 0, right: width } : box.getBoundingClientRect();
      for (const { left, right, top, bottom } of range.getClientRects()) {
        if (left < limit.left - 1 || right > limit.right + 1 || left < 0 || right > width) found.push(`"${name}" is cut`);
        // The middle of the line: tight line heights let the empty edges of two lines meet.
        const quarter = (bottom - top) / 4;
        lines.push({ name, node, left, right, top: top + quarter, bottom: bottom - quarter });
      }
    }
    lines.forEach((a, i) => {
      for (const b of lines.slice(i + 1)) {
        if (a.node.parentElement.closest("svg") && b.node.parentElement.closest("svg")) continue;
        if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) {
          found.push(`"${a.name}" overlaps "${b.name}"`);
        }
      }
    });
    return [...new Set(found)];
  });
  faults.forEach((fault) => expect(false, `at 200 %: ${fault}`));
}

async function checkLetters({ context, expect }) {
  const page = await openPage(context);
  // Marks the elements whose own text is interface copy, and counts the letters in each.
  const copy = await page.evaluate(
    (letters) =>
      [...document.querySelectorAll("body *:not(.kbp, .kbp *, svg, svg *, script)")]
        .filter((el) => el.getClientRects().length && el.childNodes.length && [...el.childNodes].every((n) => n.nodeType === 3))
        .map((el, i) => {
          el.dataset.check = i;
          return { text: el.textContent, letters: [...el.textContent].filter((c) => letters.includes(c)).length };
        }),
    LETTERS,
  );
  expect(copy.some(({ letters }) => letters), "no interface copy names a Kabiyè letter");

  const cdp = await context.newCDPSession(page);
  await cdp.send("DOM.enable");
  await cdp.send("CSS.enable");
  const { root } = await cdp.send("DOM.getDocument");
  for (const [i, { text, letters }] of copy.entries()) {
    const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: `[data-check="${i}"]` });
    const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
    const andika = fonts.filter((f) => f.isCustomFont && f.familyName.startsWith("Andika")).reduce((n, f) => n + f.glyphCount, 0);
    if (andika !== letters) {
      const used = fonts.map((f) => `${f.familyName} ${f.glyphCount}`).join(", ");
      expect(false, `"${text.slice(0, 30)}…" has ${letters} Kabiyè letters, drawn with ${used}`);
    }
  }
}

async function checkAddress({ context, expect, lang }) {
  const page = await openPage(context);
  const words = lang === "fr" ? { copy: "Copier", copied: "Copié" } : { copy: "Copy", copied: "Copied" };
  await page.evaluate(() => {
    window.copies = [];
    window.refuse = false;
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text) => {
          if (window.refuse) throw new DOMException("refused", "NotAllowedError");
          window.copies.push(text);
        },
      },
    });
  });
  /** The contrast between an element's text and the first opaque ground behind it. */
  const contrast = (locator) =>
    locator.evaluate((el) => {
      const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
      const pixel = () => [...canvas.getImageData(0, 0, 1, 1).data];
      const paint = (colour) => {
        canvas.fillStyle = colour;
        canvas.fillRect(0, 0, 1, 1);
      };
      const grounds = [];
      for (let node = el; node; node = node.parentElement) grounds.unshift(getComputedStyle(node).backgroundColor);
      grounds.forEach(paint);
      const ground = pixel();
      paint(getComputedStyle(el).color);
      const luminance = (rgb) => {
        const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const [dark, light] = [luminance(ground), luminance(pixel())].sort((a, b) => a - b);
      return (light + 0.05) / (dark + 0.05);
    });

  for (const place of ["#top", "#contribute", "#get-the-app"]) {
    const section = page.locator(place);
    const href = await section.locator('a[href^="mailto:"]').first().getAttribute("href");
    const address = href.slice("mailto:".length).split("?")[0];
    const text = section.locator("span", { hasText: address }).first();
    if (!(await text.count())) {
      expect(false, `${place}: the address is not on the page as text`);
      continue;
    }
    const button = text.locator("xpath=following-sibling::button");
    const status = text.locator('xpath=following-sibling::*[@role="status"]');
    expect((await text.evaluate((el) => getComputedStyle(el).userSelect)) !== "none", `${place}: the address cannot be selected`);
    expect((await button.innerText()) === words.copy, `${place}: the button does not say "${words.copy}"`);

    await button.click();
    await status.filter({ hasText: words.copied }).waitFor({ state: "attached" });
    expect((await button.innerText()) === words.copied, `${place}: the button does not say "${words.copied}"`);
    expect((await page.evaluate(() => window.copies.at(-1))) === address, `${place}: the address is not copied`);
    await button.filter({ hasText: words.copy }).waitFor();

    await page.evaluate(() => (window.refuse = true));
    await button.click();
    await status.filter({ hasText: "—" }).waitFor();
    const shows = await becomes(page, (el) => el.offsetWidth > 100 && el.offsetHeight > 10, await status.elementHandle());
    expect(shows, `${place}: a refused copy says nothing visible`);
    for (const part of [text, button, status]) {
      const ratio = await contrast(part);
      expect(ratio >= 4.5, `${place}: contrast ${ratio.toFixed(2)}`);
    }
    await page.evaluate(() => (window.refuse = false));
  }

  // The pad shares the clipboard code.
  const pad = page.locator("#alphabet [aria-live]").first().locator("..");
  await page.locator('#alphabet button[aria-label="ɖ"]').click();
  await pad.locator("button", { hasText: words.copy }).click();
  await pad.locator('[role="status"]', { hasText: words.copied }).waitFor();
  expect((await page.evaluate(() => window.copies.at(-1))) === "ɖ", "the pad does not copy its text");
}

async function checkEveryoneCard({ context, expect }) {
  const page = await openPage(context);
  const card = page.locator("#contribute li").last();
  expect(!/inside the app|depuis l'application/.test(await card.innerText()), "the card sends the visitor to the app");
  expect(await card.locator('a[href^="mailto:"]').count(), "the card has no link to the address");
  expect(await card.locator(`a[href="${ISSUES_URL}"]`).count(), "the card has no link to the GitHub issues");
}

const CHECKS = [
  ["1. The menu leads to each section", checkMenu],
  ["2. The letter that was tapped is on the screen", checkPad],
  ["3. The text follows the browser's text size", checkTextSize],
  ["4. Kabiyè letters are drawn in Andika", checkLetters],
  ["5. The address can be read and copied", checkAddress],
  ["6. The Everyone card leads somewhere", checkEveryoneCard],
];

const browser = await chromium.launch();
const failures = new Map(CHECKS.map(([name]) => [name, []]));
try {
  await Promise.all(
    WIDTHS.flatMap((width) => LOCALES.map((locale) => [width, locale])).map(async ([width, locale]) => {
      const lang = locale.slice(0, 2);
      for (const [name, check] of CHECKS) {
        const expect = (fact, fault) => {
          if (!fact) failures.get(name).push(`${width} px, ${lang}: ${fault}`);
        };
        const context = await browser.newContext({
          locale,
          viewport: { width, height: HEIGHTS[width] },
          hasTouch: isPhone(width),
          reducedMotion: "reduce",
          ignoreHTTPSErrors: true,
        });
        try {
          await check({ context, width, lang, expect });
        } catch (error) {
          expect(false, error.message.split("\n")[0]);
        } finally {
          await context.close();
        }
      }
    }),
  );
} finally {
  await browser.close();
}

for (const [name, faults] of failures) {
  console.log(`${faults.length ? "FAIL" : "PASS"}  ${name}`);
  faults.forEach((fault) => console.log(`        ${fault}`));
}
process.exitCode = [...failures.values()].some((faults) => faults.length) ? 1 : 0;
