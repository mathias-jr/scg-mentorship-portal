# SCG portal design rules

A polished, modern learning platform for HSE mentees. Home, Modules, Library and Sign-in share one system.

**Keep it as simple as Aspire.** No small label lines above headings (like "Month 2 of 3, 4 live sessions"), no "Current month" tags, no item counts and no tiny type labels. Each card has a heading, one or two lines of plain text and a clear button. A status badge appears only where it tells the mentee something (Attended, Left early, Next session, a course status).

## Type
- **Manrope 700–800** for page and card headings. Page headings are 38px on desktop and 30px on phones.
- **Inter** for everything else: body (16px), navigation, buttons, forms and status labels.
- Tabular numerals (`.num`) for dates, times, scores and attendance counts.
- Secondary text is `#555B6B` (about 7:1 on white). `#8A90A0` is for decoration only.

## Colour
| Role | Hex |
|---|---|
| SCG blue: primary actions, brand panels | `#0B2A9E` |
| Warm amber: the next session only | `#F39200`, background `#FFF6E6`, border `#F2C77A`, text `#874A00` |
| Done / attended / verified | `#17784A` on `#E8F5ED` |
| Missed / rejected | `#B42318` on `#FDEEEC` |
| Page background (soft off-white) | `#F7F6F3` |
| Cards | `#FFFFFF`, border `#E4E3DE`, a light shadow |
| Safety stripe (small accent only) | `#FFC20E` and `#16181D` |

The yellow-and-black stripe appears in three places only: the bottom of the sign-in panel, under the phone sign-in header, and along the bottom of the blue next-session card on Home.

## Shape and spacing
- Cards 14px radius, buttons and inputs 10px. Desktop content is up to 1200px wide.
- Buttons and inputs are at least 44px tall (48–52px for the main actions).
- Focus: a 3px blue outline (yellow on blue panels).

## Status
Every status has words and an icon, never colour alone: Attended ✓, Left early ✕, Next session ◷, Waiting ◷, Verified ✓, Needs attention ✕.

## Page rules
- **Home:** the next live session first, on a bold SCG-blue card: a big date, "Your next live session is in 3 days", the topic, date, Ghana time and session number, a white **Join on Zoom** button (the strongest on the page) and **View all sessions** second. Then one next task, then Your record in plain words ("5 of 10 required live sessions attended", "2 of 6 courses verified"), then announcements. On phones, in that order.
- **Modules:** the journey list on desktop, a compact module selector on tablets and phones. The current module has an orange dot in the journey and selector, with no extra tag. The next session has an amber background and a "Next session" label. Finished sessions show **Watch recording** and **Download slides** right under them. The portal remembers the last module you opened.
  - **The desktop journey stays in view.** It scrolls up with the page until it is 24px from the top of the window, then stays there while the sessions scroll (`position: sticky; top: 24px`).
- **Library:** filter by month, session and type, plus search. Each item shows a type icon, its title, the session topic and date, and a clear action.
- **Sign-in:** branded split layout on desktop. On phones, a compact brand header sits above the form.
  - **No scrolling on desktop.** Sign in, Create account and Forgot password fit in one screen. Use `min-height: 100dvh` (not a fixed height) with the form centred, and keep the brand panel's content inside the viewport. Never use `overflow: hidden` on the page: scrolling must still kick in when the phone keyboard opens, on small or zoomed screens, or when an error message makes the form taller.
