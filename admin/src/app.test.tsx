// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";

import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

// The whole admin, on a server that answers through `fetch`. Only the Markdown editor is a fake:
// it imports a style sheet, which Node cannot load.
vi.mock("@uiw/react-md-editor/nohighlight", () => ({ default: () => null }));

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
vi.stubEnv("VITE_SUPABASE_URL", "http://server.test");
vi.stubEnv("VITE_SUPABASE_ANON_KEY", "anon");
window.scrollTo = () => {};
// A wide screen.
window.matchMedia = (query) =>
  ({
    matches: query.startsWith("(min-width"),
    addEventListener() {},
    removeEventListener() {},
  }) as never;

type Row = Record<string, unknown>;
type Answer = Response | Promise<Response>;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Range": "0-9/9" },
  });

const user = (role?: string) => ({
  id: "u1",
  email: "a@example.test",
  aud: "authenticated",
  app_metadata: { user_role: role },
});
const session = (role?: string) => ({
  access_token: "token",
  refresh_token: "refresh",
  token_type: "bearer",
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: user(role),
});

let tables: Record<string, Row[]>;
let role: string | undefined;
/** Answers by method and path, for example `PATCH /rest/v1/topics`. The rest comes from `tables`. */
let answers: Record<string, () => Answer>;
let requests: { route: string; url: URL; body: unknown }[];

