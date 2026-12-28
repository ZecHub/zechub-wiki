import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { LanguageProvider, useLanguage } from "@/context/LanguageContext";
import { getDictionary } from "@/lib/getDictionary";

let mockUrlLocale = "de";
jest.mock("next-intl", () => ({ useLocale: () => mockUrlLocale }));
jest.mock("@/lib/getDictionary", () => {
  const real = jest.requireActual("@/lib/getDictionary");
  return { getDictionary: jest.fn(real.getDictionary) };
});
const loads = jest.mocked(getDictionary);

const german = { common: { language: "Sprache vom Server" } };
const drawn = jest.fn();
function Menu() {
  const { t, setLocale } = useLanguage();
  const text = t.common?.language ?? "no texts";
  drawn(text);
  return (
    <>
      <p>{text}</p>
      <button onClick={() => setLocale("fr")}>fr</button>
      <button onClick={() => setLocale("de")}>de</button>
      <button onClick={() => setLocale("ar")}>ar</button>
    </>
  );
}
const switchTo = (locale: string) => fireEvent.click(screen.getByRole("button", { name: locale }));
const settle = () => act(async () => { await new Promise((done) => setTimeout(done, 50)); });

beforeEach(() => {
  mockUrlLocale = "de";
  drawn.mockClear();
  loads.mockClear();
});

describe("LanguageProvider", () => {
  it("uses the texts that came with the page, without loading them again", async () => {
    render(<LanguageProvider initialLocale="de" initialDictionary={german}><Menu /></LanguageProvider>);
    await settle();

    expect(loads).not.toHaveBeenCalled();
    expect(screen.getByText("Sprache vom Server")).toBeInTheDocument();
    expect(drawn).toHaveBeenCalledTimes(1);
  });

  it("keeps the page's language when the connection breaks after the page arrived", async () => {
    loads.mockResolvedValue({});
    render(<LanguageProvider initialLocale="de" initialDictionary={german}><Menu /></LanguageProvider>);
    await settle();
    loads.mockImplementation(jest.requireActual("@/lib/getDictionary").getDictionary);

    expect(screen.getByText("Sprache vom Server")).toBeInTheDocument();
  });

  it("loads the other language when somebody switches, and the first one again on the way back", async () => {
    render(<LanguageProvider initialLocale="de" initialDictionary={german}><Menu /></LanguageProvider>);
    switchTo("ar");
    expect(await screen.findByText("اللغة")).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute("lang", "ar");
    expect(document.documentElement).toHaveAttribute("dir", "rtl");

    switchTo("de");
    expect(await screen.findByText("Sprache")).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute("dir", "ltr");
  });

  it("follows the address when it changes to another language", async () => {
    const { rerender } = render(<LanguageProvider initialLocale="de" initialDictionary={german}><Menu /></LanguageProvider>);
    mockUrlLocale = "es";
    rerender(<LanguageProvider initialLocale="de" initialDictionary={german}><Menu /></LanguageProvider>);
    expect(await screen.findByText("Idioma")).toBeInTheDocument();
  });

  it("stays with the page's texts when somebody switches back before the new ones arrived", async () => {
    render(<LanguageProvider initialLocale="de" initialDictionary={german}><Menu /></LanguageProvider>);
    switchTo("fr");
    switchTo("de");
    await settle();

    expect(screen.getByText("Sprache vom Server")).toBeInTheDocument();
  });

  it.each([undefined, {}])("still loads the texts itself when the page brought none (%p)", async (none) => {
    render(<LanguageProvider initialLocale="de" initialDictionary={none}><Menu /></LanguageProvider>);
    await waitFor(() => expect(screen.getByText("Sprache")).toBeInTheDocument());
  });

  it("keeps the texts it has when the other language can't be loaded", async () => {
    render(<LanguageProvider initialLocale="de" initialDictionary={german}><Menu /></LanguageProvider>);
    loads.mockResolvedValue({});
    switchTo("fr");
    await settle();
    loads.mockImplementation(jest.requireActual("@/lib/getDictionary").getDictionary);

    expect(screen.getByText("Sprache vom Server")).toBeInTheDocument();
  });
});
