# November NYC Manual Verification

Use `/trips/new?mode=demo&demo=november`. Run the checks at a desktop width and a phone-width viewport. The demo must remain a guest-only local workflow until Save is deliberately chosen.

## Desktop

1. Open the November NYC demo and confirm Nov 11-18, 2026, The Capital Hotel, MoMA, and Central Park.
2. Confirm the editorial 38/62 planner layout, sticky day rails, 60/40 POI cards, procedural fallback image, Accordion summary, and empty-day drop zone.
3. Move a suggested or bucket-list POI to a day, between days, and from a day back to the bucket-list. Confirm an invalid drop changes nothing.
4. Open the map, select a marker, use zoom in, zoom out, and recenter, then open fullscreen. Confirm the marker selection and viewport remain coherent.
5. Confirm dark map tiles, custom pill markers, dark tile-failure messaging, and no default Leaflet zoom controls.

## Phone And Reduced Motion

1. Switch among Plan, Discover, and Map. Confirm there is no page-level horizontal overflow and the mobile navigation remains reachable.
2. Use the drag handle to move a POI and confirm the drop strips remain usable without blocking scrolling or card actions.
3. Inspect MoMA and Central Park cards, marker selection, map controls, and fullscreen at phone width.
4. Enable `prefers-reduced-motion: reduce`; entrance, hover, marker, and drag movement must become effectively static while all controls continue to work.
