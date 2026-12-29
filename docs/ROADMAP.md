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
- **Images: committed, not fetched live.** Constellation fields from the
  Mellinger all-sky survey; every OpenNGC object brighter than magnitude 10
  (~527: 281 open clusters, 100 galaxies, 63 globulars, nebulae) as survey
  cutouts, with ~20 showpieces replaced by curated CC BY 4.0 observatory
  images (ESA/Hubble, NOIRLab).

## 1. Gaia DR4 — in progress

- [x] Re-scope to 1,000 pc
- [x] `fetch-gaia-dr4.ts`: 768 HEALPix chunks, resumable, optional login
- [x] Build: DR4 astrometry upgrade, photometric fit on the overlap,
      positional de-duplication, deep field in parts
- [ ] Run the build, read the report, screenshot, tune faint-field intensity
- [ ] Confirm the DR4-specific credit line before the next push

## 2. Constellation-star metadata

For the 1,718 stars every culture's figures use (all live in t0):

- [ ] **Colour label** from B-V / spectral type already in t0 (no download)
- [ ] **Planets**: NASA Exoplanet Archive (confirmed, by HIP / Gaia id) and
      Gaia DR4 exoplanet candidates (labelled "candidate")
- [ ] **Binary / multiple**: Hipparcos multiplicity flags and Gaia DR4
      non-single-star orbits; WDS / SIMBAD when CDS is reachable again (both
      down 2026-12-29)
- [ ] **Variable**: Gaia DR4 / Hipparcos variability
- [ ] Show it on the star card

## 3. Images

- [ ] Fetch constellation fields (Mellinger, via CDS hips2fits) framed on each
      figure
- [ ] Fetch OpenNGC objects < mag 10 (DSS2 / Pan-STARRS cutouts sized to the
      object), tagged with their constellation
- [ ] Replace ~20 showpieces (M42, M31, …) with curated CC BY 4.0 images
- [ ] Image widget: constellation field plus the deep-sky objects inside it
- [ ] **Confirm Mellinger and DSS2 terms before any push.** Checked
      2026-12-29: neither publishes a reuse licence (Mellinger: "Credit &
      Copyright: Axel Mellinger"; DSS2 plates © Caltech / AURA, distributed by
      agreement). Options: ask Mellinger / STScI, or swap to a survey with an
      open licence. ESA/Hubble and ESA/Webb images are CC BY 4.0 and fine.
- [ ] **JWST** (asked 2026-12-29): curated ESA/Webb images (CC BY 4.0) for
      showpieces Webb has imaged, shown beside or instead of Hubble's; and
      per-object JWST observation metadata from STScI MAST (has Webb looked
      at it, when, with which instruments, link to the archive)
- [ ] Later: pin nebulae within 1 kpc at their real distance in 3D (galaxies
      cannot be — they are millions of parsecs away)

## 4. Moving around the sky

Picked by Shaunak 2026-12-29: trackpad swipe and deeper zoom.

- [ ] **Trackpad**: two-finger swipe turns / pans the view; pinch
      (`ctrlKey` wheel) zooms. Today any two-finger swipe zooms and
      horizontal swipes do nothing. Mouse wheel must keep zooming.
- [ ] **Deeper zoom** in Earth view: `MIN_FOV` is 12°; take it to ~0.5° so a
      region can be studied alongside the image widget. Check star sizing and
      label density hold up at narrow fields.
- Not picked: drag momentum, touch / mobile.

## 5. Indian astrology (Jyotish) — research first

- [ ] Research how Jyotish practitioners use the sky: sidereal zodiac and
      ayanamsa, rashis, the 27 nakshatras and padas, grahas including Rahu /
      Ketu, chart styles, panchang, muhurta, and which software they use
      today. Write it up in `docs/research/jyotish.md` with candidate modules.
- [ ] Shaunak picks modules before anything is built.

The app's stance stays what it has always been: it shows where things are and
how each culture divided the sky. It computes positions; it does not make
predictions.
