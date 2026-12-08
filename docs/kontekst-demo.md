# Demo: reliefni pogled za lovsko aplikacijo (skupni lov / pogon)

## Kontekst

Razmišljam o aplikaciji za lovce v Sloveniji, namenjeni **skupnim lovom in pogonom**. Sem lovec in iz prve roke vem, kje je problem:

- Med pogonom se lovci med seboj **kličemo (deremo)**, da vemo, kako daleč narazen ali kako blizu smo. Drugega orodja ni.
- Največji težavi sta: **kje sta moja soseda** in **kam moram hoditi** (do svojega stojišča).
- Na stojiščih **večinoma ni mobilnega signala.**
- Vedno več lovcev ima pametni telefon.

Obstoječe aplikacije (WeHunt, MyHunt, HuntersMapp ipd.) za pozicije v živo potrebujejo mobilne podatke in nimajo slovenskega jezika.

## Namen tega dema

Demo **ni** aplikacija. Je vizualni prototip, ki ga pokažem 5–10 lovcem, da preverim, ali jih detajlen reliefni pogled lovišča (iz slovenskih LiDAR podatkov) prepriča bolj kot navadna karta.

Ključno vprašanje za lovce: **»Bi zaradi takega pogleda začel uporabljati aplikacijo?«**

## Kaj mora demo pokazati

1. **Reliefni pogled lovišča** iz slovenskih LiDAR podatkov (senčenje reliefa, da se vidijo grape, grebeni, jarki, gozdne poti in stečine pod krošnjami).
2. **Primerjavo z navadno karto ali ortofotom.** Enostaven preklop ali drsnik med reliefom in običajnim pogledom, da je razlika takoj očitna.
3. **Vrisana stojišča** za en pogon (testni podatki, okoli 5–10 stojišč v liniji).
4. **Pogled »jaz na stojišču«:** izbereš svoje stojišče in vidiš:
   - razdaljo in smer do levega in desnega soseda (npr. »levo 110 m, desno 95 m«),
   - pot od zbirališča do svojega stojišča.
5. Po želji **pot gonjačev** kot črta na karti.

Izgledati mora dovolj dobro in razumljivo, da ga lovec na telefonu razume v nekaj sekundah. Vse besedilo je v slovenščini.

## Podatki

- Vir: **Ciklično lasersko skeniranje Slovenije (CLSS) 2023–2025**, Geodetska uprava RS, pregledovalnik in prenos na https://clss.si/ (listi 1 × 1 km; DMR, DMP, nDMP, senčenje reliefa PAS, ortofoto).
- Licenca podatkov GURS: CC BY 4.0, vir je treba navesti.
- Starejša alternativa: LSS 2011–2015 (ARSO, DMR 1 m).
- **Območje lovišča:** _[dopolnim – kraj ali koordinate]_
- **Stojišča:** _[dopolnim – koordinate ali jih vrišem ročno; če jih še ni, uporabi izmišljena testna]_

## Kaj demo NE vsebuje (zavestno izpuščeno)

- **Izračun kroglobranov in varnih strelnih sektorjev.** Lovci sami vedo, kam smejo streljati, zato to ni dodana vrednost.
- **Dnevniki lova, rezervacije prež, individualni lovi, odstrel.** To bo verjetno pokril enotni sistem, ki ga bo predpisala regulativa.
- Pozicije v živo med telefoni, Bluetooth ali mesh, LoRa naprave, uporabniški računi, plačila.
- Integracija s psi (Garmin, Dogtrace).

## Usmeritev za kasneje (samo kontekst, ne za ta demo)

Če demo prepriča lovce, je naslednji korak MVP z delovanjem **brez signala**: lovovodja vnaprej vnese stojišča, udeleženci na zbirališču prenesejo načrt in karto, v gozdu pa imajo brez povezave navigacijo do stojišča, smer in razdaljo do načrtovanih položajev sosedov ter opozorilo ob odmiku od stojišča. Na stojišču naj aplikacija deluje čim bolj brez gledanja v zaslon (vibracija, zvok).

Test bi bil na 2–3 pogonih v januarju, z največ 3 vikendi dela in 0 € stroškov.
