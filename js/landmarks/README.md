# Landmark models

These modules draw real places by hand. `../city.js` keeps the list and builds them; `../places.js` owns the visitor-facing names, descriptions and locations. Geometry and collision/ground data must agree with `../world.js`.

| Place or area | Model files |
| --- | --- |
| Basilica and churchyard | `basilica.js`, `sights-patio.js` |
| Town square, Casa Comunidad, Rizal Park | `sights-lmtown.js`, `sights-lmtown2.js` |
| Bridges and old roads | `sights-lmbridges.js`, `sights-lmspans.js`, `sights-lmroads.js` (road decks in `../bridges.js`) |
| Chapels and cemetery | `sights-chapels.js` |
| Alitao River, esplanade and Calle Budin | `sights-river.js` |
| Resorts and recreational sites | `sights-lmresorts.js`, `sights-lmresorts2.js` |
| Town centre streets, shops and public buildings | `sights-k1.js`, `sights-k2.js`, `sights-k3.js`, `sights-regidor.js` |
| Public market and Primark | `sights-mk.js`, `sights-primark.js` |
| Poblacion west and east | `sights-p1.js`, `sights-p2.js` |
| Places visitors reported: substation, chapel at Calumpang, San Roque at Ilasan | `sights-ng.js` |
| Luis Palad High School | `sights-school.js` |
| Polito, Taaw and community hospital | `sights-po.js`, `sights-ta.js`, `sights-tchi.js` |

Some files export shared building and planting helpers. Keep imports explicit; the rendering modules currently share state and have circular imports, so preserve initialization order when moving code.
