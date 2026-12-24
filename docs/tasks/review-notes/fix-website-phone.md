# Review notes: fix/website-phone

Reviewer: the Claude `reviewer` agent, the same vendor as the author. Codex was at its limit until 27 Dec 2026, 07:15, and the lane rule skips OpenCode for a section that touches no access, money or stored data. Verdict on `56d871a`, 24 Dec 2026: SHIP, first round. No P0 or P1.

Open, from the reviewer:

- [P2] `website/src/pages/Home.tsx`: when the browser refuses the pad's Copy, the message makes the phone pad taller than the space the letters reserve for it (about 214 px against 192, calculated, not measured). A letter reached with Shift+Tab can sit about 20 px under the pad. At 200 % text the pad takes about 490 px of 667. It lasts until the next letter, Delete, Clear or Copy. Fix: a height limit on the whole pad, or the message inside its scrolling text area.
- [P2] `website/scripts/check-phone.mjs`: at 200 % text it does not look for cut text in the open menu or in a filled pad, and it never refuses the pad's Copy. So it does not see the finding above.
- [P3] `check-phone.mjs`: it runs with reduced motion only, so a fault of smooth scrolling would pass.
- [P3] `check-phone.mjs`: it reads the fonts of the lower-case letters only, the ones in the copy. The capitals in `kabiye-letters.css` were compared by reading.
- [P3] `website/src/components/contact-email.tsx`: on a phone 360 to 375 px wide, the button may drop to the next line while it says "Copied". Not measured.
- [P3] `Home.tsx`: from 640 to 767 px, "The app" is in the header and in the menu.

Open, from the build:

- On a phone held sideways (667 x 375 px) with 200 % text, the pad partly covers the focused letter. At 360 px wide with 150 % text, by 3 to 4 px.
- Safari, Firefox and real phones were not tested.
