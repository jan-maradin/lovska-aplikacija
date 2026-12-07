# Načrt funkcionalnosti: organizacija skupnih lovov

Stanje: 7. 12. 2026. Načrt celotnega produkta po fazah, da je model podatkov od začetka narejen za vse in kasneje ne flikava.

**Dogovorjene odločitve**
- Zgornja enota je **lovska družina (LD)**. Lovi in pogoni se ustvarjajo znotraj LD.
- **Gostje in gonjači brez računa**: pridružijo se prek povezave ali QR kode (ime + telefon). Člani LD imajo pravi račun.
- **Platforma**: zdaj nadaljujeva s spletno aplikacijo (obstoječi demo, Leaflet). Kasneje nativna aplikacija (GPS v ozadju, Bluetooth do LoRa naprav, zanesljivo delovanje brez signala).
- Zavestno izpuščeno (iz [demo-lovska-aplikacija.md](demo-lovska-aplikacija.md)): kroglobrani in strelni sektorji, dnevnik individualnega lova, rezervacije prež, plačila.

---

## 1. Kaj ponuja konkurenca

| | WeHunt X (SE) | HuntersMapp (DE) | Revierwelt (DE) | onX / HuntStand (ZDA) | LZS (Lisjak, SRNA) |
|---|---|---|---|---|---|
| Lovišče s stojišči na karti | da | da | da | da | ne |
| Lov z več pogoni, vsak s svojim območjem in stojišči | da | delno | da (skupine, obarvane) | ne | ne |
| Vabila, udeleženci | da, koda za pridružitev | prek klepetalne skupine | seznam vabljenih + koda | skupina | ne |
| Vloge na lovu | vodja, udeleženci | vodja, strelec, gonjač, vodja iskanja, prva pomoč | strelci, gonjači, skupine psov, nastavljači | ne | ne |
| Dodelitev stojišč / žreb | da / da | da / ne | da / ne | ne | ne |
| Pravila lova, poslana udeležencem | ne | da | ne | ne | ne |
| Tiskanje kart in kartic stojišč | da (splet) | ne | da (kartice stojišč, gonjačev) | da | ne |
| Pozicije v živo | da, **rabi signal** | da, **rabi signal** | da, **rabi signal** | da, rabi signal | ne |
| Samodejna prijava na stojišču | da | ne | ne | ne | ne |
| Poročanje: strel, opažanje, obstreljena | da | ne | da | ne | SRNA (opažanja) |
| Zbir odstrela | da | ne | da | ne | Lisjak (uradna evidenca) |
| Slovenščina | ne | ne | ne | ne | da |
| LiDAR relief, višina gozda | ne | ne | ne | delno (ZDA) | ne |

**Kaj sledi iz tega**
- Jedro organizacije (lovišče → lov → pogoni → stojišča → udeleženci → dodelitev → poročilo) je pri vseh enako. To moramo imeti, sicer nismo resna izbira.
- **Nihče ne rešuje lova brez signala.** Vsi prikazujejo položaje v živo samo ob mobilnem signalu. To je najina glavna razlika (LoRa mesh, faza 3).
- Ostale razlike: slovenščina, slovenski postopki (žreb, nagovor, seznam udeležencev za LD, razkuževanje pri divjem prašiču), LiDAR karta.
- WeHunt loči **pripravo na računalniku** (splet) od **dneva lova na telefonu**. Isto delitev vzameva tudi midva.

---

## 2. Vloge in pravice

### Stalne vloge v LD (vezane na račun)

| Vloga | Kdo | Kaj sme |
|---|---|---|
| **Skrbnik LD** | starešina, tajnik | ureja člane in vloge, lovišče, nastavitve LD; vse, kar sme gospodar |
| **Gospodar** | lovski gospodar | ureja lovišče (meja, revirji, stalna stojišča, preže, zbirališča); ustvarja love in imenuje vodjo lova; vidi vse love in poročila |
| **Vodja lova** | imenovani člani (seznam) | ustvari in vodi skupni lov: pogoni, vabila, dodelitev, žreb, začetek in konec, poročilo |
| **Član** | vsak član LD | vidi lovišče in love, na katere je povabljen; se prijavi ali odjavi, pripelje psa in goste; poroča med lovom; riše svoje oznake |
| **Pripravnik** | lovski pripravnik | kot član, a na lovu vedno skupaj z mentorjem |

