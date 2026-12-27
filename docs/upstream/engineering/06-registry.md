# The cross-country registry: one home for each shared subject

26 December 2026. Many subjects belong to several museums. If each museum wrote its own page for the Ottoman Empire,
eight pages would drift apart. So each shared subject has **one home museum**, where its centre lay, and the other
museums link to it. This document fixes the rules and the first list. The list itself is `registry/subjects.json`;
a test reads it for every museum. The file holds the whole list of section 2; what is open in it says section 3.

## 1. The rules

1. **The home is the museum on whose land the subject's centre lay,** by today's borders: a state's capital for most
   of its life, a person's main place of work, the place where a script was first written.
2. **A home may be one of ten museums:** the eight of this engine, Egypt, Morocco, or islam.museum itself.
3. **islam.museum's own records stay islam.museum's.** A person, a work or an event of the Islamic era that
   islam.museum already holds has its home there. A sister copies the record read-only, shows it with a link back, and
   never changes it. The copy is made new at each import; nobody edits it by hand.
4. **A subject whose centre lay outside all of them has no home** (`home: null`): Rome, the Achaemenid kings, the
   Mongol Ilkhans. Each museum then tells its own part under its own title ("Roman rule in Syria"), and the registry
   lists those parts so that they link to each other.
5. **A people has no home museum.** Kurds, Armenians, Assyrians, Jews, Amazigh, Tuareg, Nubians, Beja, Baloch,
   Pashtuns, Malays and Arabs live across borders. Each museum tells the people on its own land in full, as a strand
   of its own, and links to the same people in the sisters. No museum speaks for a people as a whole.
6. **The home museum writes the full page.** Another museum has a short record of its own for the subject: its name,
   its years, one paragraph on what the subject did **on this museum's land**, and the link "The whole story is at
   <home>". The address of the home page is `https://<home>.islam.museum/<class>/<slug>/`, with the same class words
   in every museum of this engine.
7. **A page that is not public yet gets no link.** A museum links to the home page of a subject only when the subject has
   `live: true` in `registry/subjects.json`. The home museum sets it, in a pull request to the engine, when the page is
   public; this is a step of its work order "Ready to open", and later of every pull request that adds such a
   page. Until then the short record stands alone. A record of islam.museum always has its link back (rule 3).
8. **Every identifier comes from a tool.** The table below has names only. The Wikidata
   identifiers in the file came from the ground work's own index, with the label and the description that came back
   (`registry/subjects.check.tsv`). Work order E-06 fills the open ones in the same way. A subject whose identifier
   cannot be found that way stays without one, and is listed.
