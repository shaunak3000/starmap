# starmap

**[Live map →](https://shaunak3000.github.io/starmap/)**

A 3D map of every catalogued star within 1,000 parsecs of the Sun, set inside a
modelled Milky Way, built to make one thing obvious: **constellations are an
accident of where we happen to stand.**

From Earth, Orion is a hunter. Fly a few hundred light years sideways and it is
nothing at all — its stars turn out to be scattered from 26 to 1,977 light
years away, with no relationship to each other beyond sharing a line of sight.

![Orion, revealed side-on, with its members at true distances](docs/images/reveal.png)

First-time visitors get a **60-second guided tour** — the Earth sky, Orion's
figure, the same stars seen side-on as the hunter falls apart, then out to the
Galaxy. It autoplays once (never against `prefers-reduced-motion`), stops the
instant you touch anything, and hands over the exact view it was mid-shot on,
because its steps write to the same store the controls do. "Take the tour"
replays it.

## Jump straight in

Every view has a link, so these open exactly where they say — no clicking
around first:

- [**Orion, revealed side-on**](https://shaunak3000.github.io/starmap/#fig=Ori&cam=orbit,18.5,190.09,26.24,501.214,4.6154,0,60)
  — the hunter, seen from off Earth's line of sight
- [**Canis Major, alone**](https://shaunak3000.github.io/starmap/#fig=CMa&cam=orbit,-84.24,316.47,-144.85,931.032,4.9725,0,60&on=i)
  — Sirius at 9 light years, Aludra at 1,989
- [**The Chinese sky**](https://shaunak3000.github.io/starmap/#cul=chinese&cam=earth,0,0,0,0.02,3.1416,0,60)
  — the same stars, 309 figures instead of 88
- [**The Indian nakshatras**](https://shaunak3000.github.io/starmap/#cul=indian&cam=earth,0,0,0,0.02,3.1416,0,60)
  — the sky divided by the Moon's path rather than into pictures
- [**Our place in the Milky Way**](https://shaunak3000.github.io/starmap/#cam=orbit,-447.24,-7118.51,-3943.26,29999.975,1.7952,-0.4735,60&on=w)
  — the Sun on the Local Arm, 8.15 kpc out
- [**The sky the constellations assume**](https://shaunak3000.github.io/starmap/#fig=Ori&cam=orbit,18.5,190.09,26.24,501.226,4.6154,0,60&dep=0)
  — every star collapsed onto one shell
- [**The sky in 100,000 years**](https://shaunak3000.github.io/starmap/#yr=100000&cam=earth,0,0,0,0.02,3.1416,0,60)
  — proper motion applied; the figures have come apart
- [**Only the red giants**](https://shaunak3000.github.io/starmap/#cam=earth,0,0,0,0.02,3.1416,0,60&hr=0.9,2.5,-8,2)
  — a population picked off the HR diagram, and the sky turns gold

`npm run make:links` regenerates these by driving the real app and reading back
the hash it wrote, so none of them is a link nobody has opened.

## What it does

- **7.3M stars** inside 1,000 pc: AT-HYG v4's 1.9M (Hipparcos filling the
  bright end Gaia saturates on), upgraded to **Gaia DR4** astrometry, plus a
  5.5M-star DR4 deep field down to G 14, rendered as a GPU point cloud.
- **Four sky cultures** over the same stars — modern (88 figures), Chinese
  (309), Indian nakshatras (50) and Arabic al-Sufi (51) — joined to the
  catalogue by HIP number and drawn at their stars' true 3D positions. Swap
  culture and the sky reorganises completely: the figures are a cultural
  artefact, not a property of the sky.
- **Season and hemisphere** for every figure, derived from its own stars: the
  month it transits at local midnight, its transit altitude from mid-northern
  and mid-southern latitudes, and whether it is circumpolar or never rises.
- **A Jyotish sister page** at [`/jyotish/`](https://shaunak3000.github.io/starmap/jyotish/):
  the real sky for a place and a moment, opening on the 27 nakshatras, with
  the sidereal zodiac (Lahiri or True Chitra) drawn over the stars, the nine
  grahas marked and tabulated (rashi, nakshatra, pada, retrograde, combust),
  and a precession explainer. One moment drives the horizon, the grahas and
  the stars. Pick the place by town name (its historical time zone comes
  with it, so a birth time is read as local clock time there) and the date
  and time, and the Chart sheet draws North and South Indian rashi charts
  (whole-sign houses from the Lagna), a positions table and a picture of the
  sky above that place, each downloadable as PNG or SVG, printable or
  savable as PDF, and shareable as a link. Positions only; it makes no
  predictions. Same codebase and data as the star map;
  `npm run check:jyotish` drives it in a browser.
- **Pick a figure and see it as we do.** Choosing one from the list turns
  Earth view to face it and zooms to frame it; "See it in 3D" then flies out
  side-on, where its stars' real depths pull it apart.
- **Three viewpoints.** Earth POV is a planetarium locked to the Sun, zooming
  to half a degree. Orbit circles any star or figure. Fly is free movement
  through the volume. On a trackpad, a two-finger swipe moves the sky and a
  pinch zooms.
- **A depth slider** that collapses every star onto a single shell — the sky the
  constellations implicitly assume — and expands it back to reality.
- **A modelled Milky Way** for galactic context, with our 1 kpc bubble of real
  data drawn to scale inside it.
- **An adaptive XYZ grid** that resnaps its spacing from parsecs to kiloparsecs
  as you zoom, and an isolate mode that strips the view to one figure.
- **Star inspection**: click any naked-eye or named star for distance,
  magnitudes, temperature, colour and spectral class — and, for the stars the
  figures are drawn with, companions (Hipparcos, Gaia DR4 orbits), variability
  and planets (NASA Exoplanet Archive; Gaia DR4 candidates marked as such).
- **The sky behind each figure.** Select a figure and a panel charts its patch
  of sky, with every galaxy, cluster and nebula in it brighter than magnitude
  10 (559 objects, plus the Milky Way core). Showpieces open onto Hubble, Webb
  and Roman photos, each object
  says whether JWST has imaged it, and any of them opens in Aladin Lite for a
  survey photograph.
- **A time scrubber**, ±100,000 years. Every star carries its own space
  velocity, so winding the clock pulls the figures apart — a constellation is an
  accident of *when* you look as much as of where you stand.
- **A brushable HR diagram.** Drag a box around the giant branch or the main
  sequence and everything outside it dims in the sky, so a population picked out
  by physics can be seen in space.
- **A real horizon in Earth view.** The view is levelled against the horizon
  for your place and the current time (40°N and a time-zone guess until you
  set it, or ask the browser once), with the ground dimmed rather than hidden
  and the compass points marked. Orbit and Fly tumble freely, with no pole to
  stop at. Standing on the Sun and standing on Earth show the same stars, so
  Earth view stands exactly on the Sun and does not draw it.
- **An icon rail instead of sidebars.** View, Time, Layers, Figures, Display
  and About each open one drawer beside the rail; with none open the sky has
  the whole screen, which is what a small laptop needs. Esc or the icon again
  closes it, and the buttons are sized for a finger.
- **Shareable views** — the address bar tracks culture, figure, camera, layers,
  frame and epoch, so any view can be sent as a link and survives a refresh.

### The same stars, other people's sky

![The Chinese sky over the same stars](docs/images/culture-chinese.png)

Nothing about the stars changed — only who was looking. Where the Western set
draws a hunter, the Chinese set draws hundreds of small asterisms; the Indian
nakshatras divide the sky along the Moon's monthly path instead. Names are shown
in their own script with romanisation, and each figure carries the month it is
best seen and which hemisphere can see it.

### Selecting a population by physics

![The HR diagram with the giant branch brushed](docs/images/hr-diagram.png)

Colour index across, absolute magnitude up. The main sequence and the giant
branch separate on their own — nothing here is drawn, it is 120,000 real stars
plotted by two of their own measurements. Brushing the giants leaves only the
evolved stars lit, and the sky turns gold.

### Where we actually are

![The modelled Milky Way with the Sun on the Local Arm](docs/images/galaxy.png)

The Sun sits 8.15 kpc from the Galactic Centre, on the Local Arm, with Perseus
outside us and Sagittarius–Carina within. The small ringed circle is the edge of
the real catalogue — everything beyond it is model, and the app says so.

### One figure, alone

![Canis Major isolated, spanning 8.6 to 5,000 light years](docs/images/isolate.png)

Isolate mode drops everything except the selection. Canis Major runs from Sirius
at 8.6 light years to a member 5,000 light years out: **583× deep**, and utterly
meaningless as a shape from anywhere but here.

### The sky as we see it

Earth POV reproduces the real sky. Orion here matches any star chart —
Betelgeuse orange at the shoulder, the belt, Rigel at the foot.

![Orion from Earth](docs/images/earth.png)

### The sky the constellations assume

Pull the depth slider to zero and every star collapses onto one shell. Seen
from the Sun this is *indistinguishable* from the real sky — which is precisely
why the constellations survived for millennia. Seen from outside, it is a
hollow ball with us at the centre.

![Every star collapsed onto a celestial sphere](docs/images/sphere.png)

## Running it

```bash
npm install
npm run data     # downloads ~190 MB, packs the binary tiers (one time)
npm run dev
```

`npm run data` fetches AT-HYG and the four Stellarium sky cultures into `data/raw/`,
then writes binary tiers into `public/catalog/`. Both directories are
gitignored and fully reproducible.

```bash
npm test             # unit tests
npm run check:camera # drives real pointer/wheel input at a running dev server
npm run check:links  # proves a shared link restores the view it captured
npm run check:panels # drives real pointer, keyboard and touch input at the icon rail
npm run build        # production bundle
```

## Deploying

Pushing to `main` deploys to GitHub Pages via `.github/workflows/deploy.yml`:
test, build with `BASE_PATH=/starmap/` so assets resolve under the project-site
subpath, publish.

**The packed tiers in `public/catalog/` are committed**, so a deploy contacts no
third-party host. They are generated files, which normally argues for building
them in CI — but the upstream AT-HYG filename already changed once during this
project (v3.3 → v4.0, and that repo keeps "only 1 major set of data files"), and
a moving URL would silently break every future deploy. Committing buys
immunity to that — now ~73 MB of catalogue and ~7 MB of images, every file
under 50 MB (tested). Regenerating is a deliberate local step:

```bash
npm run data             # AT-HYG, Gaia DR4 (768 sky chunks, ~1 h), star extras; repack
npx tsx scripts/fetch-images.ts   # chart fields, curated images, JWST metadata (after data)
```

Only `data/raw/` (~750 MB of source downloads) stays gitignored. Gaia jobs run
anonymously, or logged in if `~/.gaia-credentials` holds `GAIA_USER` and
`GAIA_PASS`.

## How it is put together

**Data pipeline** (`scripts/`) — streams 2.5M catalogue rows, keeps the 1.9M
with usable distances inside 1000 pc, and packs them into three tiers by
magnitude so the app can show something immediately and stream the rest:

| tier | stars | precision | size | contents |
| --- | --- | --- | --- | --- |
| `t0.bin` | 8,217 | float32 | 0.3 MB | naked-eye and named, with metadata |
| `t1.bin` | 108,062 | float16 | 1.6 MB | down to magnitude 9 |
| `t2.bin` | 1,796,586 | float16 | 17.1 MB | the faint field, loaded on demand |
| `t3.0–2.bin` | 5,491,321 | float16 | 55 MB | Gaia DR4 deep field, loaded with t2 |

t0 and t1 also carry a space velocity per star, in a parallel block so the
interleaved record never widened. The faint field deliberately does not: an
individual haze star cannot be seen moving, and carrying it would have added
15 MB to the largest asset in the project.

Only `t0` is read by the CPU — picking, constellation geometry, search and the
star card all index into it, and it holds the stars you fly to and quote
distances for, so it stays full precision. The bulk tiers are never touched
outside the GPU, so they ship as half floats and upload as `HALF_FLOAT`
attributes; the shader is identical either way.

Half floats suit this data because their error is *relative*: Proxima lands
within 0.0006 pc, a star at the 1 kpc edge within about 0.5 pc — well inside the
parallax uncertainty out there. Fixed-point over the same range would put the
error budget in exactly the wrong place. There is also no per-star id array:
nothing read one, and for the faint field it was 9 MB of dead weight. Together
those took the catalogue from 58 MB to 25 MB.

Positions are recomputed from RA/Dec/distance rather than trusting the
catalogue's own cartesian columns; the two agree to 1.3e-4 pc across all 1.9M
stars, which is the pipeline's main correctness check.

Stars anchoring a constellation are kept even when they fall outside 1,000 pc —
otherwise Orion loses a shoulder. That guarantee applies to the **union** of all
four cultures' stars (1,718 of them), not just the Western set; adding three
cultures grew t0 by only 59 stars, because their figures are drawn from bright
stars that were already there.

**Why the cut is at 1 kpc.** Inside it, Gaia parallaxes are good enough that
each star's position means something on its own, and the volume is small enough
to fill densely rather than sparsely. Beyond it the catalogue thins fast — the
survey running out of precision, not the Galaxy ending:

| shell | stars |
| --- | --- |
| 0 – 1,000 pc | 1,885,860 |
| 1,000 – 2,000 pc | 515,921 |
| 2,000 – 3,000 pc | 96,537 |
| 3,000 – 5,000 pc | 28,557 |
| 8,000 – 10,000 pc | 631 |

That collapse is the survey running out of precision, not the Galaxy ending. At
the Galactic Centre's distance the catalogue holds a few hundred stars against a
few hundred billion real ones — which is exactly why galactic structure has to
be modelled rather than plotted.

**Gaia DR4** (`scripts/fetch-gaia-dr4.ts`, `scripts/gaia-dr4.ts`). The sky is
fetched as the 768 HEALPix level-3 pixels: Gaia encodes position in the top
bits of every `source_id`, so each pixel is one contiguous id range, which the
archive answers in seconds where a whole-table filter hits the anonymous 60 s
limit. The slice is parallax > 0.9 mas, parallax/error > 5, G < 14.

- **Parallaxes are zero-point corrected** (`parallax − tentative_parallax_bias`,
  per ESA's DR4 guidance; ~+0.067 mas for these stars). Uncorrected, DR4 put
  stars systematically ~3% too far at 1 kpc against AT-HYG; corrected, the
  signed median change is −0.9%, consistent with AT-HYG's DR3 distances
  carrying DR3's own uncorrected zero point.
- **Upgrade, not replace.** 1.67M AT-HYG stars whose distance came from Gaia
  take DR4 position, distance and velocity (DR4 radial velocity where it has
  one). Where AT-HYG chose Hipparcos (497 stars, mostly the brightest), that
  choice stands. Median distance change 1.3%; the biggest movers are binaries
  DR3 got wrong (ζ Aur 702 → 275 pc, μ¹ Sco 534 → 231 pc).
- **Deep field** (`t3.N.bin`, 5.5M stars in 25 MB parts) is every DR4 source
  AT-HYG does not carry. AT-HYG's DR3 ids match DR4 exactly for most stars; a
  positional + brightness check (3″ plus proper motion over the epoch gap,
  Δmag < 1) drops 81k that are the same star under a new id. V and B−V come
  from cubics in BP−RP **fitted on the 1.6M stars both catalogues share**
  (rms 0.16 and 0.13 mag), so new stars sit on AT-HYG's colour scale.
- The deep field loads with the faint-field toggle, each part its own draw
  call: one 7M-star buffer crashed the GPU process in testing. A vertex-shader
  cull of invisible sprites keeps 7M stars at 60 fps with the whole volume in
  view.

**Star extras** (`scripts/fetch-star-extras.ts`, `scripts/star-extras.ts`) —
for the 1,718 stars every culture's figures use: Hipparcos multiplicity and
variability flags, Gaia DR4 orbits and variability classes, NASA Exoplanet
Archive planets (matched by HIP, Gaia or HD) and Gaia DR4 planet candidates.
Every note keeps its source; the catalogues disagree and both can be right.

**Images** (`scripts/fetch-images.ts`) — each figure's field is framed on its
own stars and drawn in the browser as a chart; OpenNGC objects are sized from
the catalogue. Only openly licensed photos ship: curated ESA/Hubble and
ESA/Webb images whose codes were checked against their page titles. (Survey
cutouts were tried and dropped: neither Mellinger nor DSS2 publishes a reuse
licence.) Credits are read from the
image pages. JWST coverage per object comes from STScI MAST ObsCore (science
images only; guide-camera frames excluded).

**Galaxy model** (`src/lib/galaxy.ts`) — the spiral arms are not invented. They
are the log-periodic fit of Reid et al. (2019), derived from VLBI trigonometric
parallaxes of ~200 high-mass star-forming regions, evaluated as
`ln(R/R_kink) = -(β - β_kink) tan ψ` with the paper's per-arm pitch angles and
kinks. The disk haze, bar and radius rings are schematic. The whole layer is
styled as cold thin lines so it never reads as catalogue data.

**Rendering** (`src/scene/`) — one interleaved GPU buffer per tier, five floats
per star. Apparent-magnitude mode computes brightness per-vertex from the
camera's actual distance, so stars genuinely brighten as you approach. Sub-pixel
stars shed their surplus area into brightness instead of clamping to a uniform
speck, which is what keeps the faint majority from becoming grey haze.

**Camera** (`src/scene/CameraRig.tsx`) — all three modes are one
parameterisation, `position = target − dir(yaw, pitch) × distance`. Earth POV is
distance 0 at the Sun; fly is distance 0 with a movable target. Because the
modes differ only in which inputs are live, switching between them is
algebraically continuous. Dolly and travel interpolate in log space so one
wheel notch covers the same *ratio* of distance at 0.1 pc as at 30 kpc, and the
dolly is exactly reversible. Wheeling zooms toward the cursor rather than the
orbit centre; right- or shift-drag pans; Top / Edge-on / Reset jump to canonical
angles relative to whichever reference frame is active.

Rotation follows the universal convention that whatever you grab tracks your
mouse. The arithmetic differs by mode — orbit swings the camera *around* a
target, so moving it right pushes the scene left, while Earth POV pivots in
place and pulls the scene right — which is exactly the kind of sign that is easy
to get backwards in one mode and not notice.

`npm run check:camera` drives real pointer and wheel events at the running app
and asserts what the viewer sees move, since screenshots cannot show whether
navigation works. Orbit is checked on the camera's own displacement rather than
a marker: orbiting sweeps a point at target depth sideways whichever way you
drag, so a marker test passes just as happily with the sign inverted.

## Caveats worth knowing

- **Supergiant distances are soft.** Gaia's parallaxes degrade for the most
  luminous stars, which are exactly the ones anchoring famous figures. HIP 54463
  in Carina is catalogued here at 4,489 pc against a literature range of roughly
  1.5–2.9 kpc. The app shows what AT-HYG says rather than second-guessing it.
- **The catalogue is magnitude-limited.** At 1,000 pc only intrinsically bright
  stars appear, so the outer volume is genuinely sparser than reality.
- **The Galaxy layer is a model, not data.** Arm geometry comes from a published
  fit; the disk haze is a synthetic exponential disk standing in for a
  population the catalogue cannot see. Nothing in that layer is a measurement of
  an individual star.
- **Constellation figures are one culture's.** These are Stellarium's modern
  Western set. They are a convention, not data — which is the point.
- **The deep field's colours are transformed, not measured in V.** They are
  good to ~0.15 mag, plenty for tint, not for photometry.

## Sources

- [AT-HYG v4](https://codeberg.org/astronexus/athyg) — Astronomy Nexus, CC BY-SA.
  Merges Gaia DR3, Hipparcos, Tycho-2, Yale Bright Star and Gliese.
- [ESA Gaia DR3](https://www.cosmos.esa.int/gaia) — CC BY-SA 3.0 IGO.
- [ESA Gaia DR4](https://www.cosmos.esa.int/web/gaia/data-release-4) — astrometry,
  deep field, orbits, variability, planet candidates. Credit ESA/Gaia/DPAC.
- [Hipparcos](https://www.cosmos.esa.int/web/hipparcos) multiplicity and
  variability flags, via the Gaia archive.
- [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu/) confirmed planets.
- [OpenNGC](https://github.com/mattiaverga/OpenNGC) (v20231203, CC BY-SA 4.0) deep-sky objects.
- [ESA/Hubble](https://esahubble.org/) and [ESA/Webb](https://esawebb.org/) images, CC BY 4.0,
  per-image credits in `public/catalog/images.json`.
- [astronomy-engine](https://github.com/cosinekitty/astronomy) (MIT) for the grahas.
- [GeoNames](https://www.geonames.org/) (CC BY 4.0): towns of 15,000+ people with their time zones, for the place search (`npm run data:places`).
- [NASA Roman Space Telescope first images](https://science.nasa.gov/mission/roman-space-telescope/first-images)
  (7 Dec 2026): Orion, Carina, the LMC, Fornax A and the Milky Way core. NASA
  media, no US copyright; credit NASA, STScI, Caltech/IPAC.
- [STScI MAST](https://mast.stsci.edu/) JWST observation metadata.
- [Stellarium](https://github.com/Stellarium/stellarium) modern sky culture
  (pinned to v25.3) for the constellation figures.
- Reid et al. (2019), *Trigonometric Parallaxes of High-mass Star-forming
  Regions: Our View of the Milky Way*, ApJ 885, 131
  ([arXiv:1910.03357](https://arxiv.org/abs/1910.03357)) — spiral arm fit and
  R₀ = 8.15 kpc.
