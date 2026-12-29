# Roadmap — round 4 (from 2026-12-29)

Gaia DR4 landed on 2 Dec 2026. This round folds it in, gives the stars that
make up the figures something to say about themselves, adds pictures, and
fixes how the sky moves under your hands. A research thread asks whether
Indian astrologers could use the map.

## Decisions already made

- **Extent 1,000 pc** (was 3,000). One constant: `CATALOGUE_RADIUS_PC`.
- **Gaia DR4, G < 14**: upgrade AT-HYG's Gaia-sourced stars to DR4 astrometry
  (Hipparcos-sourced stars keep AT-HYG's choice) and add a deep field of
  DR4-only stars. Wait for AT-HYG's own DR4 build for names, cross-ids and
  everything else.
- **Everything shipped stays committed to git**, deep field and images
  included. Every file stays under 50 MB (tested).
- **Images: committed, not fetched live, and only openly licensed ones.**
  Every OpenNGC object brighter than magnitude 10 (559 with the Messier
  list), with curated CC BY 4.0 ESA/Hubble and ESA/Webb photos of the
  showpieces. Survey cutouts (Mellinger, DSS2) were dropped 2026-12-29 as
  unlicensed (Shaunak: option B); fields are drawn as star charts and link to
  Aladin Lite for a survey view. The cutout code and images survive on the
  local, unpushed branch `survey-images`, should a licence turn up.

## 1. Gaia DR4 — in progress

- [x] Re-scope to 1,000 pc
- [x] `fetch-gaia-dr4.ts`: 768 HEALPix chunks, resumable, optional login
- [x] Build: DR4 astrometry upgrade, photometric fit on the overlap,
      positional de-duplication, deep field in parts
- [x] Run the build, read the report, screenshot, tune faint-field intensity
- [ ] Confirm the DR4-specific credit line before the next push

## 2. Constellation-star metadata

For the 1,718 stars every culture's figures use (all live in t0):

- [x] **Colour label** from B-V / spectral type already in t0 (no download)
- [x] **Planets**: NASA Exoplanet Archive (confirmed, by HIP / Gaia id) and
      Gaia DR4 exoplanet candidates (labelled "candidate")
- [x] **Binary / multiple**: Hipparcos multiplicity flags and Gaia DR4
      non-single-star orbits; WDS / SIMBAD when CDS is reachable again (both
      down 2026-12-29)
- [x] **Variable**: Gaia DR4 / Hipparcos variability
- [x] Show it on the star card

## 3. Images

- [x] Frame each constellation field on its figure's stars; drawn as a star
      chart (survey cutouts dropped, see below)
- [x] OpenNGC objects < mag 10, tagged with their constellation
- [x] Replace ~20 showpieces (M42, M31, …) with curated CC BY 4.0 images
- [x] Image widget: constellation field plus the deep-sky objects inside it
- [x] **Mellinger and DSS2 terms.** Checked 2026-12-29: neither publishes a
      reuse licence (Mellinger: "Credit & Copyright: Axel Mellinger"; DSS2
      plates © Caltech / AURA, distributed by agreement). Decided: ship
      without them; ESA/Hubble and ESA/Webb images are CC BY 4.0.
- [x] **JWST** (asked 2026-12-29): curated ESA/Webb images (CC BY 4.0) for
      showpieces Webb has imaged, shown beside or instead of Hubble's; and
      per-object JWST observation metadata from STScI MAST (has Webb looked
      at it, when, with which instruments, link to the archive)
- [ ] Later: pin nebulae within 1 kpc at their real distance in 3D (galaxies
      cannot be — they are millions of parsecs away)

## 4. Moving around the sky

Picked by Shaunak 2026-12-29: trackpad swipe and deeper zoom.

- [x] **Trackpad**: two-finger swipe turns / pans the view; pinch
      (`ctrlKey` wheel) zooms. Today any two-finger swipe zooms and
      horizontal swipes do nothing. Mouse wheel must keep zooming.
- [x] **Deeper zoom** in Earth view: `MIN_FOV` is 12°; take it to ~0.5° so a
      region can be studied alongside the image widget. Check star sizing and
      label density hold up at narrow fields.
- Not picked: drag momentum, touch / mobile.

## 5. Indian astrology (Jyotish) — research first

- [x] Research how Jyotish practitioners use the sky: sidereal zodiac and
      ayanamsa, rashis, the 27 nakshatras and padas, grahas including Rahu /
      Ketu, chart styles, panchang, muhurta, and which software they use
      today. Write it up in `docs/research/jyotish.md` with candidate modules.
- [x] Shaunak picks modules before anything is built. Picked 2026-12-29, in
      order:
- [ ] (1) Sidereal zodiac overlay: rashis and nakshatras on the real sky
      under a chosen ayanamsa
- [ ] (2) Grahas on the sky for any date and place, using `astronomy-engine`
- [ ] (3) Precession explainer on the time scrubber

The app's stance stays what it has always been: it shows where things are and
how each culture divided the sky. It computes positions; it does not make
predictions.