9. **A dispute about a home** goes back to Fable (the handoff's list of questions). Changing a home moves a page, so
   the old address must redirect.

## 2. The first list

The tables write islam.museum as `islam`; the file `registry/subjects.json` writes it as `im`.

"Also" names the museums that have a short record of their own. Egypt and Morocco have their own engines: a home
there is a link outward, and their sessions are told through the mailbox which subjects point at them.

### States and dynasties

| Subject | Home | Also | Why |
|---|---|---|---|
| Hittite kingdom | turkey | syria | Hattusa |
| Urartu | turkey | iraq | Lake Van |
| Phrygia, Lydia, Lycia, Caria | turkey | | their own lands |
| Mitanni | syria | turkey, iraq | its heartland on the Khabur |
| Ebla, Mari, Ugarit, Yamhad | syria | iraq, turkey | their own cities |
| Aram-Damascus and the Aramaean kingdoms | syria | turkey | Damascus, Hamath |
| Sumer and Akkad, Ur, Babylon, Assyria | iraq | syria, turkey | their own cities |
| Achaemenid kings | none | turkey, iraq, syria, pakistan, yemen | centre in Iran |
| Alexander and his campaign | none | turkey, iraq, syria, pakistan | centre in Macedon |
| Seleucid kingdom | turkey | syria, iraq, pakistan | Antioch, in today's Turkey, for most of its life |
| Pergamon, Pontus, Commagene | turkey | | their own lands |
| Parthian and Sasanian kings | iraq | syria, turkey, pakistan, yemen | Ctesiphon |
| Roman Empire | none | turkey, syria, iraq, algeria, sudan | centre in Rome |
| Palmyra | syria | iraq, turkey | Palmyra |
| East Roman (Byzantine) Empire | turkey | syria, algeria | Constantinople |
| Ghassanids | syria | | the Hauran |
| Lakhmids | iraq | | al-Hira |
| Saba, Ma'in, Qataban, Hadramawt, Himyar | yemen | | their own lands |
| Kerma, Kush at Napata and Meroe | sudan | egypt | their own cities |
| Nobadia, Makuria, Alwa | sudan | egypt | their own cities |
| Numidia and Mauretania | algeria | morocco | Cirta, Caesarea |
| Indus civilisation, Gandhara, Kushans | pakistan | | Mohenjo-daro, Harappa, Taxila, Peshawar |
| Srivijaya, Mataram, Majapahit | indonesia | | Palembang, Java |
| The first caliphs (Rashidun) | islam | iraq, syria, yemen, egypt | Medina |
| Umayyad Caliphate | syria | iraq, turkey, pakistan, algeria, yemen, egypt | Damascus |
| Abbasid Caliphate | iraq | syria, turkey, pakistan, algeria, yemen, sudan, egypt | Baghdad and Samarra |
| Hamdanids, Zengids | syria | iraq, turkey | Aleppo, Damascus |
| Great Seljuks | none | iraq, syria, turkey | centre in Iran |
| Seljuks of Rum, the beyliks | turkey | syria | Konya |
| Fatimid Caliphate | egypt | syria, algeria, yemen | Cairo |
| Ayyubids | egypt | syria, yemen, turkey, iraq | Cairo |
| Mamluk Sultanate | egypt | syria, sudan, turkey | Cairo |
| Ilkhans, Jalayirids, Timurids, Safavids | none | iraq, turkey, syria, pakistan | centres in Iran and beyond |
| Ottoman Empire | turkey | iraq, syria, yemen, sudan, algeria, egypt | Bursa, Edirne, Istanbul |
| Rustamids, Hammadids, Zayyanids, the Regency of Algiers | algeria | morocco | Tahert, Béjaïa, Tlemcen, Algiers |
| Zirids | algeria | | founded at Achir |
| Almoravids, Almohads, Marinids | morocco | algeria | Marrakesh, Fes |
| Ziyadids, Sulayhids, Rasulids, Tahirids, the Zaydi imams | yemen | | Zabid, Jibla, Ta'izz, Sa'da, Sana'a |
| Funj sultanate, Darfur sultanate, the Mahdist state | sudan | egypt | Sennar, al-Fashir, Omdurman |
| The rule of Muhammad 'Ali's house | egypt | sudan, syria, yemen | Cairo |
| Ghaznavids, Ghurids | pakistan | | Lahore was their second capital; no sister holds Ghazni |
| Delhi Sultanate, Mughal Empire | pakistan | | the only sister on their land; Lahore was a Mughal capital |
| Durranis, the Sikh kingdom | pakistan | | Peshawar, Lahore |
| Samudra-Pasai, Aceh, Demak, Banten, Mataram, Gowa, Ternate, Tidore | indonesia | | their own harbours |
| The Dutch East India Company, the Netherlands Indies | indonesia | | Batavia |
| British rule in India | none | pakistan | centre outside |
| French rule in Algeria | algeria | | Algiers |
| The French Mandate | syria | | Damascus |
| The British Mandate and the Kingdom of Iraq | iraq | | Baghdad |
| British and Egyptian rule in Sudan | sudan | egypt | Khartoum |
| British Aden and the protectorates | yemen | | Aden |

### Routes, trades and movements of people

| Subject | Home | Also | Why |
|---|---|---|---|
| The incense road | yemen | syria | it began in Hadramawt and Shabwa |
| The coffee trade | yemen | turkey, indonesia, egypt | Mocha |
| The Hadrami families abroad | yemen | indonesia, sudan, pakistan | Tarim and the valley |
| The spice trade of the islands | indonesia | yemen, egypt, turkey | Maluku and Banda |
| The sea road of the pilgrims from the islands | indonesia | yemen | the ports of Aceh and Java |
| The pilgrim road from Kufa (Darb Zubayda) | iraq | | Kufa |
| The pilgrim road from Damascus | syria | turkey | Damascus |
| The Sudan road of the pilgrims | sudan | | Darfur, Sennar, Suakin |
| The roads across the central Sahara | algeria | sudan, morocco | Ouargla, the Touat, the Hoggar |
| The Silk Roads | none | turkey, iraq, syria, pakistan | no single centre |
| The Grand Trunk Road | pakistan | | Peshawar to Lahore on this land |
| The exchange of populations of 1923 | turkey | | told under Turkey's frame |
| The partition of 1947 | pakistan | | told under Pakistan's frame |

### Scripts and languages

| Subject | Home | Also | Why |
|---|---|---|---|
| Cuneiform | iraq | syria, turkey | Uruk |
| The alphabet of Ugarit; the Phoenician and Aramaic alphabets | syria | turkey, iraq | Ugarit and the Aramaean cities |
| Syriac | turkey | syria, iraq | Edessa, today's Şanlıurfa |
| Anatolian hieroglyphs, Lydian, Lycian, Carian | turkey | syria | their own lands |
| Musnad (Old South Arabian) | yemen | | Saba |
| Meroitic, Old Nubian | sudan | egypt | Meroe, Dongola |
| Libyco-Berber and Tifinagh | none | algeria, morocco | written across the Sahara and the Maghrib |
| Kharoshthi | pakistan | | Gandhara |
| Kawi and the scripts of the islands | indonesia | | Java, Bali, Sumatra, Sulawesi |
| Arabic script and its hands | islam | all | islam.museum's own subject |
| Greek, Latin, Persian, Ottoman Turkish | none | | each museum tells its own texts |

### People

A person of the Islamic era whom islam.museum already holds has the home `islam` (rule 3). For every other person the
home is the museum of the main place of work. A person who worked in several lands has one home and short records
elsewhere. The first import of each museum lists every person who appears in more than one museum; work order E-07
assigns them by this rule and sends the doubtful ones to Fable.

## 3. What the file holds

    { "live": ["egypt"],
      "subjects": [
        { "id": "state/ottoman-empire", "label": "Ottoman Empire", "home": "turkey",
          "also": ["iraq", "syria", "yemen", "sudan", "algeria", "egypt"],
          "why": "Bursa, Edirne, Istanbul", "wikidata": null, "im": null, "live": false } ] }

- `id` is `<class>/<slug>`, the id of the record in the home museum, so the link can be built from it.
- `home` is one of the eight slugs, `egypt`, `morocco`, `im` (islam.museum itself), or `null` when the centre lay outside
  all museums.
- `also` holds slugs of the same set: the museums that have a short record of their own.
- `wikidata` and `im` (the id of the record at islam.museum) are filled by a tool, never by hand (rule 8).
  Two subjects never share a `wikidata` identifier.
- `live` of a subject says that its page at the home museum is public (rule 7). It can be true only when the home is in the
  list `live` of the file. All 142 are `false` until their homes set them.
- `live` of the file names the museums that are public. The founder's deploys change it; a pull request records each change.

Every key is required and no other key is allowed. The check `registry` reads the file in every museum:

- The file must exist and hold at least one subject. An unknown key, class, slug or home fails, and so does an identifier
  that stands twice, or a live subject whose home is not public.
- A subject whose home is this museum needs a record with that id, without `own`.
- A subject with this museum in `also` needs a short record with the same id and `own: "<home>"`; without `own` when
  the home is `null`.
- **When a missing record is a fault.** In `museum check` a record that exists must agree with the registry, and one
  that is not written yet is listed as waiting, with a count. In `museum check:launch` every subject of the two
  points above must have its record: a missing one fails the launch.
- **What a museum owes.** `museum shared` prints a table of its shared subjects: the id, the home, whether the record is there, and what is missing. A record of such a subject comes from an importer or from a list by hand, whose key
  `own` is checked against this file (`contracts/selected.md`, section 2).

The file holds the 142 subjects of section 2, sorted by id. 31 of them have a Wikidata identifier;
`registry/subjects.check.tsv` has a line for each subject, with the label and the description that came back, or why
it is open. What stays for work order E-06 is to fill the open identifiers, and the `im` ids, from a tool.

## 4. Where shared material lies on the drive

The ground work copies shared material into several country folders after a size and checksum check (the
commission, section 3c). An importer reads each such file once: its ledger is keyed by checksum, not by path, so the
same file under two folders is one line. `registry/shared-material.json` lists, for each checksum that appears in
more than one folder, every path where it lies. Work order E-06 writes that file from the manifests.
