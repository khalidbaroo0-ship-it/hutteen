# Hutteen ad (Remotion)

- `src/theme.ts` holds the colours, fonts, easing, brand facts (phone number) and the scene timeline.
- Each scene is its own file in `src/scenes/` (`S01Land.tsx` … `S10Outro.tsx`).
- The isometric house shared by scenes 1–3 and 7 and the thumbnail is in `src/components/House.tsx`.
- The map in scene 8 is drawn from real OpenStreetMap roads (`src/data/mapGeo.json`).
- Fonts (Cairo and Tajawal from Google Fonts) are self-hosted in `public/fonts`.

npm run studio                                    # live editor
npm run preview                                   # silent 540×960 preview
npm run render                                    # final 1080×1920 (after audio)
npx remotion still Thumbnail out/thumbnail.png
