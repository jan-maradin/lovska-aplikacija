# Demo: reliefni pogled za skupni lov

Vizualni prototip za pogovor z lovci (glej `demo-lovska-aplikacija.md`). Načrt funkcionalnosti za organizacijo skupnih lovov je v `NACRT.md`.

## Platforma

Zdaj je to **spletna aplikacija** (HTML, Leaflet, Three.js), ker sva na začetku in je tako najhitreje. Ko bo potreben GPS v ozadju, Bluetooth do LoRa naprav in zanesljivo delovanje brez signala, bo sledila **nativna aplikacija** (Android, iOS). Spletni del ostane za pripravo lova na računalniku.

## Zagon

```powershell
python -m http.server 8765 --directory demo
```

Nato v brskalniku odpri http://localhost:8765. Dvoklik na `index.html` ne deluje, ker brskalnik iz `file://` ne naloži slik in podatkov.

**Na telefonu (isto Wi‑Fi omrežje):**

```powershell
python -m http.server 8765 --directory demo --bind 0.0.0.0
```

Na telefonu odpri `http://<IP računalnika>:8765`. IP izpiše ukaz `ipconfig` (vrstica IPv4). Če Windows vpraša za dovoljenje požarnega zidu, dovoli dostop za zasebno omrežje.

## Ponovna izdelava podatkov

Surovi listi CLSS (DMR `.laz`, POF `.tif`) so v `podatki/surovi/`.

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

- `karta.py` izdela karto 5×5 km po listih 1 km (`demo/karta/`). Ko ga poženeš, vedno nato zaženi še naslednja dva ukaza.
- `plastnice_vektor.py` izdela plastnice kot vektorske črte (`demo/karta/plastnice_X_Y.js`), ki so v 2D ostre pri vsaki povečavi.
- `ortofoto_detajl.py` izdela ortofoto v izvorni ločljivosti 0,16 m za okolico pogona 2×2 km (`demo/karta/orto16_*.jpg` in `orto16.js`). Prikaže se pri povečavi 18 ali več.

- `plastnice.py` izdela plastnice na 5 m, glavne na 25 m z oznakami višin (`demo/slike/plastnice.png`).
- `vegetacija.py` iz nDMP (`podatki/surovi/nDMP_*.tif`) izdela sloj »Gozd« z razredi odprto / podrast / gošča / srednji / visok gozd. Razvršča po okolici ~10 m, da robovi krošenj ne postanejo »gošča«.

- `teren3d.py` izdela višinsko mrežo (2 m) za 3D pogled. 3D se izriše s Three.js (`demo/teren3d.js`), ki se naloži šele ob kliku na »3D«. Po spremembi `teren3d.js` povečaj `?v=` pri uvozu v `index.html`, sicer brskalnik obdrži staro različico.

- `relief.py [A–G]` izdela drugo varianto senčenja. Privzeta je F.
- Stojišča, vlaka in pot gonjačev so v `priprava/testni_podatki.py`, podana v pikslih slike `demo/slike/relief.jpg`.

Potrebno: `pip install rasterio pyproj "laspy[lazrs]" scipy pillow`

Vir podatkov: GURS, Ciklično lasersko skeniranje Slovenije (CLSS) 2023–2025, CC BY 4.0. Stojišča so izmišljena.