En človek ima lahko več vlog. En račun je lahko član več LD (npr. gost v sosednji LD je tam član brez pravic).

### Vloge na posameznem lovu (veljajo samo za ta lov)

| Vloga | Opis |
|---|---|
| **Vodja lova** | odgovoren za lov in varnost; edini lahko začne in konča pogon |
| **Namestnik vodje** | prevzame, če vodja ni dosegljiv |
| **Vodja gonje** | vodi gonjače in pse v pogonu, vidi njihove položaje |
| **Nastavljač** | pospremi skupino strelcev do stojišč (en nastavljač na skupino) |
| **Strelec** | na stojišču |
| **Gonjač** | brez orožja ali z orožjem (izbira) |
| **Vodnik psa** | gonjač s psom ali psi |
| **Krvosledec** | vodnik psa krvosledca za nakup obstreljene divjadi |
| **Prva pomoč**, **odvoz divjadi** | dodatni nalogi, lahko jih ima kdorkoli |
| **Gost** | brez računa; vedno vezan na gostitelja (člana), ki je zanj odgovoren |

Vloga na lovu je lahko različna po pogonih (v prvem pogonu strelec, v drugem gonjač).

---

## 3. Model podatkov

```
LovskaDruzina ─┬─ Clanstvo (oseba, stalne vloge)
               ├─ Lovisce ─┬─ meja, revirji (poligoni)
               │           └─ StalnaTocka (stojišče, preža, zbirališče, parkirišče, krmišče, mejnik …)
               ├─ Pes (lastnik, pasma, krvosledec da/ne, čip)
               └─ Lov (skupni lov, en dan)
                    ├─ zbor: kraj (točka), ura, opomba (parkiranje)
                    ├─ Udelezba (oseba ali gost, vloga, psi, stanje: vabljen/prijavljen/odjavljen/prisoten)
                    ├─ Pogon (zaporedna številka, območje, smer gonje, čas)
                    │    ├─ Razporeditev (stojišče ↔ udeleženec, skupina nastavljača)
                    │    ├─ stojišča pogona (iz StalnaTocka ali začasna)
                    │    └─ pot gonjačev, poti do stojišč
                    ├─ Risba (točka, črta, poligon, besedilo; tip, barva, kdo vidi)
                    ├─ Dogodek (strel, odstrel, obstreljena, opažanje, SOS; čas, kraj, kdo)
                    ├─ Sporocilo (vodja → vsi / skupina; prebral da/ne)
                    └─ Porocilo (seznam udeležencev, psi, odstrel, opombe; zaklenjeno po potrditvi)
```

Pomembno za kasneje:
- **Lov ≠ pogon.** En skupni lov ima običajno več pogonov, vsak s svojimi stojišči. Udeleženci so na ravni lova, razporeditev je na ravni pogona.
- **Stalne točke** so last lovišča in se uporabijo v mnogih lovih. Lov si jih izposodi, lahko doda začasna stojišča.
- **Predloga lova**: lov se lahko kopira (isti pogoni in stojišča vsako leto), brez udeležencev.
- Vsak zapis ima `ustvaril`, `spremenjeno`, `različica`, ker se bo sinhroniziral brez signala (glej 4.9).
- Gost je `Udelezba` brez računa: ime, telefon, gostitelj, žeton za dostop do lova.

---

## 4. Funkcionalnosti

Oznaka faze: **[1]** MVP za pogone januarja 2027, **[2]** sezona 2027/28, **[3]** nativna aplikacija in LoRa.

