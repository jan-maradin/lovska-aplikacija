# Podatki karte (LiDAR, ortofoto, gozd, plastnice)

Podlago karte za demo in aplikacijo (`demo/karta/`, `demo/podatki/`) izdelajo Python skripte v `priprava/` iz javnih podatkov GURS.
Aplikacija jih ne podvaja: vtičnik [`app/vite-karta.ts`](../app/vite-karta.ts) jih v razvoju streže na `/karta` in `/teren`, ob gradnji pa kopira v `dist/`.

## Prenos surovih podatkov

Surovi listi CLSS (DMR `.laz`, nDMP in POF `.tif`, ~3 GB) niso v repozitoriju. Seznam listov in postopek: [podatki-karte-prenos.md](podatki-karte-prenos.md). Datoteke gredo v `podatki/surovi/`.

## Ponovna izdelava

Potrebno: `pip install rasterio pyproj "laspy[lazrs]" scipy pillow`

```powershell
python priprava/obmocje.py
python priprava/relief.py
python priprava/ortofoto.py
python priprava/testni_podatki.py
python priprava/teren3d.py
python priprava/plastnice.py
python priprava/vegetacija.py
python priprava/karta.py
python priprava/plastnice_vektor.py
python priprava/ortofoto_detajl.py
```

| Skripta | Izdela |
|---|---|
| `karta.py` | karta 5×5 km po listih 1 km (`demo/karta/`); po njej vedno še naslednji dve |
| `plastnice_vektor.py` | plastnice kot vektorske črte (`demo/karta/plastnice_X_Y.js`), ostre pri vsaki povečavi |
| `ortofoto_detajl.py` | ortofoto 0,16 m za okolico pogona 2×2 km (`demo/karta/orto16_*.jpg`, `orto16.js`), prikaz od povečave 18 |
| `plastnice.py` | plastnice na 5 m, glavne na 25 m z višinami (`demo/slike/plastnice.png`) |
| `vegetacija.py` | sloj »Gozd« iz nDMP: odprto / podrast / gošča / srednji / visok gozd |
| `teren3d.py` | višinska mreža za 3D (demo `teren3d.js`, aplikacija `demo/podatki/teren_sirse.*`) |
| `relief.py [A–G]` | varianta senčenja, privzeta F |
| `testni_podatki.py` | izmišljena stojišča, vlaka in pot gonjačev za demo |

**Po novi karti** v aplikaciji povečaj različico predpomnilnika kart (`karta-v1` → `karta-v2`), sicer telefoni obdržijo stare ploščice.

Vir podatkov: GURS, Ciklično lasersko skeniranje Slovenije (CLSS) 2023–2025, CC BY 4.0. Stojišča so izmišljena.