const server = async (
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> => {
  const url = new URL(String(input));
  const route = `${init?.method ?? "GET"} ${url.pathname}`;
  requests.push({
    route,
    url,
    body: typeof init?.body === "string" ? JSON.parse(init.body) : init?.body,
  });
  if (answers[route]) return answers[route]();
  if (url.pathname === "/auth/v1/user") return json(user(role));
  if (url.pathname === "/auth/v1/token") return json(session(role));
  if (url.pathname === "/auth/v1/logout")
    return new Response(null, { status: 204 });
  const id = url.searchParams.get("id")?.replace(/^eq\./, "");
  const rows = (tables[url.pathname.replace("/rest/v1/", "")] ?? []).filter(
    (row) => !id || row.id === id || id.startsWith("in."),
  );
  if (!new Headers(init?.headers).get("Accept")?.includes("pgrst.object"))
    return json(rows);
  if (!rows.length) {
    return json(
      {
        code: "PGRST116",
        message: "Cannot coerce the result to a single JSON object",
      },
      406,
    );
  }
  return json({
    ...rows[0],
    ...(route.startsWith("PATCH") ? JSON.parse(String(init?.body)) : {}),
  });
};

const confirm = vi.fn<(message?: string) => boolean>();
let root: ReturnType<typeof createRoot> | null = null;

// The first import of the admin takes seconds on a slow machine. Inside a test it can pass the
// test's time limit, and a test that is cut off breaks all the tests after it.
beforeAll(async () => {
  await import("./App");
}, 60_000);

beforeEach(() => {
  tables = {
    topics: [
      { id: "t1", name: "Greetings" },
      { id: "t2", name: "Food" },
    ],
  };
  role = "ADMIN";
  answers = {};
  requests = [];
  confirm.mockReset().mockReturnValue(true);
  vi.stubGlobal("confirm", confirm);
  vi.stubGlobal("fetch", server);
  vi.spyOn(console, "error").mockImplementation(() => {});
  localStorage.clear();
});

afterEach(async () => {
  // First, while React Query still listens: its online state outlives the test.
  await setOnline(true);
  await act(async () => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Opens the admin at a path, signed in with `role` unless told otherwise. */
async function open(path: string, signedIn = true) {
  if (signedIn)
    localStorage.setItem("sb-server-auth-token", JSON.stringify(session(role)));
  window.history.replaceState(null, "", path);
  vi.resetModules();
  const { default: App } = await import("./App");
  const container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root?.render(<App />));
}

const settle = () =>
  act(async () => new Promise((resolve) => setTimeout(resolve, 20)));

async function waitFor<T>(
  find: () => T | null | undefined | false,
  what: string,
): Promise<T> {
  for (let i = 0; i < 100; i++) {
    const found = find();
    if (found) return found;
    await settle();
  }
  throw new Error(
    `Timed out waiting for ${what}. Address: ${location.pathname}. Page: ${document.body.textContent}`,
  );
}

const shown = (text: string) => document.body.textContent?.includes(text);
const see = (text: string) => waitFor(() => shown(text), `"${text}"`);
const byText = (selector: string, text: string) =>
  waitFor(
    () =>
      [...document.querySelectorAll<HTMLElement>(selector)].find(
        (el) => el.textContent?.trim() === text,
      ),
    `the ${selector} "${text}"`,
  );
const click = async (selector: string, text: string) => {
  const element = await byText(selector, text);
  await act(async () => element.click());
};
const input = (name: string) =>
  document.querySelector<HTMLInputElement>(`input[name="${name}"]`);

async function type(name: string, value: string) {
  const element = await waitFor(() => input(name), `the field ${name}`);
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )?.set?.call(element, value);
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function setOnline(online: boolean) {
  Object.defineProperty(navigator, "onLine", {
    configurable: true,
    value: online,
  });
  await act(async () =>
    window.dispatchEvent(new Event(online ? "online" : "offline")),
  );
}

/** Changes the name of the topic t1 and clicks Save. */
async function saveTopic() {
  await open("/topics/t1");
  await waitFor(() => input("name")?.value === "Greetings", "the topic");
  await type("name", "Thanks");
  await click("button", "Save");
}

const later = () => {
  let answer = (_response: Response) => {};
  const response = new Promise<Response>((resolve) => (answer = resolve));
  return { response, answer };
};

describe("a page that does not load", () => {
  it('keeps the edit page with "Try again", and opens the list only for a row that does not exist', async () => {
    answers["GET /rest/v1/topics"] = () => json({ message: "boom" }, 500);
    await open("/topics/t1");
    await see("Could not load this page.");
    expect(shown("Element does not exist")).toBe(false);
    expect(location.pathname).toBe("/topics/t1");

    answers = {};
    await click("button", "Try again");
    await waitFor(() => input("name")?.value === "Greetings", "the topic");

    await act(async () => root?.unmount());
    await open("/topics/gone");
    await see("Element does not exist");
    await waitFor(() => location.pathname === "/topics", "the list");
  });

  it.each([
    ["/topics", "topics", "Greetings"],
    ["/topics/t1/show", "topics", "Greetings"],
    ["/lessons/l1/1", "lesson_contents", "Hello"],
  ])("says so on %s, not that there is nothing", async (path, table, row) => {
    tables.lessons = [{ id: "l1", title_en: "Lesson" }];
    tables.lesson_activities = [{ id: "q1", lesson_id: "l1" }];
    tables.lesson_contents = [{ id: "s1", lesson_id: "l1", title_en: "Hello" }];
    answers[`GET /rest/v1/${table}`] = () => json({ message: "boom" }, 500);
    await open(path);
    await see("Could not load this page.");
    expect(document.body.textContent).not.toMatch(
      /No \w+( \w+)? found|does not exist/,
    );
    expect(location.pathname).toBe(path);

    answers = {};
    await click("button", "Try again");
    await see(row);
  });
});

describe("a save that the server refuses", () => {
  it("keeps the page and the text after a 403", async () => {
    answers["PATCH /rest/v1/topics"] = () =>
      json({ code: "42501", message: "permission denied" }, 403);
    await saveTopic();
    await see("You are not allowed to do this.");
    await settle();
    expect(location.pathname).toBe("/topics/t1");
    expect(input("name")?.value).toBe("Thanks");
  });

  it("keeps the text after a 401 until the editor signs in again", async () => {
    answers["PATCH /rest/v1/topics"] = () =>
      json({ message: "JWT expired" }, 401);
    await saveTopic();
    await see(
      "Your session has ended and your changes are not saved. Copy your text before you sign in again.",
    );
    localStorage.removeItem("sb-server-auth-token");
    // Back to the tab: React-admin checks the sign-in again.
    await act(async () => window.dispatchEvent(new Event("visibilitychange")));
    await settle();
    expect(location.pathname).toBe("/topics/t1");
    expect(input("name")?.value).toBe("Thanks");

    confirm.mockReturnValue(false);
    await click("button", "Sign in again");
    expect(input("name")?.value).toBe("Thanks");
    confirm.mockReturnValue(true);
    await click("button", "Sign in again");
    await waitFor(() => location.pathname === "/login", "the sign-in page");
    expect(shown("Copy your text")).toBe(false);
  });

  it("signs out when the editor leaves the page of an ended session", async () => {
    answers["PATCH /rest/v1/topics"] = () =>
      json({ message: "JWT expired" }, 401);
    await saveTopic();
    await see("Copy your text");
    await click("a", "Units");
    await waitFor(() => location.pathname === "/login", "the sign-in page");
  });

  it("does not call a delete a success after a 401", async () => {
    answers["DELETE /rest/v1/topics"] = () =>
      json({ message: "JWT expired" }, 401);
    await open("/topics/t1");
    await click("button", "Delete");
    await click("button", "Confirm");
    await waitFor(() => location.pathname === "/login", "the sign-in page");
    expect(shown("Your session has ended. Sign in again.")).toBe(true);
    expect(shown("Element deleted")).toBe(false);
  });

  it.each([
    [400, "22003", "A number is too large or too small."],
    [409, "23505", "Another entry already has this value."],
    [
      406,
      "PGRST116",
      "This entry does not exist any more. Someone may have deleted it.",
    ],
    [500, "XX000", "Something went wrong\nthe words of the server"],
  ])("says it in a plain sentence: %i, %s", async (status, code, sentence) => {
    answers["PATCH /rest/v1/topics"] = () =>
      json({ code, message: "the words of the server" }, status);
    await saveTopic();
    await see(sentence);
    const notice = document.querySelector<HTMLElement>(
      ".MuiSnackbarContent-root",
    );
    expect(notice?.textContent).toBe(sentence);
    expect(getComputedStyle(notice as HTMLElement).whiteSpace).toBe("pre-wrap");
  });

  it("does not say that nothing was saved when the answer is lost", async () => {
    answers["PATCH /rest/v1/topics"] = () =>
      Promise.reject(new TypeError("Failed to fetch"));
    await saveTopic();
    await see(
      "Could not reach the server. Check your connection, then check whether the change was saved.",
    );
    expect(shown("Nothing was saved")).toBe(false);
  });
});

it("refuses a save at once when offline, and sends nothing later", async () => {
  await open("/topics/t1");
  await waitFor(() => input("name")?.value === "Greetings", "the topic");
  await type("name", "Thanks");
  await setOnline(false);
  await click("button", "Save");
  await see("You are offline. Nothing was saved.");
  expect(input("name")?.value).toBe("Thanks");

  await setOnline(true);
  await settle();
  expect(requests.filter(({ route }) => route.startsWith("PATCH"))).toEqual([]);
});

/** Opens the create page of the audios, chooses a file and types a tag. */
async function fillAudioCreate() {
  await open("/audios/create");
  await click("button", "Upload file");
  const file = await waitFor(
    () => document.querySelector<HTMLInputElement>('input[type="file"]'),
    "the file field",
  );
  // jsdom's own Blob cannot be read.
  const slice = () => new Response("RIFF\x24\0\0\0WAVEfmt ");
  const wav = Object.assign(new File(["x"], "take.wav"), { slice });
  Object.defineProperty(file, "files", { value: [wav] });
  await act(async () =>
    file.dispatchEvent(new Event("change", { bubbles: true })),
  );
  document
    .querySelector('input[placeholder^="Comma-separated"]')
    ?.setAttribute("name", "tags");
  await type("tags", "test");
}

describe("an upload whose review fields are not saved", () => {
  const sent = (route: string) =>
    requests.filter((request) => request.route === route);
  const choose = async (label: string, value: string) => {
    const select = (await byText("label", label)).parentElement?.querySelector(
      "select",
    ) as HTMLSelectElement;
    await act(async () => {
      select.value = value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    return select;
  };

  beforeEach(() => {
    const row = { id: "a1", storage_path: "a1.wav", name: "take.wav" };
    tables.audios = [
      {
        ...row,
        description: null,
        tags: ["test"],
        source: "native",
        status: "pending",
        kind: null,
      },
    ];
    answers["POST /functions/v1/upload-audio"] = () => json(row);
  });

  it("keeps the page and the draft after a 401", async () => {
    answers["PATCH /rest/v1/audios"] = () =>
      json({ message: "JWT expired" }, 401);
    await fillAudioCreate();
    const kind = await choose("Kind", "word");
    await click("button", "Create");
    await see("Audio uploaded, but");
    await settle();
    expect(location.pathname).toBe("/audios/create");
    expect(kind.isConnected && kind.value).toBe("word");
    await see("Your session has ended and your changes are not saved.");
    expect(shown("Nothing was saved")).toBe(false);

    confirm.mockReturnValue(false);
    await click("button", "Sign in again");
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(kind.isConnected && kind.value).toBe("word");
  });

  it("saves to the same row next time, with a name changed meanwhile, and uploads nothing again", async () => {
    answers["PATCH /rest/v1/audios"] = () => json({ message: "boom" }, 500);
    await fillAudioCreate();
    await choose("Kind", "word");
    await click("button", "Create");
    await see("Audio uploaded, but");
    await byText("button", "Save");
    expect(
      document.querySelector('input[type="file"]')?.matches(":disabled"),
    ).toBe(true);

    delete answers["PATCH /rest/v1/audios"];
    document
      .querySelector('input[placeholder="Audio name"]')
      ?.setAttribute("name", "name");
    await type("name", "new name");
    await click("button", "Save");
    await waitFor(() => location.pathname === "/audios", "the list");
    expect(sent("POST /functions/v1/upload-audio")).toHaveLength(1);
    const [first, second] = sent("PATCH /rest/v1/audios");
    expect(first.body).not.toHaveProperty("name");
    expect(second.body).toEqual({ ...(first.body as Row), name: "new name" });
    expect(second.url.searchParams.get("id")).toBe("eq.a1");
    expect(second.url.searchParams.get("status")).toBe("eq.pending");
  });

  it("does not say that nothing was saved when the network drops after the upload", async () => {
    answers["POST /functions/v1/upload-audio"] = async () => {
      await setOnline(false);
      return json({ id: "a1", storage_path: "a1.wav", name: "take.wav" });
    };
    await fillAudioCreate();
    await choose("Kind", "word");
    await click("button", "Create");
    await see("failed: You are offline.");
    expect(shown("Nothing was saved")).toBe(false);
    expect(location.pathname).toBe("/audios/create");
  });
});

// Approved: the page's own check fails. Pending: the write fails, in the data provider.
it.each(["approved", "pending"])(
  "signs out once when saving an untouched %s recording gets a 401",
  async (status) => {
    tables.audios = [
      {
        id: "a1",
        name: "keɖe",
        tags: ["test"],
        storage_path: "a1.wav",
        kind: "sentence",
        kbp_text: "Lɩm keɖe.",
        kbp_key: "lɩm keɖe",
        source: "native",
        status,
      },
    ];
    await open("/audios/a1");
    await waitFor(
      () =>
        document.querySelector<HTMLInputElement>('input[placeholder="keɖe"]')
          ?.value,
      "the recording",
    );
    answers["GET /rest/v1/audios"] = () =>
      json({ message: "JWT expired" }, 401);
    await click("button", "Save");
    await waitFor(() => location.pathname === "/login", "the sign-in page");
    await settle();
    expect(shown("Your session has ended. Sign in again.")).toBe(true);
    expect(
      requests.filter(({ route }) => route.endsWith("/auth/v1/logout")),
    ).toHaveLength(1);
  },
);

describe("a save that ends after the editor has left", () => {
  it("leaves the editor on another record of the same resource", async () => {
    const { response, answer } = later();
    answers["PATCH /rest/v1/topics"] = () => response;
    await open("/topics");
    await click("td", "Greetings");
    await waitFor(() => input("name")?.value === "Greetings", "the topic");
    await type("name", "Thanks");
    await click("button", "Save");
    await waitFor(
      () => requests.some(({ route }) => route.startsWith("PATCH")),
      "the save",
    );
    await act(async () => window.history.back());
    await click("td", "Food");
    await waitFor(() => input("name")?.value === "Food", "the other topic");

    await act(async () => answer(json({ id: "t1", name: "Thanks" })));
    await see("Element updated");
    await settle();
    expect(location.pathname).toBe("/topics/t2");
  });

  it("leaves the editor on the next page after an upload", async () => {
    const { response, answer } = later();
    answers["POST /functions/v1/upload-audio"] = () => response;
    tables.audios = [
      {
        id: "a1",
        storage_path: "a1.wav",
        source: "native",
        status: "pending",
        kind: null,
      },
    ];
    await fillAudioCreate();
    await click("button", "Create");
    await waitFor(
      () => requests.some(({ route }) => route.endsWith("upload-audio")),
      "the upload",
    );
    await click("a", "Topics");
    await see("Greetings");

    await act(async () => answer(json({ id: "a1", storage_path: "a1.wav" })));
    await see("Element created");
    await settle();
    expect(location.pathname).toBe("/topics");
  });
});

describe("sign-in", () => {
  const signIn = async () => {
    await type("email", "a@example.test");
    await type("password", "secret");
    await click("button", "Sign in");
  };
  const alert = () =>
    document.querySelector('form [role="alert"]')?.textContent;

  it("marks the empty fields, is off while it runs, and keeps the message of a wrong password", async () => {
    const { response, answer } = later();
    answers["POST /auth/v1/token"] = () => response;
    await open("/login", false);
    await click("button", "Sign in");
    await waitFor(
      () => document.body.textContent?.match(/Required.*Required/),
      "the marks",
    );

    await signIn();
    expect(
      ((await byText("button", "Signing in…")) as HTMLButtonElement).disabled,
    ).toBe(true);
    await act(async () =>
      answer(
        json(
          {
            error_code: "invalid_credentials",
            msg: "Invalid login credentials",
          },
          400,
        ),
      ),
    );
    await waitFor(
      () => alert() === "The email or the password is wrong.",
      "the message by the form",
    );
    expect(
      ((await byText("button", "Sign in")) as HTMLButtonElement).disabled,
    ).toBe(false);
  });

  it("tells an ordinary user that the account has no access, and signs out this browser only", async () => {
    role = undefined;
    await open("/login", false);
    await signIn();
    await waitFor(
      () => alert() === "This account has no access to the admin",
      "the refusal",
    );
    expect(location.pathname).toBe("/login");
    expect(localStorage.getItem("sb-server-auth-token")).toBeNull();
    expect(
      requests
        .find(({ route }) => route.endsWith("/logout"))
        ?.url.searchParams.get("scope"),
    ).toBe("local");
  });

  it("tells it also to a user who is signed in already", async () => {
    role = undefined;
    await open("/topics");
    await waitFor(
      () => alert() === "This account has no access to the admin",
      "the refusal",
    );
  });
});

it("shows the letter ID and does not let it be changed", async () => {
  tables.alphabet_letters = [
    { id: "ɖ", description_en: "d", description_fr: "d", type: "consonant" },
  ];
  await open(`/alphabet_letters/${encodeURIComponent("ɖ")}`);
  await waitFor(() => input("id")?.value === "ɖ", "the letter");
  expect(input("id")?.readOnly).toBe(true);

  await type("type", "vowel");
  await click("button", "Save");
  await see("Element updated");
  expect(requests.find(({ route }) => route.startsWith("PATCH"))?.body).toEqual(
    { type: "vowel" },
  );
});

it("names a CMS page by its title in the delete dialog", async () => {
  tables.cms_pages = [
    { id: "p1", slug: "about", title_en: "About us", title_fr: "À propos" },
  ];
  await open("/cms_pages/p1");
  await click("button", "Delete");
  const dialog = await waitFor(
    () => document.querySelector('[role="dialog"]'),
    "the dialog",
  );
  expect(dialog.textContent).toContain("About us");
  expect(dialog.textContent).not.toContain("p1");
});