### 4.1 LD in člani
- [1] Ustvari LD, povabi člane (povezava ali e-pošta), dodeli stalne vloge.
- [1] Seznam članov s telefonom (za klic na dan lova).
- [1] Psi članov (ime, pasma, krvosledec).
- [2] Uvoz članov iz preglednice (CSV iz Lisjaka ali ročni seznam).
- [2] Član v več LD; preklop med njimi.

### 4.2 Lovišče (enkrat pripravi gospodar)
- [1] Meja lovišča in revirji (riše ali uvozi GeoJSON/KML/GPX).
- [1] Stalne točke: stojišča, preže, zbirališča, parkirišča. Vsaka ima ime ali številko, opombo in fotografijo.
- [1] Podlage: relief, gozd, ortofoto, plastnice, 3D (obstoječi demo). Za drugo LD se karta pripravi s skriptami iz `priprava/`.
- [2] Poti in vlake, nevarna mesta (hiša, cesta, pašnik) kot oznake brez izračunov.
- [2] Samodejna priprava karte za katerokoli lovišče v Sloveniji (prenos CLSS listov po meji lovišča).

### 4.3 Načrtovanje lova (vodja lova, na računalniku ali telefonu)
- [1] Nov lov: datum, ura in **kraj zbora** (točka na karti + povezava za navigacijo z avtom), opomba (parkiranje, malica).
- [1] Pogoni: območje (poligon), stojišča (izbira iz stalnih ali nova), smer gonje, pot gonjačev.
- [1] Kopiraj prejšnji lov kot predlogo.
- [1] **Pravila in navodila lova** (kaj se strelja, signali, konec pogona), ki jih udeleženci vidijo in potrdijo, da so jih prebrali.
- [2] Ocena časa hoje do stojišča (iz razdalje in višinske razlike iz DMR).
- [2] Natisljivi izpisi: karta pogona, kartica stojišča z QR kodo, seznam udeležencev.

### 4.4 Vabila in prijave
- [1] Vodja izbere člane in pošlje vabilo; člani odgovorijo **pridem / ne pridem / morda** in rok za odgovor.
- [1] Ob prijavi: vloga, ki jo želim (strelec/gonjač/vodnik psa), psi, ki jih pripeljem, gostje (ime + telefon).
- [1] Povezava ali QR koda za goste in gonjače brez računa.
- [1] Vodja vidi število: strelci, gonjači, psi, gostje; omejitev števila mest.
- [2] Opomnik dan pred lovom (potisno obvestilo ali SMS); obvestilo ob spremembi ali odpovedi.
- [2] Čakalna vrsta, ko je mest premalo.

### 4.5 Razporeditev na stojišča
- [1] Ročna dodelitev (vleci ime na stojišče), po pogonih.
- [1] **Žreb** z možnostjo zaklenjenih stojišč (starejši, gibalno ovirani, gostje ob gostitelju).
- [1] Razporeditev ostane skrita, dokler je vodja ne objavi (običajno na zboru po žrebu).
- [1] Skupine po nastavljačih (kdo pelje koga).
- [2] Pravilo »ne na isto stojišče kot lani« in pravična rotacija čez sezono.

### 4.6 Risanje in označevanje
- [1] Točka z ikono (stojišče, zbor, parkirišče, nevarnost, opažanje, poljubno), črta (pot), poligon (območje), besedilo.
- [1] Barva, ime, opomba; urejanje in brisanje.
- [1] Vidnost: **vsi udeleženci** / **samo vodstvo lova** / **samo jaz**.
- [1] Merjenje razdalje in površine.
- [1] Ločeno: risba **lovišča** (stalna) ali risba **lova** (samo za ta lov).
- [2] Risanje na terenu po GPS (»zabeleži pot, ki jo hodim«).
- [2] Uvoz in izvoz GPX/KML.

