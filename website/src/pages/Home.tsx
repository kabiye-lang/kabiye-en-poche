import { useEffect, useRef, useState, type MouseEvent } from "react";
import { GithubLogo } from "@phosphor-icons/react";
import { motion } from "motion/react";
import ContactEmail, { CONTACT_EMAIL } from "@/components/contact-email";
import Lockup from "@/components/lockup";
import MobileMenu from "@/components/mobile-menu";
import { useCopyText } from "@/hooks/use-copy-text";

const fadeIn = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.6 },
};

const ISSUES_URL = "https://github.com/kabiye-lang/kabiye-en-poche/issues";

const inlineLink = "underline underline-offset-4 [overflow-wrap:anywhere]";

const translations = {
  en: {
    title: "Kabiyè en poche",
    subtitle: "A pocket primer for Kabiyè",
    heroLead: "Read it. Write it.",
    heroWord: "Kabɩyɛ.",
    heroBody:
      "Lessons, a dictionary of 9,738 words and a keyboard for the letters your phone doesn't have — for the language of northern Togo, in English and French. Free, open source, no ads.",
    comingSoon: "Coming to iPhone and Android.",
    notifyMe: "Tell me when it's out",
    glyphCaption:
      "One of eight letters French cannot write. There are 32 in all.",
    discoverTitle: "One of Togo's two national languages.",
    discoverText:
      "Kabiyè is a Gur language of northern Togo. This is a place to read it, to write it, and to pass it on.",
    // What the app actually does today. No audio: there are no recordings yet, and
    // saying otherwise is the one claim a learner would catch us on first.
    features: [
      "Lessons that teach one word at a time, then ask you to write it",
      "A dictionary of 9,738 entries, from a printed Kabiyè–French dictionary",
      "A keyboard for ɖ ɛ ɣ ɩ ŋ ɔ ʋ ñ — the letters no French keyboard has",
      "Free and open source. No paywall, no ads, no tracking.",
    ],
    whyChoose: "What it does",
    alphabetTitle: "Eight letters your keyboard doesn't have. Ours does.",
    dictionaryTitle: "Every word, with its meaning, in your pocket.",
    dictionaryMore: "…and 9,735 more in the app",
    sampleLesson: "How a lesson works",
    sampleLessonLead: "One word at a time. Then you write it.",
    joinCommunity: "We need a voice.",
    communityLabel: "Open source · help wanted",
    communityText:
      "Kabiyè en poche is built in the open. The largest gap is audio: no recordings exist yet, and they need a Kabiyè speaker rather than a synthesiser.",
    viewGithub: "GitHub",
    joinUs: "Record with us",
    readyToStart: "The app",
    downloadNow: "Coming soon to iPhone and Android.",
    statEntries: "dictionary entries",
    statLanguages: "languages — Kabiyè, French, English",
    statLetters: "letters, 8 not in French",
    statPrice: "forever — no paywall, no ads",
    padPlaceholder: "Tap a letter to write it here",
    padDelete: "Delete",
    padClear: "Clear",
    padCopy: "Copy",
    padCopied: "Copied",
    padCopyFailed: "Could not copy — select the text and copy it yourself.",
    navMenu: "Menu",
    navAlphabet: "Alphabet",
    navLessons: "Lessons",
    navContribute: "Contribute",
    audienceTitle: "Who it's for",
    audienceLead: "Three ways to arrive at the same word.",
    audienceSpeaker: "I speak it. I want to write it.",
    audienceSpeakerBody:
      "The path starts with the alphabet and spelling — ɩ against i, ʋ against u. The dictionary is your spell-checker.",
    audienceHeritage: "I grew up hearing it.",
    audienceHeritageBody:
      "Words you half-know, made whole. Short private lessons, each ending with the words you met, saved to your own list.",
    audienceNew: "I'm new to it.",
    audienceNewBody:
      "Greetings and everyday words first — practical Kabiyè for living and working in the Kara region.",
    // The mock says "five words"; the generator asks for four to eight, so the site
    // says what the app does rather than what the mock guessed.
    howBody:
      "Every lesson teaches a handful of words. Each is shown and explained letter by letter, then you try it in a short activity. Mistakes come back at the end. There is no score — just the words you practised, each linking to its dictionary entry.",
    howProvenance:
      "Words and examples are checked against dictionary sources. Where we have no recording, you hear nothing — a wrong voice teaches a wrong word.",
    shotTeach: "Teach — the word, letter by letter",
    shotSpell: "Spell it — on the Kabiyè keyboard",
    contributeRoles: [
      {
        title: "Speakers",
        body: "Lend your voice to the words and phrases in the lessons.",
      },
      {
        title: "Teachers",
        body: "Read new lessons before they ship and tell us what a learner would stumble on.",
      },
      {
        title: "Developers",
        body: "The app is open source. Pick an issue, or bring your own.",
      },
      {
        title: "Everyone",
        body: (
          <>
            Spotted a word that is wrong or missing? Write to{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className={inlineLink}>
              {CONTACT_EMAIL}
            </a>{" "}
            or{" "}
            <a href={ISSUES_URL} target="_blank" rel="noreferrer" className={inlineLink}>
              open an issue on GitHub
            </a>
            .
          </>
        ),
      },
    ],
    footerTagline: "sɔɔlɩm — love.",
    footerProject: "Project",
    footerLinks: [
      { label: "Alphabet", href: "#alphabet" },
      { label: "Lessons", href: "#lessons" },
      { label: "Contribute", href: "#contribute" },
    ],
    footerMore: "More",
    footerMoreLinks: [
      { label: "GitHub", href: "https://github.com/kabiye-lang/kabiye-en-poche" },
    ],
  },
  fr: {
    title: "Kabiyè en poche",
    subtitle: "Un abécédaire de poche pour le kabiyè",
    heroLead: "Lisez-le. Écrivez-le.",
    heroWord: "Kabɩyɛ.",
    heroBody:
      "Des leçons, un dictionnaire de 9 738 mots et un clavier pour les lettres que votre téléphone n'a pas — pour la langue du nord du Togo, en français et en anglais. Gratuit, libre, sans publicité.",
    comingSoon: "Bientôt sur iPhone et Android.",
    notifyMe: "Prévenez-moi à la sortie",
    glyphCaption:
      "L'une des huit lettres que le français ne peut pas écrire. Il y en a 32 en tout.",
    discoverTitle: "L'une des deux langues nationales du Togo.",
    discoverText:
      "Le kabiyè est une langue gur du nord du Togo. Ici, on le lit, on l'écrit, et on le transmet.",
    features: [
      "Des leçons qui enseignent un mot à la fois, puis vous demandent de l'écrire",
      "Un dictionnaire de 9 738 entrées, tiré d'un dictionnaire kabiyè–français imprimé",
      "Un clavier pour ɖ ɛ ɣ ɩ ŋ ɔ ʋ ñ — les lettres qu'aucun clavier français ne porte",
      "Gratuit et libre. Sans abonnement, sans publicité, sans traçage.",
    ],
    whyChoose: "Ce qu'elle fait",
    alphabetTitle: "Huit lettres que votre clavier n'a pas. Le nôtre, si.",
    dictionaryTitle: "Chaque mot, avec son sens, dans votre poche.",
    dictionaryMore: "…et 9 735 autres dans l'application",
    sampleLesson: "Comment se déroule une leçon",
    sampleLessonLead: "Un mot à la fois. Puis vous l'écrivez.",
    joinCommunity: "Il nous manque une voix.",
    communityLabel: "Libre · appel à contributions",
    communityText:
      "Kabiyè en poche se construit à découvert. Le plus grand manque, c'est l'audio : aucun enregistrement n'existe encore, et il faudra une voix kabiyè, pas un synthétiseur.",
    viewGithub: "GitHub",
    joinUs: "Enregistrer avec nous",
    readyToStart: "L'application",
    downloadNow: "Bientôt sur iPhone et Android.",
    statEntries: "entrées du dictionnaire",
    statLanguages: "langues — kabiyè, français, anglais",
    statLetters: "lettres, dont 8 absentes du français",
    statPrice: "pour toujours — sans abonnement, sans publicité",
    padPlaceholder: "Touchez une lettre pour l'écrire ici",
    padDelete: "Supprimer",
    padClear: "Effacer",
    padCopy: "Copier",
    padCopied: "Copié",
    padCopyFailed:
      "Copie impossible — sélectionnez le texte et copiez-le vous-même.",
    navMenu: "Menu",
    navAlphabet: "Alphabet",
    navLessons: "Leçons",
    navContribute: "Contribuer",
    audienceTitle: "À qui s'adresse-t-elle",
    audienceLead: "Trois façons d'arriver au même mot.",
    audienceSpeaker: "Je le parle. Je veux l'écrire.",
    audienceSpeakerBody:
      "Le parcours commence par l'alphabet et l'orthographe — ɩ face à i, ʋ face à u. Le dictionnaire fait office de correcteur.",
    audienceHeritage: "J'ai grandi en l'entendant.",
    audienceHeritageBody:
      "Les mots à moitié connus, rendus entiers. De courtes leçons privées, chacune se terminant par les mots rencontrés, gardés dans votre liste.",
    audienceNew: "Je le découvre.",
    audienceNewBody:
      "D'abord les salutations et les mots de tous les jours — du kabiyè utile pour vivre et travailler dans la région de la Kara.",
    howBody:
      "Chaque leçon enseigne une poignée de mots. Chacun est montré et expliqué lettre par lettre, puis vous l'essayez dans une courte activité. Les erreurs reviennent à la fin. Il n'y a pas de score — seulement les mots que vous avez pratiqués, chacun renvoyant à son entrée du dictionnaire.",
    howProvenance:
      "Les mots et les exemples sont vérifiés dans les sources du dictionnaire. Là où nous n'avons pas d'enregistrement, vous n'entendez rien — une mauvaise voix enseigne un mauvais mot.",
    shotTeach: "Apprendre — le mot, lettre par lettre",
    shotSpell: "L'écrire — sur le clavier kabiyè",
    contributeRoles: [
      {
        title: "Locuteurs",
        body: "Prêtez votre voix aux mots et aux phrases des leçons.",
      },
      {
        title: "Enseignants",
        body: "Relisez les nouvelles leçons avant leur sortie et dites-nous où un apprenant trébucherait.",
      },
      {
        title: "Développeurs",
        body: "L'application est libre. Prenez un ticket, ou apportez le vôtre.",
      },
      {
        title: "Tout le monde",
        body: (
          <>
            Un mot faux ou manquant ? Écrivez à{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className={inlineLink}>
              {CONTACT_EMAIL}
            </a>{" "}
            ou{" "}
            <a href={ISSUES_URL} target="_blank" rel="noreferrer" className={inlineLink}>
              ouvrez un ticket sur GitHub
            </a>
            .
          </>
        ),
      },
    ],
    footerTagline: "sɔɔlɩm — l'amour.",
    footerProject: "Le projet",
    footerLinks: [
      { label: "Alphabet", href: "#alphabet" },
      { label: "Leçons", href: "#lessons" },
      { label: "Contribuer", href: "#contribute" },
    ],
    footerMore: "Plus",
    footerMoreLinks: [
      { label: "GitHub", href: "https://github.com/kabiye-lang/kabiye-en-poche" },
    ],
  },
};

/** The 32 Kabiyè letters, in the order the alphabet teaches them. */
const ALPHABET = [
  "a", "aɣ", "b", "c", "d", "ɖ", "e", "eɣ", "ɛ", "ɛɣ", "f", "g", "gb", "ɣ", "h", "i",
  "iɣ", "ɩ", "ɩɣ", "j", "k", "kp", "l", "m", "n", "ñ", "ŋ", "o", "ɔ", "p", "r", "s",
];

/** The eight a French keyboard cannot reach. These are the laterite tiles. */
const KABIYE_ONLY = "ɖɛɣɩŋɔʋñ";

export default function Home() {
  const [lang, setLang] = useState<"en" | "fr">("en");
  const [pad, setPad] = useState("");
  const padTextRef = useRef<HTMLDivElement>(null);
  const { status: copyStatus, copy, reset: resetCopyStatus } = useCopyText();

  useEffect(() => {
    const detectLanguage = () => {
      const browserLang = navigator.language.split("-")[0];
      return browserLang === "fr" ? "fr" : "en";
    };
    setLang(detectLanguage());
  }, []);

  // On a phone the pad shows two lines at most: keep the letter just written in view.
  useEffect(() => {
    padTextRef.current?.scrollTo({ top: padTextRef.current.scrollHeight });
  }, [pad]);

  const toggleLanguage = () => {
    setLang((prevLang) => (prevLang === "en" ? "fr" : "en"));
  };

  const updatePad = (updater: (value: string) => string) => {
    resetCopyStatus();
    setPad(updater);
  };

  const writeLetter = (event: MouseEvent<HTMLButtonElement>, letter: string) => {
    updatePad((value) => value + letter);
    // The pad now covers the bottom of a phone screen: bring the tile above it if needed.
    if (!window.matchMedia("(min-width: 48rem)").matches) {
      event.currentTarget.scrollIntoView({ block: "nearest" });
    }
  };

  const t = translations[lang];
  const navLinks = [
    { href: "#alphabet", label: t.navAlphabet },
    { href: "#lessons", label: t.navLessons },
    { href: "#contribute", label: t.navContribute },
  ];
  const copyLabels = { copy: t.padCopy, copied: t.padCopied, failed: t.padCopyFailed };

  return (
    <div className="mx-auto">
      {/* Sticky rather than floating: the old EN|FR button hovered over the hero with
          nothing around it, and the direction asks for a nav that names the four things
          the site is about. Anchors, because this is one page. */}
      <nav className="border-line bg-paper/90 sticky top-0 z-50 border-b backdrop-blur">
        <div className="mx-auto flex max-w-[1200px] items-center gap-[12px] px-[32px] py-[16px] md:gap-6">
          <a href="#top" aria-label={t.title} className="min-w-0">
            <Lockup className="h-8 w-auto max-w-full" decorative />
          </a>
          <div className="hidden flex-1 items-center gap-6 md:flex">
            {navLinks.map(({ href, label }) => (
              <a key={href} href={href} className="text-ink-quiet hover:text-ink text-[0.9375rem]">
                {label}
              </a>
            ))}
          </div>
          <button
            type="button"
            onClick={toggleLanguage}
            className="border-ink text-ink ml-auto min-h-11 rounded-full border-[1.5px] px-[16px] py-2 text-[0.875rem] font-semibold md:ml-0"
            aria-label={lang === "en" ? "Switch to French" : "Switch to English"}
          >
            {lang === "en" ? "FR" : "EN"}
          </button>
          <a
            href="#get-the-app"
            className="bg-ink hidden rounded-full px-5 py-2 text-[0.875rem] font-semibold text-white sm:inline-flex"
          >
            {t.readyToStart}
          </a>
          <MobileMenu
            label={t.navMenu}
            links={[...navLinks, { href: "#get-the-app", label: t.readyToStart }]}
          />
        </div>
      </nav>

      {/* Paper, not a photograph. The previous hero was an AI-generated image with a
          black scrim over it and white text on top -- its own alt text said so. Laterite
          has no illustration and no AI imagery: the hero is the letterform. */}
      <header id="top" className="bg-paper px-[32px] pt-20 pb-20">
        <div className="mx-auto grid max-w-[1200px] items-center gap-12 md:grid-cols-[1.1fr_0.9fr]">
          <div>
            <motion.p
              className="text-laterite-text text-[0.8125rem] font-semibold uppercase tracking-[0.1em]"
              {...fadeIn}
            >
              {t.subtitle}
            </motion.p>
            <motion.h1
              className="text-ink mt-4 font-semibold leading-[0.98] tracking-[-0.03em]"
              style={{ fontSize: "min(clamp(2.75rem, 6vw, 5.25rem), 15vw)" }}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.1, ease: [0.2, 0.7, 0.2, 1] }}
            >
              {t.heroLead}{" "}
              <span className="kbp text-laterite">{t.heroWord}</span>
            </motion.h1>
            <motion.p
              className="text-ink-quiet mt-6 max-w-[46ch] text-[1.0625rem] leading-[1.5]"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.22, ease: [0.2, 0.7, 0.2, 1] }}
            >
              {t.heroBody}
            </motion.p>
            <motion.div
              className="mt-8"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.34, ease: [0.2, 0.7, 0.2, 1] }}
            >
              <p className="text-ink text-[1.0625rem]">{t.comingSoon}</p>
              <a
                href={`mailto:${CONTACT_EMAIL}?subject=Kabiy%C3%A8%20en%20Poche`}
                className="mt-2 inline-flex min-h-11 items-center underline underline-offset-4"
              >
                {t.notifyMe}
              </a>
              <ContactEmail labels={copyLabels} className="mt-1" />
            </motion.div>
          </div>

          <motion.div
            className="text-center"
            initial={{ opacity: 0, y: 40, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 1.1, delay: 0.15, ease: [0.2, 0.7, 0.2, 1] }}
          >
            {/* line-height 0.85 makes the box shorter than the glyph, so ɖ's descender
                runs into whatever follows. The padding buys back the overhang. */}
            <div
              className="kbp text-laterite overflow-hidden font-bold leading-[0.85] tracking-[-0.04em]"
              style={{ fontSize: "min(clamp(10rem, 20vw, 21.25rem), 50vw)", paddingBottom: "0.22em" }}
            >
              Ɖɖ
            </div>
            <p className="text-ink-quiet mx-auto mt-6 max-w-[34ch] text-[0.875rem] leading-[1.4]">
              {t.glyphCaption}
            </p>
          </motion.div>
        </div>
      </header>

      {/* Four numbers, all of them checkable. The dictionary count is the one no
          neighbouring product can copy; "0 € forever" is a commitment, not a promise
          about a trial. */}
      <section className="bg-ink px-[32px] py-14">
        <div className="mx-auto grid max-w-[1200px] gap-8 [grid-template-columns:repeat(auto-fit,minmax(min(11.25rem,100%),1fr))]">
          {[
            { n: "9,738", label: t.statEntries },
            { n: "3", label: t.statLanguages },
            { n: "32", label: t.statLetters },
            { n: "0 €", label: t.statPrice },
          ].map((stat) => (
            <div key={stat.label}>
              <div className="text-paper text-[2.75rem] font-semibold leading-[1.0]">{stat.n}</div>
              <div className="text-paper/70 mt-2 text-[0.9375rem] leading-[1.35]">{stat.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* The alphabet, playable. Tapping a tile appends the letter to the pad, so a
          visitor can produce a Kabiyè letter before installing anything -- which is the
          single most convincing thing this site can do. */}
      <section id="alphabet" className="bg-paper px-[32px] py-20">
        <div className="mx-auto max-w-[1200px]">
          <h2
            className="text-ink font-semibold leading-[1.02] tracking-[-0.02em]"
            style={{ fontSize: "min(clamp(2rem, 4vw, 3.25rem), 13vw)" }}
          >
            {t.alphabetTitle}
          </h2>
          <div className="mt-10 grid gap-2 [grid-template-columns:repeat(auto-fill,minmax(88px,1fr))]">
            {ALPHABET.map((letter) => {
              const special = KABIYE_ONLY.includes(letter);
              return (
                <button
                  key={letter}
                  onClick={(event) => writeLetter(event, letter)}
                  aria-label={letter}
                  className={
                    special
                      ? "kbp bg-laterite focus-visible:ring-ink aspect-square rounded-xl max-md:scroll-mb-48 max-md:max-[359px]:scroll-mb-56 text-[1.875rem] font-bold text-white transition-transform hover:-translate-y-[3px] focus-visible:ring-2 focus-visible:ring-offset-2 active:scale-[0.94]"
                      : "kbp bg-leaf border-line text-ink focus-visible:ring-ink aspect-square rounded-xl max-md:scroll-mb-48 max-md:max-[359px]:scroll-mb-56 border text-[1.875rem] font-bold transition-transform hover:-translate-y-[3px] focus-visible:ring-2 focus-visible:ring-offset-2 active:scale-[0.94]"
                  }
                >
                  {letter}
                </button>
              );
            })}
          </div>

          {/* On a phone the letters fill the screen, so a pad that holds text stays at the
              bottom of it. The tiles have a scroll margin of its height, buttons on two
              lines included (French at 320 px), so the focus is never behind it. */}
          <div
            className={`border-ink bg-paper mt-8 rounded-[14px] border-[1.5px] p-5 max-md:p-[12px] ${pad ? "max-md:sticky max-md:bottom-0" : ""}`}
          >
            <div
              ref={padTextRef}
              className={`kbp text-ink min-h-[44px] break-words text-[1.75rem] max-md:min-h-[3.25rem] ${pad ? "max-md:max-h-[min(5.25rem,18dvh)] max-md:overflow-y-auto" : ""}`}
              aria-live="polite"
            >
              {pad || <span className="text-ink-quiet text-[1.0625rem]">{t.padPlaceholder}</span>}
            </div>
            <div className="mt-4 flex flex-wrap gap-3 max-md:mt-2 max-md:gap-[8px]">
              <button
                onClick={() => updatePad((value) => [...value].slice(0, -1).join(""))}
                className="border-ink text-ink focus-visible:ring-ink rounded-full border-[1.5px] px-[20px] py-[8px] max-md:px-[12px] text-[0.9375rem] font-semibold focus-visible:ring-2 focus-visible:ring-offset-2"
              >
                {t.padDelete}
              </button>
              <button
                onClick={() => updatePad(() => "")}
                className="border-ink text-ink focus-visible:ring-ink rounded-full border-[1.5px] px-[20px] py-[8px] max-md:px-[12px] text-[0.9375rem] font-semibold focus-visible:ring-2 focus-visible:ring-offset-2"
              >
                {t.padClear}
              </button>
              <button
                onClick={() => pad && copy(pad)}
                className="bg-ink text-paper focus-visible:ring-ink rounded-full px-[20px] py-[8px] max-md:px-[12px] text-[0.9375rem] font-semibold focus-visible:ring-2 focus-visible:ring-offset-2"
              >
                {copyStatus === "copied" ? t.padCopied : t.padCopy}
              </button>
            </div>
            <p
              role="status"
              aria-live="polite"
              className="text-ink-quiet mt-3 text-[0.875rem]"
            >
              {copyStatus === "copied"
                ? t.padCopied
                : copyStatus === "failed"
                  ? t.padCopyFailed
                  : ""}
            </p>
          </div>
        </div>
      </section>

      {/* The same three audiences onboarding asks about, so the site and the app agree
          about who this is for. Each card is headed by a letter from that audience's
          first lesson. */}
      <section id="audience" className="bg-paper px-[32px] pb-20">
        <div className="mx-auto max-w-[1200px]">
          <h2
            className="text-ink font-semibold leading-[1.02] tracking-[-0.02em]"
            style={{ fontSize: "min(clamp(2rem, 4vw, 3.25rem), 13vw)" }}
          >
            {t.audienceTitle}
          </h2>
          <p className="text-ink-quiet mt-3 text-[1.125rem]">{t.audienceLead}</p>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {[
              {
                glyph: "ɩ",
                title: t.audienceSpeaker,
                body: t.audienceSpeakerBody,
                ink: false,
              },
              {
                glyph: "Ɛ",
                title: t.audienceHeritage,
                body: t.audienceHeritageBody,
                ink: true,
              },
              {
                glyph: "Ŋ",
                title: t.audienceNew,
                body: t.audienceNewBody,
                ink: false,
              },
            ].map((card) => (
              <div
                key={card.title}
                className={
                  card.ink
                    ? "bg-ink rounded-[18px] px-[28px] py-7"
                    : "border-ink rounded-[18px] border-[1.5px] px-[28px] py-7"
                }
              >
                <div
                  className={
                    card.ink
                      ? "kbp text-paper/60 text-[3.5rem] font-bold leading-[1]"
                      : "kbp text-laterite text-[3.5rem] font-bold leading-[1]"
                  }
                >
                  {card.glyph}
                </div>
                <p
                  className={
                    card.ink
                      ? "text-paper mt-5 text-[1.25rem] leading-[1.3]"
                      : "text-ink mt-5 text-[1.25rem] leading-[1.3]"
                  }
                >
                  {card.title}
                </p>
                <p
                  className={
                    card.ink
                      ? "text-paper/70 mt-3 text-[0.9375rem] leading-[1.5]"
                      : "text-ink-quiet mt-3 text-[0.9375rem] leading-[1.5]"
                  }
                >
                  {card.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How a lesson works. The two shots are the app's own Teach and Spell steps —
          the provenance note under them is the project's first principle, so it is on
          the page rather than only in the repo. */}
      <section id="lessons" className="bg-paper-recessed px-[32px] py-20">
        <div className="mx-auto grid max-w-[1200px] items-center gap-12 md:grid-cols-2">
          <div>
            <h2
              className="text-ink font-semibold leading-[1.02] tracking-[-0.02em]"
              style={{ fontSize: "min(clamp(2rem, 4vw, 3.25rem), 13vw)" }}
            >
              {t.sampleLesson}
            </h2>
            <p className="text-ink mt-4 text-[1.375rem] leading-[1.3]">
              {t.sampleLessonLead}
            </p>
            <p className="text-ink-quiet mt-5 text-[1.0625rem] leading-[1.6]">
              {t.howBody}
            </p>
            <p className="border-line text-ink-quiet mt-6 border-l-[3px] pl-4 text-[0.9375rem] leading-[1.6]">
              {t.howProvenance}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-5">
            {[
              { src: "/app-teach.png", caption: t.shotTeach },
              { src: "/app-spell.png", caption: t.shotSpell },
            ].map((shot) => (
              <figure key={shot.src}>
                <img
                  src={shot.src}
                  alt={shot.caption}
                  className="border-line w-full rounded-[22px] border"
                />
                <figcaption className="text-ink-quiet mt-3 text-[0.8125rem] leading-[1.4]">
                  {shot.caption}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <motion.section
        className="bg-white px-[16px]"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        transition={{ duration: 0.8 }}
        viewport={{ once: true }}
      >
        <div className="container mx-auto grid md:grid-cols-2 gap-12 items-center py-16">
          <div>
            <h2 className="text-[length:min(1.875rem,13vw)]/[1.2] font-bold mb-4 text-ink">
              {t.discoverTitle}
            </h2>
            <p className="text-lg text-ink-quiet mb-6">{t.discoverText}</p>
            <ul className="space-y-4">
              {t.features.map((item, index) => (
                <motion.li
                  key={index}
                  className="flex items-start"
                  initial={{ opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  viewport={{ once: true }}
                >
                  <span className="text-laterite-text mr-2">✓</span>
                  <span>{item}</span>
                </motion.li>
              ))}
            </ul>
          </div>

          <motion.div
            className="border-line relative h-80 overflow-hidden rounded-[18px] border"
            whileHover={{ scale: 1.05 }}
            transition={{ type: "spring", stiffness: 300 }}
          >
            <img
              src="/1024px-Togo_Taberma_house_02.jpg"
              alt="Beautiful landscape of Togo"
              title="Erik Kristensen, CC BY 2.0 &lt;https://creativecommons.org/licenses/by/2.0&gt;, via Wikimedia Commons"
              className="w-full h-full object-cover"
            />
          </motion.div>
        </div>
      </motion.section>
      {/* Contribute. Laterite ground — the one place the accent carries a whole
          section, and the only ask on the page. */}
      <section id="contribute" className="bg-laterite px-[32px] py-20 text-white">
        <div className="mx-auto grid max-w-[1200px] gap-12 md:grid-cols-2">
          <div>
            <p className="text-[0.8125rem] font-semibold tracking-[0.14em] text-white uppercase">
              {t.communityLabel}
            </p>
            <h2
              className="mt-4 font-semibold leading-[1.02] tracking-[-0.02em]"
              style={{ fontSize: "min(clamp(2rem, 4vw, 3.25rem), 13vw)" }}
            >
              {t.joinCommunity}
            </h2>
            <p className="mt-5 max-w-[46ch] text-[1.0625rem] leading-[1.6] text-white">
              {t.communityText}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href={`mailto:${CONTACT_EMAIL}?subject=Record%20with%20us`}
                className="bg-ink rounded-full px-[24px] py-3 text-[1rem] font-semibold text-white"
              >
                {t.joinUs}
              </a>
              <a
                href="https://github.com/kabiye-lang/kabiye-en-poche"
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 rounded-full border-[1.5px] border-white/70 px-[24px] py-3 text-[1rem] font-semibold"
              >
                <GithubLogo weight="bold" /> {t.viewGithub}
              </a>
            </div>
            <ContactEmail labels={copyLabels} className="mt-5" />
          </div>
          <ul className="divide-y divide-white/25 border-y border-white/25">
            {t.contributeRoles.map((role) => (
              <li key={role.title} className="py-5">
                <p className="text-[1.125rem] font-semibold">{role.title}</p>
                <p className="mt-1 text-[0.9375rem] leading-[1.5] text-white">
                  {role.body}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <footer id="get-the-app" className="bg-ink text-paper px-[32px] py-16">
        <div className="mx-auto max-w-[1200px]">
          <div className="grid gap-10 md:grid-cols-[2fr_1fr_1fr]">
            <div>
              <p className="text-[1.375rem] font-semibold">{t.title}</p>
              <p className="kbp text-paper/60 mt-2 text-[1.125rem]">
                {t.footerTagline}
              </p>
              <p className="text-paper mt-6 text-[1.0625rem]">{t.comingSoon}</p>
              <a
                href={`mailto:${CONTACT_EMAIL}?subject=Kabiy%C3%A8%20en%20Poche`}
                className="text-paper mt-2 inline-flex min-h-11 items-center underline underline-offset-4"
              >
                {t.notifyMe}
              </a>
              <ContactEmail labels={copyLabels} className="mt-1" />
            </div>
            {[
              { heading: t.footerProject, links: t.footerLinks },
              { heading: t.footerMore, links: t.footerMoreLinks },
            ].map((column) => (
              <div key={column.heading}>
                <p className="text-paper/60 text-[0.8125rem] font-semibold tracking-[0.14em] uppercase">
                  {column.heading}
                </p>
                <ul className="mt-4 space-y-2">
                  {column.links.map((link) => (
                    <li key={link.label}>
                      <a
                        href={link.href}
                        {...(link.href.startsWith("http")
                          ? { target: "_blank", rel: "noreferrer" }
                          : {})}
                        className="text-paper/85 text-[0.9375rem]"
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="text-paper/55 mt-12 border-t border-white/15 pt-8 text-[0.875rem]">
            {t.downloadNow}
          </p>
        </div>
      </footer>
    </div>
  );
}
