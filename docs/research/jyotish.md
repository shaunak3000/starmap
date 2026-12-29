# Jyotish and the sky — research notes (2026-12-29)

How Indian astrologers (Jyotish practitioners) use the sky, what tools they use
today, and where starmap could genuinely help. Starmap's stance is unchanged:
it computes and shows positions; it makes no predictions.

## How Jyotish uses the sky

- **Sidereal, not tropical.** Western astrology's zodiac starts at the March
  equinox; Jyotish anchors it to the stars. The equinox slides backwards
  against the stars by ~1° every 72 years (precession), so the two zodiacs
  drift apart. The gap on a given date is the **ayanamsa** (~24° today).
- **Lahiri (Chitrapaksha) is the standard.** Adopted by India's Calendar
  Reform Committee in the 1950s, it puts **Spica (Chitra)** opposite the
  zodiac's start (0° Libra). Rivals exist (Raman, KP, "True Chitra", which
  pins Spica exactly) and differ by fractions of a degree up to ~1°.
- **Rashis and nakshatras are equal divisions.** 12 rashis of 30°, and 27
  nakshatras of 13°20′ along the sidereal ecliptic, each split into 4 padas
  (108 in all). A nakshatra is *named for* a star group, but its boundary is
  arithmetic, so the computed segment and the actual stars do not line up
  exactly. Each has a **yogatara** (junction star), and identifications
  differ between Surya Siddhanta and modern lists (Krittika = Alcyone in the
  Pleiades, Ashlesha = ε Hydrae, Mula = λ Sco are common ones).
- **The grahas** are the Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn,
  plus **Rahu and Ketu**, the Moon's orbital nodes (where eclipses happen).
  Practitioners care about each graha's rashi, nakshatra and pada, whether it
  is retrograde, and whether it is "combust" (lost in the Sun's glare).
- **Panchang**, the almanac, has five daily elements: **tithi** (each 12° of
  Moon-minus-Sun elongation; 30 per lunar month), **nakshatra** (the Moon's),
  **yoga** (sum of Sun and Moon sidereal longitudes in 27 parts),
  **karana** (half a tithi) and **vara** (weekday), reckoned from local
  sunrise.
- **Drik vs Vakya.** A long-running dispute: *Drik ganita* computes from
  modern, observation-matched astronomy; *Vakya* uses traditional verse
  tables. The Drik side's whole argument is that its positions agree with
  the real sky and with eclipses. A sky map is the natural referee.

## What they use today

Desktop suites do the computation and the reports: **Jagannatha Hora** (free,
Windows, deepest on calculation and dasha systems), **Parashara's Light**
(paid, Windows/Mac, client reports), **Kala**, **Shri Jyoti Star**. Web and
apps (**AstroSage**, **Prokerala**) handle quick charts and panchang. A 2025
study in the *International Journal of Jyotish Research* found accuracy
differences between them. None of them is a real sky view: they show charts
(the North Indian diamond or South Indian square), not where things actually
are among the stars.

**So starmap should not compete on charts, dashas or reports.** Its opening
is the thing those tools lack: the actual sky, in 3D and from Earth, with
the sidereal frame drawn on it.

## Candidate modules

| # | Module | What it shows | Needs |
|---|---|---|---|
| 1 | **Sidereal zodiac overlay** | Ecliptic band on the sky: 12 rashis, 27 nakshatras, 108 padas, under a chosen ayanamsa (Lahiri default; Raman, KP, True Chitra). Shows how the arithmetic segments sit against the nakshatra star figures we already draw. | Ecliptic geometry + ayanamsa formulas (small) |
| 2 | **Grahas on the sky** | Sun, Moon, planets, Rahu/Ketu for any date, time and place, in Earth view, each with sidereal longitude, rashi, nakshatra, pada, retrograde, combust. | An ephemeris library: `astronomy-engine` (MIT, pure JS, arcminute-level) is the obvious candidate. New dependency. |
| 3 | **Precession / ayanamsa explainer** | Wind the time scrubber: the equinox slides along the ecliptic, tropical and sidereal zodiacs coincide (~285 CE under Lahiri) and part. Fits the app's thesis ("an accident of *when* you look"). | Module 1 plus precession (small) |
| 4 | **Panchang for a date and place** | Tithi, nakshatra, yoga, karana, vara with end times, drawn as the Sun–Moon geometry on the sky. | Module 2 plus sunrise search |
| 5 | **Drik check** | For a date and place, the Moon among the nakshatra stars at sunrise, beside the panchang's claim: a visual referee for Drik vs Vakya. | Modules 2 and 4 |
| 6 | **Birth sky** | The real sky for a birth date, time and place, with a North or South Indian chart beside it and the Moon's nakshatra highlighted. | Modules 1, 2 and 4 |
| 7 | **Yogatara variants** | Toggle between Surya Siddhanta and modern junction-star identifications. | A sourced identification table. Current web sources are weak; needs a scholarly source first. |

**Recommendation:** 1 → 2 → 3 first. They are about the sky itself, which is
where starmap is strong and the existing tools are absent, and 3 extends the
time scrubber we already have. 4–6 follow once 2 exists. Leave dashas, match
making and interpretation to the dedicated software.

## Sources

- Ayanamsa — https://en.wikipedia.org/wiki/Ayan%C4%81%E1%B9%83%C5%9Ba
- Sidereal and tropical astrology — https://en.wikipedia.org/wiki/Sidereal_and_tropical_astrology
- Lahiri Ayanamsa — https://r-astro.com/blog/lahiri-ayanamsa
- Drigganita — https://en.wikipedia.org/wiki/Drigganita
- L. V. S. Mani, "Vakya" and "Drig-Ganita" — https://saptarishisastrology.com/vakya-and-drig-ganita-by-prof-l-v-s-mani/
- Drik vs Vakya — https://thirukanitham.com/drik-vs-vakya
- Panchang — https://www.wikipedia.com/wiki/Panchang
- Panchanga maths — https://7h3ram.github.io/posts/panchanga-math.html
- List of Nakshatras — https://en.wikipedia.org/wiki/List_of_Nakshatras
- Ashlesha — https://en.wikipedia.org/wiki/Ashlesha
- 27 Nakshatras and Yogataras — https://eternalraga.com/en/eternal-gyan/vedic-sciences/nakshatras-27-junction-stars
- Software comparison (vendor) — https://parasara.net/compare/best-vedic-astrology-software
- International Journal of Jyotish Research 2025; 10(1): 16–21 — https://www.jyotishajournal.com/pdf/2025/vol10issue1/PartA/10-1-2-926.pdf