### 4.7 Dan lova: zbor
- [1] Prijava prisotnosti na zboru (vodja odkljuka ali udeleženec skenira QR kodo). **Seznam prisotnih je uradni seznam udeležencev.**
- [1] Kontrolni seznam vodje: nagovor opravljen, pravila prebrana, prva pomoč in odvoz divjadi določena, razkuževanje (če gre za divjega prašiča).
- [1] Žreb in objava razporeditve; vsak dobi »svojo« kartico: stojišče, nastavljač, sosedi.
- [1] **Prenos paketa lova** na telefon (karta, stojišča, poti, udeleženci), dokler je signal ali Wi-Fi na zboru.

### 4.8 Dan lova: v gozdu
- [1] Navigacija do stojišča brez signala (pot, razdalja, smer).
- [1] Pogled »jaz na stojišču«: levi in desni sosed (smer, razdalja), meja pogona, smer gonje (obstoječi demo).
- [1] Opozorilo ob odmiku od stojišča (vibracija).
- [2] Samodejna prijava »sem na stojišču« (geoograja); vodja vidi, kdo je že na mestu, ko je signal.
- [2] Sporočila vodje: začetek pogona, konec pogona, prekinitev, »ne streljaj v smer X«. Potrdilo prejema.
- [2] Poročanje med lovom: strel, odstrel, obstreljena (kraj nastrela, smer bega), opažanje. Vse se shrani brez signala in pošlje, ko je signal.
- [2] Položaji gonjačev in psov v živo, **kadar je mobilni signal**.
- [2] Uvoz položajev psov iz GPS ovratnic (Garmin, Dogtrace), če je mogoče.
- [3] **Položaji gonjačev in vodnikov psov brez signala prek LoRa mesh** (Meshtastic naprave); stojišča kot mirujoča hrbtenica, 1–2 releja.
- [3] Predlog postavitve relejev iz izračuna vidljivosti po DMR in prikaz mrtvih con.
- [3] SOS (nesreča) z lokacijo prek mesha.
- [3] Delovanje z zaslonom v žepu: vibracija in zvok za konec pogona, bližino gonjača, odmik.

### 4.9 Po lovu
- [1] Zbir odstrela (vrsta, spol, starost, kdo, kateri pogon, kje).
- [1] Poročilo vodje: prisotni z vlogami, psi, odstrel, opombe. Izvoz v PDF in preglednico (za vnos v Lisjak in arhiv LD).
- [2] Nakup obstreljene divjadi: dodeli krvosledca, kraj nastrela na karti, izid.
- [2] Odvoz divjadi: kdo, kam.
- [2] Arhiv lovov in statistika (udeležba po članih, odstrel po pogonih in letih).
- [2] Kratka anketa udeležencev (kaj izboljšati).

### 4.10 Brez signala in sinhronizacija
- [1] Vse, kar udeleženec rabi v gozdu, je na telefonu po prenosu na zboru (spletna aplikacija s Service Worker in IndexedDB).
- [2] Vrsta neposlanih zapisov, ki se pošljejo samodejno, ko je signal; razreševanje sporov (zadnji zapis zmaga, razen pri razporeditvi, kjer odloča vodja).
- [3] Nativna aplikacija: zanesljiv GPS v ozadju, Bluetooth do LoRa naprav, večje karte brez povezave.

### 4.11 Zasebnost in varnost
- [1] Položaj se deli **samo med aktivnim lovom** in samo z udeleženci tega lova.
- [1] Telefoni članov so vidni samo članom LD in udeležencem lova.
- [1] Dostop gosta poteče po koncu lova.
- [2] Sledi položajev se izbrišejo po X dneh (nastavitev LD), poročilo ostane.
- [2] Skladnost z GDPR: LD je upravljavec podatkov, aplikacija obdelovalec; izvoz in izbris lastnih podatkov.

---

## 5. Faze in vrstni red dela

| Faza | Kdaj | Cilj |
|---|---|---|
| **0** | december 2026 | ta načrt, model podatkov, izbira zalednega sistema |
| **1** | do 2–3 pogonov januarja 2027 | LD, člani, lovišče, lov s pogoni, vabila in prijave, zbor, razporeditev z žrebom, risanje, paket brez signala, navigacija in sosedi, zbir odstrela, poročilo |
| **2** | sezona 2027/28 | sporočila vodje, poročanje med lovom, položaji ob signalu, krvosledec, natisljivi izpisi, statistika, sinhronizacija |
| **3** | po testu dosega LoRa | nativna aplikacija, LoRa mesh, releji iz DMR, SOS, delovanje brez gledanja v zaslon |
| **4** | kasneje | več LD, samodejna karta za vsako lovišče, lastniki gozdov |

Faza 1 je velika za 3 vikende. Če zmanjka časa, vrstni red rezanja od zadaj: risanje (ostane samo točka) → žreb (ostane ročna dodelitev) → poročilo PDF (ostane preglednica).

---

## 6. Odprta vprašanja

1. **Zaledni sistem** za račune, vabila in sinhronizacijo. Predlog: Supabase (prijava, baza Postgres s PostGIS, pravila dostopa po vrsticah za vloge LD, brezplačen začetni paket).
2. Koliko pogonov ima običajno en skupni lov pri vas in ali se žreba za vsak pogon posebej ali enkrat za cel dan?
3. Ali se pri vas reče »nastavljač« ali drugače? Kdo vodi gonjače?
4. Ali mora poročilo slediti obrazcu LD (kateri podatki gredo v Lisjak)?
5. Kdo bo sprejel aplikacijo v LD (starešina, gospodar)? To določa, kdo je prvi uporabnik in kaj mora videti v prvih 5 minutah.

---

## Viri

- WeHunt: [načrtovanje lova](https://support.wehuntapp.com/en/support/solutions/articles/151000234605-how-do-i-plan-a-hunt-in-wehunt-web-), [lov v WeHunt](https://wehunt.app/en/articles/the-hunt-in-wehunt/), [WeHunt X](https://www.mynewsdesk.com/se/natlink/pressreleases/introducing-wehunt-x-the-next-generation-hunting-platform-and-app-rebuilt-from-the-ground-up-3386946), [želje uporabnikov](https://wehunt-x.features.vote/board)
- HuntersMapp: [organiziran lov](https://huntersmapp.com/en/jagdplaner/organisierte-jagd/)
- Revierwelt: [Drückjagd](https://revierwelt.de/index.php/portfolio/drueckjagd/), [wiki](https://wiki.revierwelt.de/index.php/knowledge-base/drueckjagd/)
- [RevierBuch Drückjagd](https://www.superjagd.com/magazin/themen/revierbuch-druckjagd-muhelos-planen-sicher-und-ubersichtlich-jagen)
- [Primerjava aplikacij 2026 (FR)](https://meschasses.com/en/blog/digital-tools-for-hunters-app-comparison-2026/)
- LZS: [Pravilnik o lovsko informacijskem sistemu (Lisjak)](https://clan.lovska-zveza.si/userfiles/Zakonodaja/pdf/Pravilnik_o_lovsko_informacijskem_sistemu.pdf), [SRNA](https://www.lovska-zveza.si/2022/07/18/srna-nova-aplikacija-za-belezenje-opazanj-divjadi-in-drugih-vrst-prostozivecih-zivali/), [sezona skupinskih lovov](https://www.lovska-zveza.si/2025/09/30/zacenja-se-sezona-skupinskih-lovov/)
- Poslovniki LD (vodja lova, seznam udeležencev, gostje): [LD Rače](http://ld-race.si/default.aspx?st=244&ob=3298), [LD Javornik](https://ldjavornik.si/wp-content/uploads/2021/06/Poslovnik_LD_Javornik_2020.pdf)
- [MKGP: načrt ravnanja pri divjem prašiču (razkuževanje)](https://www.gov.si/assets/ministrstva/MKGP/PODROCJA/LOVSTVO/APK/Nacrt_ravnanja_2_2_2021.pdf)
