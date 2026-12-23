# TPS Web App — Household Database Validation Rules (`Rule.md`)

Complete data validation, schema, character-encoding, formatting, and dictionary specification enforced by the **HDC — Ta'ang Household Database Checker** before household Excel/CSV files are imported into the **TPS Web App Database**.

---

## 1. File & Workbook Structure Rules

1. **Supported File Formats & Engine**: `.xlsx` (parsed and exported via **`exceljs`** — legacy `xlsx@0.18.5` removed for security) and `.csv` (UTF-8 encoding, max file size `10 MB`). Legacy `.xls` files are blocked for security — re-save as `.xlsx`.
2. **Single Visible Sheet Only — No Hidden Sheets (Strict)**:
   - An Excel workbook **must contain only 1 visible sheet** (`sheetNames.length === 1`).
   - Any workbook containing **2 or more sheets** (`sheetNames.length > 1`) OR **any hidden / veryHidden sheet** (`hasHiddenSheets = true`) **fails verification** (`isValid = false`), triggers the red failure state, and blocks Verified file export.
3. **One File Per Location**: Each uploaded file should represent one Ward (`ရပ်ကွက်`), Village (`ရွာ`), or Village Group (`အုပ်စု`).
4. **Header & Populated Rows**:
   - **Row 1** must contain the standard English column headers (matching normalizes curly quotes/apostrophes `’`, `‘`, `` ` ``, `ʼ` → `'`, strips zero-width/NBSP characters, collapses extra spaces, and is **case-insensitive** — e.g., `"House No."`, `"House NO."`, and `"Father’s Name"` all map cleanly).
   - All **11 required standard headers** (`Household No.`, `Name`, `Date of birth`, `Gender`, `Household Relationship`, `Nationality`, `Resident Status`, `Religious`, `Ward / Village / Group`, `Township`, `District`) must be present (`missingStandardHeaders.length === 0`) and **no two columns may map to the same field** (`duplicateHeaders.length === 0`), otherwise `isValid = false` and Verified export is blocked.
   - At least **1 populated data row** must exist beneath Row 1 (completely blank rows are skipped).
   - **First data row (Row 2)** and every **`ဦးစီး`** (household head) row must explicitly contain a valid `Household No.` (no silent carry-forward for `ဦးစီး`).
5. **No Merged Cells & No Excel Formula Errors**:
   - `excelToJson` (powered by `exceljs`) reads `firstSheet.model.merges` and returns `{ jsonData, sheetNames, hiddenSheets, merges, formulaErrors }`.
   - If **any merged cell** exists (`merges.length > 0`), `hasMergedCells = true`, formatted ranges (e.g. `A5:A8`) are reported, `isValid = false`, and Verified export is blocked.
   - Any cell containing an **Excel formula error** (`#REF!`, `#N/A`, `#VALUE!`, `#NAME?`, `#DIV/0!`, `#NUM!`, `#NULL!`, `#SPILL!`, `#CALC!`) — whether from an `.xlsx` formula cell or a literal string in `.xlsx`/`.csv` — is flagged as a **Hard Error** (`Excel ဖော်မြူလာ အမှား (Formula Error)`) citing the column and cell address, blocking Verified export.
6. **Carry-Forward Fields Across Household Member Rows**:
   - When left blank on subsequent **non-head** rows beneath a household head, the following 4 fields inherit the most recent non-empty value above them (and are explicitly filled into exported Verified `.xlsx` cells):
     - `household_no` (`Household No.`) — **never carried forward on `ဦးစီး` rows**
     - `ward_village_group` (`Ward / Village / Group`)
     - `township` (`Township`)
     - `district` (`District`)

---

## 2. Standard 18-Column Schema

| # | Excel Column Header | Internal Key | Myanmar Label | Required | Script / Language Rule | Example |
|---|---------------------|--------------|---------------|----------|------------------------|---------|
| 1 | `Household No.` | `household_no` | အိမ်ထောင်စုနံပါတ် | **Yes** | Myanmar text & Myanmar digits only | `ကောင်းတပ်-၁` / `မိုင်းဘော်(၁)-၁` |
| 2 | `Name` | `name` | အမည် | **Yes** | Myanmar Unicode only | `မောင်အောင်` |
| 3 | `Date of birth` | `date_of_birth` | မွေးသက္ကရာဇ် | **Yes** | Myanmar digits + dots (`.`) only | `၁၅.၀၆.၁၉၈၅` |
| 4 | `Gender` | `gender` | ကျား/မ | **Yes** | Strict dictionary (`"က"` / `"ကျား"` / `"မ"` only) | `က` / `ကျား` / `မ` |
| 5 | `Father's Name` | `fathers_name` | အဖေရဲ့အမည် | **Conditional (≥1 Parent)** | Myanmar Unicode only | `ဦးဘ` |
| 6 | `Mother's Name` | `mothers_name` | အမေရဲ့အမည် | **Conditional (≥1 Parent)** | Myanmar Unicode only | `ဒေါ်မြ` |
| 7 | `Household Relationship` | `household_relationship` | တော်စပ်ပုံ | **Yes** | Strict Myanmar dictionary (285 allowed) | `ဦးစီး` / `ဇနီး` / `သား` |
| 8 | `Occupation` | `occupation` | အလုပ်အကိုင် | **Yes** | Myanmar Unicode **or** English allowed (blank is Hard Error) | `တောင်သူ` / `လက်ဖက်` / `NGO` |
| 9 | `Previous ID No.` | `previous_id_no` | ယခင်အမှတ်စဉ် | Conditional | Myanmar NRC or Regional/Legacy Code | `၁၃/နမတ(နိုင်)၀၅၀၉၈၃` / `E/KME-292998` |
| 10 | `Ta'ang Land ID No.` | `taang_land_id_no` | တအာင်းပြည်မြေအမှတ် | Conditional | `"No - "` + `15–19` English digits only | `No - 01001412000123456` |
| 11 | `Nationality` | `nationality` | လူမျိုး | **Yes** | Strict Myanmar dictionary (196 allowed) | `တအာင်း` |
| 12 | `Resident Status` | `resident_status` | နေထိုင်ခွင့်အဆင့် | **Yes** | Strict Myanmar dictionary (196 allowed) | `တအာင်း` |
| 13 | `Religious` | `religious` | ဘာသာ | **Yes** | Strict TPS dictionary (5 values ONLY) | `ဗုဒ္ဓ` / `ခရစ်ယာန်` / `အစ္စလာမ်` / `ဟိန္ဒူ` / `နတ်` |
| 14 | `House NO.` | `house_no` | အိမ်နံပါတ် | No | Myanmar or English digits/text (`House No.` supported) | `၁၂` / `12` |
| 15 | `Ward / Village / Group` | `ward_village_group` | ရပ်ကွက်/ရွာ/အုပ်စု | **Yes** | Myanmar Unicode + English comma `,` | `ကောင်းသာ ရွာ, အေးချမ်းသာယာ အုပ်စု` |
| 16 | `Township` | `township` | မြို့နယ် | **Yes** | Myanmar Unicode ending with `" မြို့နယ်"` | `နမ္မတူ မြို့နယ်` |
| 17 | `District` | `district` | ခရိုင် | **Yes** | Myanmar Unicode ending with `" ခရိုင်"` | `မန်တုံ ခရိုင်` |
| 18 | `Submission Date` | `submission_date` | ဖြည့်သွင်းရက်စွဲ | No | Myanmar digits + dots (`.`) only | `၁၀.၁၀.၂၀၂၆` |

> **Accepted Header Aliases for Column 9 (`previous_id_no`)**:
> `Previous ID No.`, `Previous ID No`, `Previous ID`, `Previous Id No.`, `Previous Id No`, `Previous Id`

---

## 3. Global Font, Encoding & Myanmar Orthography Rules

### 3.1 Strict Unicode Only — Zero Zawgyi Tolerance
- All text must use **Myanmar Unicode (Pyidaungsu)** — **no auto-conversion** is performed during strict verification; Zawgyi rows are flagged as critical errors.
- Checked across `household_no`, `name`, `fathers_name`, `mothers_name`, `household_relationship`, `occupation`, `nationality`, `religious`, `ward_village_group`, `township`, `district`, `resident_status`, `previous_id_no`, and `house_no`.
- **Zawgyi Detection Patterns (`isZawgyi`)**:
  1. Zawgyi-only codepoints: `/[\u1060-\u1097\u1033\u1034]/`
  2. Visual-order `ေ` (`\u1031`) at start/boundary before consonant: `/(?:^|[\s,.\-()\/0-9၀-၉])\u1031[\u1000-\u1021]/`
  3. Visual-order `ေ` after final syllable markers before consonant: `/[\u103A\u1038\u1037\u1036\u102B\u102C\u102D\u102E\u102F\u1030\u1032]\u1031[\u1000-\u1021]/`
  4. Zawgyi diacritic reversals: `/\u103A[\u102F\u1030]/`, `/[\u102F\u1030]\u103D/`, `/\u103E\u103D/`, `/\u1039[^\u1000-\u1021]|\u1039$/`
  5. `\u104E` (`၎`) used mid-word after a consonant: `/[\u1000-\u1021]\u104E/`

### 3.2 Zero-Width Character Normalization
- Invisible zero-width characters (`[\u200B-\u200D\uFEFF]`, such as ZWNJ `U+200C` and ZWSP `U+200B` inserted by keyboards) and NBSP (`\u00A0` → regular space) are stripped at cell ingestion in `processData()` and inside every field validator so visually identical values (e.g. `\u200Cမြေး`, `မန်တုံ ခရိုင်\u200B`, `ကောင်းတပ်-၁\u200B`) never trigger ghost errors.

### 3.3 Prohibition of English Letters & Arabic Digits (`[a-zA-Z0-9]`)
- `[a-zA-Z0-9]` is **strictly forbidden** in **all columns except**:
  1. `Ta'ang Land ID No.` (`taang_land_id_no`)
  2. `Previous ID No.` (`previous_id_no`)
  3. `House NO.` (`house_no`)
  4. `Occupation` (`occupation`)
- In all other fields (excluding `occupation`), mixing Latin letters `[a-zA-Z]` and Myanmar characters `[\u1000-\u109F]` within the same token is also rejected.

### 3.4 Myanmar Orthography & Diacritic Ordering (`validateMyanmarText`)
1. **No consecutive duplicate diacritics/vowels**: `/([\u102B-\u103E])\1/` (e.g. double `း`, `ံ`, `့`, `ါ`/`ာ`, `ိ`, `ီ`, `ု`/`ူ`, `်`, `ျ`, `ြ`, `ွ`, `ှ`, `ေ`).
2. **No upper vowel clashes**: `/[\u102D\u102E\u1036][\u102D\u102E\u1036]/` when the two signs differ (e.g. `နီိ`).
3. **No lower vowel clashes**: `/[\u102F\u1030][\u102F\u1030]/` when the two signs differ (e.g. `ထူု`).
4. **No dependent vowels on independent vowels**:
   - `/[\u1023\u1024\u1025\u1027\u1028\u1029\u102A][\u102B-\u103E]/`
   - `/ဦ[\u102B-\u1037\u1039-\u103E]/`
5. **No kinzi consonant duplication**: `/\u1004\u103A\u1039([\u1000-\u1021])\1/` (e.g. `မင်္ဂဂါ`).
6. **No invalid virama (`္`, `\u1039`)**: No double `(\u1039)\1`, no non-consonant after `\u1039`, and no trailing `\u1039$`.
7. **No double `ေ` (`\u1031`) in one syllable**.
8. **Strict syllable diacritic order**:
   $$\text{Medials } (\text{ျ ြ ွ ှ}) \rightarrow \text{Vowels } (\text{ါ ာ ိ ီ ု ူ ေ ဲ}) \rightarrow \text{Asat } (\text{်}) \rightarrow \text{Tone Marks } (\text{့ း})$$

---

## 4. Field-by-Field Validation Rules

### 4.1 `Household No.` (`household_no`)
- **Required** on every row (via direct entry or carry-forward from Row 2+). Cannot be empty, `UNKNOWN`, or `UNKNOWN-1`.
- **No English letters or Arabic digits** (must use Myanmar text and Myanmar digits `၀-၉`).
- **Forbidden separators**: `/`, `.`, `,`, `၊` — use hyphen `-` only.
- **Forbidden location words**: Must **not** contain `ရပ်ကွက်`, `ရွာ`, or `အုပ်စု` (`/(ရပ်ကွက်|ရွာ|အုပ်စု)/`).
  - Write `ဟိုခို-၂` instead of `ဟိုခိုရပ်ကွက်-၂`.
  - For numbered wards, write `မိုင်းဘော်(၁)-၁` instead of `ရပ်ကွက်-၁`.
- **Format Regex**:
  ```regex
  /^[a-zA-Z\u1000-\u109F\s]+(?:\s*\([a-zA-Z\u1000-\u109F0-9၀-၉\s]+\))?\s*[-–—]\s*[0-9၀-၉]+$/
  ```
  *(Combined with the global no-English check on `household_no`, valid values are Myanmar name + optional Myanmar parenthetical number + `-` + Myanmar number, e.g. `ကောင်းတပ်-၁`, `မိုင်းဘော်(၁)-၁`.)*
- **Non-Zero Sequence**: Trailing household number cannot be `၀` (`0`) — must start from `၁` (`1`).

### 4.2 `Date of birth` (`date_of_birth`) & `Submission Date` (`submission_date`)
- **`date_of_birth`** is **Required** (cannot be empty or `-`). If exact day/month is unknown, an estimated valid date must be entered.
- **Myanmar digits only** (`၀-၉`); English digits (`0-9`) and letters are rejected.
- **Dot (`.`) separator only**: `-`, `/`, and `,` are strictly rejected.
- **Pattern** (after mapping `၀-၉` → `0-9`): `/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/` (`d.m.yyyy` or `dd.mm.yyyy`, e.g. `၁.၃.၁၉၉၉`, `၁၅.၀၆.၁၉၈၅`).
- **Calendar Range Check**:
  - `month`: `1` to `12`
  - `day`: `1` to `31`, validated against actual days in that month/year (including leap years, e.g. `၂၉.၀၂.၂၀၂၃` is rejected because Feb 2023 has 28 days)
  - `year`: `1900` to `currentYear`
- **No Future DOB**: `date_of_birth` cannot be after today's date (`disallowFuture: true`).
- **`submission_date`**: Optional; when non-empty, strictly verified as a hard error with the same Myanmar-digit dot-separated `d.m.yyyy` / `dd.mm.yyyy` calendar check (no English digits/letters, year `2020` to `currentYear`, **no future date**). If invalid or if **`date_of_birth > submission_date`**, the row is rejected (`hasCriticalError = true`) and blocked from verification.
- **Excel Auto-Fill Drag Series Detection (Hard Error)**: Consecutive rows showing `+1 year` (3+ rows, e.g. `၃၀.၉.၂၀၂၅` → `၃၀.၉.၂၀၂၆` → `၃၀.၉.၂၀၂၇`) or `+1 day` (4+ rows) on `submission_date` are flagged as Hard Errors instructing staff to use *Copy Cells*.

### 4.2b `Gender` (`gender`)
- **Required** on every row (`ကျား/မ`).
- **Strict Allowed Values (`DICTS.genders` — 3 values ONLY)**:
  - `"က"` (Male shorthand)
  - `"ကျား"` (Male)
  - `"မ"` (Female)
- Invisible zero-width characters (`[\u200B-\u200D\uFEFF]`) and outer whitespace are stripped before comparison.
- **Any other value** (such as `"ယောက်ျား"`, `"မိန်းမ"`, `"ကျား/မ"`, `"M"`, `"F"`, `"Male"`, `"Female"`, etc.) is **strictly rejected** (`hasCriticalError = true`).
- **Full Gender vs. Relationship Consistency (Hard Error)**:
  - Evaluates **every** gendered relationship across all 285 entries in `DICTS.relationships` (including compounds, marriage-order prefixes, possessives `"၏"`, cousin modifiers, and half-sibling terms such as `မြေးချွေးမ`, `ပ-အိမ်ထောင် ဇနီး`, `ချွေးမ၏ ဖခင်`, `ယောက်ဖ၏ ဇနီး`, `ယောင်းမမောင်`, `မရီးတူမ`, `ခယ်မခင်ပွန်း`, `မတ်ဇနီး`, `မအေတူဖအေကွဲ အစ်ကို`).
  - Male-only roles cannot have `gender === 'မ'`; female-only roles cannot have `gender === 'က'` or `'ကျား'`.
- **Gender vs. Name Prefix Consistency (Hard Error)**:
  - Flags as a Hard Error when names starting with `ဦး`, `မောင်`, `ကို`, `မိုင်း`, `စိုင်း`, `ခွန်`, or `ဆလိုင်း` have `gender === 'မ'`.
  - Flags as a Hard Error when names starting with `ဒေါ်`, `လွေး`, `နန်း`, or `မ` (excluding valid male `မ`-prefixes: `မောင်`, `မိုင်း`, `မင်း`, `မြတ်`, `မြင့်`, `မိုး`, `မြ`, `မာန်`, `မာဃ`, `မျိုး`, `မန်း`, `မွန်`, `မော်`, `မဟာ`, `မြိုင်`, `မြေ`, `မေတ္တာ`, `မှူး`, `မာ`, `မြဲ`, `မြင်`, `မြို့`, `မုန်`, `မေ`) have `gender` of `'က'` or `'ကျား'`.

### 4.3 `Ta'ang Land ID No.` (`taang_land_id_no`)
- **Optional (Per Person & Per Household)**: Leave blank for members or households that do not yet have a Ta'ang Land ID card (do not enter partial township-prefix codes like `No - 01003` or `No-01001`).
- **Exact Prefix** (when provided): Must begin with `"No - "` (`N`, `o`, space, `-`, space).
- **Digits**: Remainder must be **English digits only** (`/^[0-9]+$/`), with length **15 to 19 digits** (`numericPart.length >= 15 && numericPart.length <= 19`).
- **Strict Duplicate Prevention (Hard Error)**: Any duplicate `Ta'ang Land ID No.` across the file — even with differing spacing, hyphens, prefix formatting, or Myanmar/English digits (e.g. `No - 0100311101959001616`, `No-0100311101959001616`, `No - 01003 11101959 001616`, `0100311101959001616`) — is canonicalized via `getCanonicalTaangLandIdKey()`, rejected as a **Hard Error** on every conflicting row, surfaced in the grouped **Duplicate Ta'ang Land ID Finder** UI panel, and exported to a dedicated `Duplicate Taang Land ID` sheet in the Error Report.
- **DOB Cross-Validation (Hard Error — `validateTaangLandIdDobMatch`)**: After skipping the first 5 digits (no township prefix validation), verifies the embedded 6–8 digit DOB (`d`/`dd` + `m`/`mm` + `yyyy`, padded or unpadded) matches the row's `Date of birth` column and is followed by a 4–6 digit serial (`<5 ignored digits><6-8 digit DOB><4-6 digit serial>`). Any year/month/day mismatch or invalid trailing serial length fails as a **Hard Error** (`တအာင်းပြည်မြေအမှတ် နှင့် မွေးသက္ကရာဇ်`).
- **Example**: `No - 01001412000123456`

### 4.4 `Previous ID No.` (`previous_id_no`)
- **Optional**: Empty string `""`, `"-"`, `"N/A"`, `"NA"`, or `"မရှိ"` are accepted as empty/none.
- If provided, must match **one of 3 accepted regex formats**:
  1. **Myanmar NRC Format** (State code `၁`–`၁၄` + `/` + Township Myanmar code + official citizen type `(နိုင်)` / `(ဧည့်)` / `(ပြု)` / `(သ)` / `(သီ)` / `(စ)` / `(ယာယီ)` + `6` Myanmar digits):
     ```regex
     /^(?:[၁-၉]|၁[၀-၄])\/[\u1000-\u102A\u103B-\u103E]+\((?:နိုင်|ဧည့်|ပြု|သ|သီ|စ|ယာယီ)\)[၀-၉]{6}$/
     ```
     *Example*: `၁၃/နမတ(နိုင်)၀၅၀၉၈၃` *(typos like `(နိင်)` or arbitrary words like `(မောင်)` are rejected)*
  2. **Township / District Prefix Code** (`2–10` uppercase English letters or Myanmar consonants + `-` + `4–8` English or Myanmar digits, unmixed):
     ```regex
     /^(?:[A-Z]{2,10}|[\u1000-\u102A]{2,10})-(?:[0-9]{4,8}|[၀-၉]{4,8})$/
     ```
     *Examples*: `NTU-127191`, `MNTN-၀၀၁၂၇၄`
  3. **Legacy / Regional Registration Card Formats** (`4–6` English digits, optional region/series codes, optional `(D)` or `/D` duplicate suffix):
     ```regex
     /^([A-Z]{1,2}\/)?[A-Z]{1,4}(\/[A-Z])?[-/ ]?[0-9]{4,6}(\(D\)|\/D)?$/
     ```
     *Supported sub-formats*:
     - `[1 letter]/[2–3 letter code]-[5–6 digits]`: `E/KME-292998`, `A/RGN-123456`
     - `[3 letter code]-[5–6 digits]`: `KME-292998`, `MDY-123456`, `TGI-012345`
     - `[2 letter code]-[5–6 digits]`: `BG-123456`, `PT-045678`, `MK-123456`
     - `[4 letter code]-[5–6 digits]`: `TGGN-123456`, `SHGN-012345`
     - `[1 letter]-[6 digits]`: `A-123456`, `B-045678`, `K-567890`
     - `[2 letter region]/[2–3 letter township]-[5–6 digits]`: `SH/LSO-123456`, `MD/MKN-012345`
     - `[township]/[series letter]-[5–6 digits]`: `RGN/A-123456`, `MDY/N-045678`
     - Optional duplicate suffix: `MDY-123456(D)`, `BG-123456/D`

### 4.5 `Occupation` (`occupation`) — Auto-Normalization & Offline 3-Layer Spell-Check System
- **Required / Non-Blank** (blank or `'-'` triggers a Hard Error under `အလုပ်အကိုင် (ဗလာ)` and is counted in `fileSummary.blankOccupationCount`); **free-text entry remains open** for rare/specific local occupations while preserving each person's exact job title for TPS ISCO grouping.
- Allows **Myanmar Unicode**, **English**, or **mixed Myanmar/English** job titles (e.g. `တောင်သူ`, `လက်ဖက်`, `ရေဆေးခုံ`, `ကချင်စာသင်ဆရာ`, `တအာင်း လ.ဝ.က`, `TLA`, `NGO`, `NGO Staff`, `Self-Employed`).
- **Auto-Normalization on Import & Verified Export (`normalizeOccupation` / `normalizeOccupationText`)**:
  - **Character / encoding / visual-order fixes**: `စျေး` / `ေစ◌ျး` → `ဈေး` (`စျေးရောင်း`, `ေစျးေရာင်း`, `စျေးသည်`), `ျပု` → `ပြု` (`သူနာျပု` → `သူနာပြု`), `ဥ်` → `ဉ်` (`ယာဥ်မောင်း` → `ယာဉ်မောင်း`), `လ္ဘက်` → `လက်ဖက်` (`လ္ဘက်`, `လ္ဘက်ခြောက်ရောင်းဝယ်ရေး`).
  - **Variant canonicalization**: `တာင်သူ` / `တောသူ` → `တောင်သူ`, `တာင်ယာ` / `တောင်ယား` → `တောင်ယာ`, `ကျပန်` → `ကျပန်း`, `ကားမောင်` → `ကားမောင်း`, `ယဉ်မောင်း` → `ယာဉ်မောင်း`, `ဝပ်ရှောပ့်` / `ဝပ်ရှော` → `ဝပ်ရှော့`, `အမှုတောင်ဆောင်` → `အမှုတော်ဆောင်`, `သင်အုပ်ဆရာ` → `သင်းအုပ်ဆရာ`, `ရဟန်` → `ရဟန်း`, `သာသနားဘောင်` → `သာသနာ့ဘောင်`, `ကျောင်းသူး` → `ကျောင်းသူ`, `ဆောင်လုပ်ရေး` → `ဆောက်လုပ်ရေး`, `ရောင်း/ဝယ်` / `အရောင်း/ဝယ်` / `အရောင်း/အဝယ်` → `ရောင်းဝယ်`.
- Still enforces **no Zawgyi** and **valid Myanmar diacritic ordering** on any Myanmar characters present (Hard Error).
- **Hard Error Guards** (block Verified `.xlsx` export):
  - **Non-Occupation / Cross-Column Junk (`အလုပ်အကိုင်`)**: Rejects relationship, status, gender, nationality, or religion values entered in Occupation (`က`, `မ`, `ကျား`, `ဦးစီး`, `ဇနီး`, `ခင်ပွန်း`, `သား`, `သမီး`, `မြေး`, `ခရီးထွက်`, `ကိုးကန့်`, `ဗုဒ္ဓ`, `ဗုဒ္ဓဘာသာ`, `ခရစ်ယာန်`, `အစ္စလာမ်`, `ဟိန္ဒူ`, `နတ်`), unsupported foreign scripts (e.g. Thai `[\u0E00-\u0E7F]`), single-character stray inputs, and pure numbers or punctuation (`123`, `...`).
  - **Gender vs. Occupation Consistency (`ကျား/မ နှင့် အလုပ်အကိုင်`)**: `ကျောင်းသား` with `gender === 'မ'` or `ကျောင်းသူ` with `gender === 'က'` / `'ကျား'` is rejected as a **Hard Error**.
- **Layer 1 — Offline Myanmar Dictionary + Compound Segmentation + English Allowlist (`အလုပ်အကိုင် စာလုံးပေါင်း`)**:
  - Exact matches in `CANONICAL_OCCUPATIONS` (345+ standard Myanmar & local Mantong/Ta'ang region jobs) or `ALLOWED_ENGLISH_OCCUPATIONS` (150+ case-insensitive job words & acronyms including `TSYU`, `TLA`) pass immediately.
  - Compound local Myanmar jobs (e.g., `ကချင်စာသင်ဆရာ`, `ဆိုင်ကယ်စက်ပြင်`, `သတ္တုတွင်းလုပ်သား`, `လျှပ်စစ်ပြုပြင်ရေး`) are verified via **Forward Longest-Match Segmentation** against `CANONICAL_OCCUPATIONS ∪ MYANMAR_WORD_COMPONENTS` (490+ morphemes), while dotted Myanmar abbreviations (e.g. `သ.တ.လ`, `တအာင်း လ.ဝ.က`) are supported.
- **Layer 2 — Real-Word & Format Typo Alias Map (Hard Error — `အလုပ်အကိုင် စာလုံးပေါင်း`)**:
  - Catches real-world TPS field typos with canonical suggestions (e.g. `N.G.O` / `N..G.O` / `ngo` → `NGO`, `I.N.G.O` → `INGO`, `ကုပ္မဏီဝန်ထမ်း` → `ကုမ္ပဏီဝန်ထမ်း`, `စဉ်ပင်ဝန်ထမ်း` → `စည်ပင်ဝန်ထမ်း`, `သံဗန်း` → `သံပန်း`, `ပန်းထိမ်` → `ပန်းတိမ်`, `မှိခို` → `မှီခို`, `တောင်သု` → `တောင်သူ`, `လက်ဖတ်` → `လက်ဖက်`, `ပန်းရန်` → `ပန်းရံ`, `ယဉ်မောင်း` → `ယာဉ်မောင်း`, `သာသနာဝန်ထမ်း` → `သာသနာ့ဝန်ထမ်း`).
- **Layer 3 — Intra-File Fuzzy Typo Detection (Hard Error — `အလုပ်အကိုင် စာလုံးပေါင်း`)**:
  - Compares minority occupation spellings against higher-frequency spellings within the same file via tone-insensitive skeleton (`toMyanmarOccupationSkeleton`) and Levenshtein distance (`<= 1`, or `<= 2` when length `>= 5`), with strict false-positive guards (`ကျောင်းသား`/`ကျောင်းသူ`, `တောင်သူ`/`တောင်ယာ`, `လယ်ယာ`/`တောင်ယာ`, `ဆရာ`/`ဆရာမ`, `ဈေးရောင်း`/`ဈေးသည်`, `စက်ပြင်`/`စက်ချုပ်`/`စက်မောင်း`, `ကုန်သည်`/`ကုန်တင်/ချ`, canonical pairs, gendered suffixes, and short ASCII acronyms).
  - Deduplicated with Layers 1 & 2 so each row receives at most one occupation spelling error; counted in `fileSummary.occupationWarningCount` alongside `fileSummary.uniqueOccupations`.

### 4.6 `Ward / Village / Group` (`ward_village_group`)
- **Required**, Myanmar Unicode only.
- **Forbidden misspellings / non-standard terms**:
  - `ရက်ကွက်` or `ရပ်ကွပ်` → must be `ရပ်ကွက်`
  - `ကျေးရွာအုပ်စု` or `ရွာအုပ်စု` → must be `အုပ်စု`
  - `ကျေးရွာ` → must be `ရွာ`
- **Separator rule**: When specifying both Village and Group, separate them with an **English comma (`,`)** only — Myanmar comma `၊` is forbidden. Write Village first, then Group (e.g. `ကောင်းသာ ရွာ, အေးချမ်းသာယာ အုပ်စု`).
- **Mandatory Name + Single Space + Suffix End Rule (or Numbered Ward Format)**: Bare segment values (`"ရပ်ကွက်"`, `"ရွာ"`, `"အုပ်စု"` alone) are rejected. Every comma-separated segment must either:
  1. **End** with `" ရပ်ကွက်"`, `" ရွာ"`, or `" အုပ်စု"` preceded by a non-empty name and **exactly one space** (e.g. `"ကောင်းခါးရွာသစ်"` without a trailing `" ရွာ"` is rejected), **OR**
  2. Use the **Numbered Ward Format** when a ward has no separate proper name: `ရပ်ကွက်(၁)`, `ရပ်ကွက်(၃)`, `ရပ်ကွက် (၃)`, `ရပ်ကွက်(၁-က)`, or `ရပ်ကွက် ၃` (non-zero Myanmar digits only; normalized to `ရပ်ကွက်(၃)` on Verified export).
  - `အောင်မေတ္တာ ရပ်ကွက်` (valid) vs `အောင်မေတ္တာရပ်ကွက်` (invalid)
  - `ရပ်ကွက်(၃)` (valid) vs `ရပ်ကွက်(၀)` (invalid)
  - `ကောင်းသာ ရွာ, အေးချမ်းသာယာ အုပ်စု` (valid)

### 4.7 `Township` (`township`) & `District` (`district`)
- **`township`** (**Required**): Must end with `" မြို့နယ်"` (a single space followed by `မြို့နယ်`, e.g. `နမ္မတူ မြို့နယ်`).
- **`district`** (**Required**):
  - Must end with `" ခရိုင်"` (a single space followed by `ခရိုင်`, e.g. `မန်တုံ ခရိုင်`).
  - Non-standard district `ရူကော` is rejected with suggestion `"မန်တုံ ခရိုင်"`.

### 4.8 `Religious` (`religious`)
- **Required** on every row, Myanmar Unicode only, no abbreviations (e.g. `ခရယ` is invalid).
- **Strict Standard Values (`DICTS.religions` — 5 values ONLY)**:
  - `ဗုဒ္ဓ`, `ခရစ်ယာန်`, `အစ္စလာမ်`, `ဟိန္ဒူ`, `နတ်`
- Any value outside this list **always** triggers an error (never silently bypassed). Common full-word variants (`ဗုဒ္ဓဘာသာ` → suggests `ဗုဒ္ဓ`, `နတ်ကိုးကွယ်` → suggests `နတ်`) are rejected with `"Did you mean ...?"` suggestions so statistics columns never split into duplicates.

---

## 5. `Nationality` & `Resident Status` Dictionary Rules (196 Allowed Values)

- Applies to both **`Nationality`** (`nationality`) and **`Resident Status`** (`resident_status`).
- **Single Nationality Only (Father's Lineage Rule)**:
  - Combination symbols `/[+\-/:=]/` (such as `ဗမာ+ရှမ်း` or `တအာင်း/ရှမ်း`) are **strictly forbidden**.
  - Must enter a **single nationality following the father's nationality** (`ဖခင်၏ လူမျိုးအတိုင်း လူမျိုးတစ်ခုတည်းသာ ဖြည့်သွင်းပါ`).
- **No Abbreviations**: e.g. `တအ`, `ကရ` are rejected and suggest `တအာင်း`, `ကရင်`.
- **Closest-Match Suggestions**: Non-standard inputs (such as `နီပေါ`, `သျှမ်း`, `မြန်မာ`, `လီရှော`, or typos) are rejected with `"Did you mean ...?"` suggestions.

### Complete Allowed `DICTS.nationalities` List (196 Entries)

#### Core & Additional Nationalities
`တအာင်း`, `တရုတ်`, `ကုလား`, `ပြည်နယ်ခြားသား`, `မုန်းဝန်း`, `မုန်းဝန်း (ဗမာ)`, `မုန်းဝန်း(ဗမာ)`, `ခိုလုံလီဆူ`, `ခိုလုံလီရှော`, `ဂေါ်ရခါး`, `နီပေါလ်`, `အိန္ဒိယ`, `ဘင်္ဂါလီ`, `ပါကစ္စတန်`, `ဘင်္ဂလားဒေ့ရှ်`, `ပန်ချာပီ`

#### ၁။ ကချင်မျိုးနွယ်စု
`ကချင်`, `တရုမ်း`, `ဒလောင်`, `ဂျိန်းဖော`, `ဂေါ်ရီ`, `ခခု`, `ဒူလင်း`, `မရူ (လော်ဝေါ်)`, `မရူ`, `လော်ဝေါ်`, `ရဝမ်`, `လရှီ (လချိတ်)`, `လရှီ`, `လချိတ်`, `အဇီး (ဇိုင်ဝါး)`, `အဇီး`, `ဇိုင်ဝါး`, `လီဆူ`

#### ၂။ ကယားမျိုးနွယ်စု
`ကယား`, `ဇယိမ်း`, `ကယန်း (ပဒေါင်)`, `ကယန်း`, `ပဒေါင်`, `ဂေခို`, `ဂေဘား`, `ပရဲ (ကယော)`, `ပရဲ`, `ကယော`, `မနုမနော`, `ယင်းတလဲ`, `ယင်းဘော်`

#### ၃။ ကရင်မျိုးနွယ်စု
`ကရင်`, `ကရင်ဖြူ`, `ပလေကီး (ပလေချီး)`, `ပလေကီး`, `ပလေချီး`, `မွန်ကရင် (စာဖြူ)`, `မွန်ကရင်`, `စာဖြူ`, `စကောကရင်`, `တလှေပွား`, `ပကူး`, `ဘွဲ`, `မောနေပွား`, `မိုးပွား`, `ရှူး (ပိုးကရင်)`, `ရှူး`, `ပိုးကရင်`

#### ၄။ ချင်းမျိုးနွယ်စု
`ချင်း`, `မယ်တိုင် (ကသည်း)`, `မယ်တိုင်`, `ကသည်း`, `ဆလိုင်း`, `ကလင်တော (လူရှေ)`, `ကလင်တော`, `လူရှေ`, `ခမီ`, `အဝခမီ`, `ခေါနိုး`, `ခေါင်စို`, `ခေါင်ဆိုင်ချင်း`, `ခွာဆင်းမ်`, `ခွန်လီ (ခေါ်) ဆင်မ်`, `ခွန်လီ`, `ဆင်မ်`, `ဂန်တဲ့`, `ဂွေးတဲ`, `ငွန်း`, `ဆီစာန်`, `ဆင်တန်`, `ဆိုင်းဇန်`, `ဇာဟောင်`, `ဇိုတုံး`, `ဇိုဖေ`, `ဇို`, `ဇန်ညှပ်`, `တပေါင်`, `တီးတိန် (တဲဒင်မ်)`, `တီးတိန်`, `တဲဒင်မ်`, `တေဇန်`, `တိုင်ချွန်း`, `သဒို`, `တောရ်`, `ဒင်မ်`, `ဒိုင် (ယင်ဒူး)`, `ဒိုင်`, `ယင်ဒူး`, `နာဂ`, `တန်ဒူး`, `မာရင်`, `ပနမ်း`, `မကန်း`, `မတူ`, `မီရမ် (ခေါ်) မရာ`, `မီရမ်`, `မရာ`, `မီအဲ`, `မွင်း`, `လူရှိုင်း (လူရှေ)`, `လူရှိုင်း`, `လေးမြို့`, `လင်တဲ`, `လောက်ထူ`, `လိုင်`, `လိုင်ဇို`, `ဝါကင်းမ် (မရို)`, `ဝါကင်းမ်`, `မရို`, `ဟွာလ်ငို`, `အနူး`, `အနန်`, `အူပူ`, `လျင်းတု`, `အရှိုချင်း (မြေပြန့်)`, `အရှိုချင်း`, `ရောင်ထု`

#### ၅။ ဗမာမျိုးနွယ်စု
`ဗမာ`, `ထားဝယ်`, `မြိတ်`, `ယော`, `ရဘိန်း`, `ကဒူး`, `ကနန်း`, `ဆလုံ`, `ဖွန်း (ဖုန်း)`, `ဖွန်း`, `ဖုန်း`

#### ၆။ မွန်မျိုးနွယ်စု
`မွန်`

#### ၇။ ရခိုင်မျိုးနွယ်စု
`ရခိုင်`, `ကမန်`, `ဒိုင်းနက်`, `မရမာကြီး`, `မြို`, `သက်` *(Note: `ခမီ` is shared with Section 4 above)*

#### ၈။ ရှမ်းမျိုးနွယ်စု
`ရှမ်း`, `ယွန်း (လာအို)`, `ယွန်း`, `လာအို`, `ကွီ`, `ဖျင်`, `ယောင်`, `ဓနော`, `ပလေး`, `အင်`, `စုံ (ဆံ)`, `စုံ`, `ဆံ`, `ခမူ`, `ကော် (အခါအီကော)`, `ကော်`, `အခါအီကော`, `အခါ`, `အီကော`, `ကိုးကန့်`, `ခန္တီးရှမ်း`, `ဂုံ (ခွန်)`, `ဂုံ`, `ခွန်`, `တောင်ရိုး`, `ဓနု`, `ပလောင်`, `မြောင်ဇီး`, `ယင်းကျား`, `ယင်းနက်`, `ရှမ်းကလေး`, `ရှမ်းကြီး`, `လားဟူ`, `အင်းသား`, `အိုက်ဆွယ်`, `ပအိုဝ်း (တောင်သူ)`, `ပအိုဝ်း`, `တောင်သူ`, `တိုင်းလွယ်`, `တိုင်းလျမ်`, `တိုင်းလုံ`, `တိုင်းလေ့`, `မိုင်းသာ`, `မောရှမ်း`, `ဝ`

---

## 6. `Household Relationship` Dictionary Rules (285 Allowed Values)

- **Required** on every row (`household_relationship`).
- Must exactly match one of the **285** allowed values below.
- Colloquial variants or typos (such as `အိမ်ထောင်ဦးစီး`, `အဖေ`, `အမေ`, `အကို`, `မမ`, `ဖိုးဖိုး`, `ဖွားဖွား`, `သားကြီး`, `ဆွေမျိုး`, `ဧည့်သည်`, or missing spaces) are rejected with `"Did you mean ...?"` suggestions pointing to the nearest standard term.

### Complete Allowed `DICTS.relationships` List (285 Entries)

#### ၁။ အခြေခံ မိသားစုနှင့် မျိုးဆက် (Core Family & Descendants)
`ဦးစီး`, `ဇနီး`, `ခင်ပွန်း`, `သား`, `သမီး`, `မြေး`, `မြစ်`, `ဖခင်`, `မိခင်`, `အဘိုး`, `အဘွား`, `အစ်ကို`, `အစ်မ`, `ညီ`, `မောင်`, `ညီမ`

#### ၂။ ချွေးမ၊ သားမက်နှင့် မြေး/မြစ်/တူ အိမ်ထောင်ဖက်များ (Spouses of Descendants & Relatives)
`ချွေးမ`, `သားမက်`, `မြေးချွေးမ`, `မြေးသားမက်`, `မြစ်ချွေးမ`, `မြစ်သားမက်`, `မြေးချွေးမဝမ်းကွဲ`, `မြေးသားမက်ဝမ်းကွဲ`, `တူချွေးမ`, `တူသားမက်`, `တူချွေးမဝမ်းကွဲ`, `တူသားမက်ဝမ်းကွဲ`

#### ၃။ ယောက္ခမ၊ ယောက်ဖ၊ ခယ်မနှင့် အိမ်ထောင်ဖက်ဘက် ဆွေမျိုးများ (In-Laws)
`ယောက္ခထီး`, `ယောက္ခမ`, `ပထွေးယောက္ခထီး`, `မိထွေးယောက္ခမ`, `ယောက်ဖ`, `ခယ်မ`, `မရီး`, `ညီမရီး`, `ညီ၏ဇနီး`, `ခဲအို`, `မတ်`, `ညီမခင်ပွန်း`, `ယောင်းမ`, `မယားညီအစ်ကို`, `လင်ညီအစ်မ`, `ခမည်းခမက်`

#### ၄။ ဦးလေး၊ အဒေါ်၊ တူ၊ တူမနှင့် ဝမ်းကွဲများ (Aunts, Uncles, Nieces, Nephews & Cousins)
`ဦးလေး`, `အဒေါ်`, `တူ`, `တူမ`, `ဝမ်းကွဲ`, `အစ်ကိုဝမ်းကွဲ`, `အစ်မဝမ်းကွဲ`, `ညီဝမ်းကွဲ`, `မောင်ဝမ်းကွဲ`, `ညီမဝမ်းကွဲ`, `အစ်ကို နှစ်ဝမ်းကွဲ`, `အစ်ကို သုံးဝမ်းကွဲ`, `အစ်မ နှစ်ဝမ်းကွဲ`, `အစ်မ သုံးဝမ်းကွဲ`, `ညီ နှစ်ဝမ်းကွဲ`, `ညီ သုံးဝမ်းကွဲ`, `မောင် နှစ်ဝမ်းကွဲ`, `မောင် သုံးဝမ်းကွဲ`, `ညီမ နှစ်ဝမ်းကွဲ`, `ညီမ သုံးဝမ်းကွဲ`

#### ၅။ မွေးစား မိသားစု (Adoptive Family)
`မွေးစားဖခင်`, `မွေးစားမိခင်`, `မွေးစားသား`, `မွေးစားသမီး`, `မွေးစားအစ်ကို`, `မွေးစားအစ်မ`, `မွေးစားညီ`, `မွေးစားမောင်`, `မွေးစားညီမ`, `မွေးစားမြေး`, `မွေးစားချွေးမ`, `မွေးစားသားမက်`, `မွေးစားတူ`, `မွေးစားတူမ`, `မွေးစားအဘိုး`, `မွေးစားအဘွား`

#### ၆။ ပထွေး၊ မိထွေး၊ မယားပါနှင့် လင်ပါ (Step-Family)
`ပထွေး`, `မိထွေး`, `မယားပါသား`, `မယားပါသမီး`, `မယားပါမြေး`, `မယားပါချွေးမ`, `မယားပါသားမက်`, `လင်ပါသား`, `လင်ပါသမီး`, `လင်ပါမြေး`, `လင်ပါချွေးမ`, `လင်ပါသားမက်`, `ပထွေးပါအစ်ကို`, `ပထွေးပါအစ်မ`, `ပထွေးပါညီ`, `ပထွေးပါမောင်`, `ပထွေးပါညီမ`, `မိထွေးပါအစ်ကို`, `မိထွေးပါအစ်မ`, `မိထွေးပါညီ`, `မိထွေးပါမောင်`, `မိထွေးပါညီမ`

#### ၇။ ပထမ / ဒုတိယ / တတိယ အိမ်ထောင် (Marriage Order)
- **ပ-အိမ်ထောင်**: `ပ-အိမ်ထောင် ဇနီး`, `ပ-အိမ်ထောင် ခင်ပွန်း`, `ပ-အိမ်ထောင် သား`, `ပ-အိမ်ထောင် သမီး`, `ပ-အိမ်ထောင် ချွေးမ`, `ပ-အိမ်ထောင် သားမက်`, `ပ-အိမ်ထောင် မြေး`, `ပ-အိမ်ထောင် မယားပါသား`, `ပ-အိမ်ထောင် မယားပါသမီး`, `ပ-အိမ်ထောင် လင်ပါသား`, `ပ-အိမ်ထောင် လင်ပါသမီး`
- **ဒု-အိမ်ထောင်**: `ဒု-အိမ်ထောင် ဇနီး`, `ဒု-အိမ်ထောင် ခင်ပွန်း`, `ဒု-အိမ်ထောင် သား`, `ဒု-အိမ်ထောင် သမီး`, `ဒု-အိမ်ထောင် ချွေးမ`, `ဒု-အိမ်ထောင် သားမက်`, `ဒု-အိမ်ထောင် မြေး`, `ဒု-အိမ်ထောင် မယားပါသား`, `ဒု-အိမ်ထောင် မယားပါသမီး`, `ဒု-အိမ်ထောင် လင်ပါသား`, `ဒု-အိမ်ထောင် လင်ပါသမီး`
- **တ-အိမ်ထောင်**: `တ-အိမ်ထောင် ဇနီး`, `တ-အိမ်ထောင် ခင်ပွန်း`, `တ-အိမ်ထောင် သား`, `တ-အိမ်ထောင် သမီး`, `တ-အိမ်ထောင် ချွေးမ`, `တ-အိမ်ထောင် သားမက်`, `တ-အိမ်ထောင် မြေး`

#### ၈။ ချွေးမ၊ သားမက်၊ ဇနီး/ခင်ပွန်း နှင့် မြေးချွေးမ/မြေးသားမက်ဘက်မှ တစ်ဆင့်ခံ ဆွေမျိုးများ (Extended In-Law Relatives)
- **ချွေးမဘက်မှ**: `ချွေးမ၏ အစ်ကို`, `ချွေးမ၏ မောင်`, `ချွေးမ၏ အစ်မ`, `ချွေးမ၏ ညီမ`, `ချွေးမ၏ ဖခင်`, `ချွေးမ၏ မိခင်`, `ချွေးမ၏ တူ`, `ချွေးမ၏ တူမ`, `ချွေးမ၏ ဦးလေး`, `ချွေးမ၏ အဒေါ်`
- **သားမက်ဘက်မှ**: `သားမက်၏ အစ်ကို`, `သားမက်၏ ညီ`, `သားမက်၏ အစ်မ`, `သားမက်၏ ညီမ`, `သားမက်၏ ဖခင်`, `သားမက်၏ မိခင်`, `သားမက်၏ တူ`, `သားမက်၏ တူမ`, `သားမက်၏ ဦးလေး`, `သားမက်၏ အဒေါ်`
- **ဇနီး / ခင်ပွန်းဘက်မှ**: `ယောက်ဖ၏ ဇနီး`, `မရီး၏ ခင်ပွန်း`, `ခယ်မ၏ ခင်ပွန်း`, `မတ်၏ ဇနီး`, `ယောင်းမ၏ ခင်ပွန်း`, `ဇနီး၏ တူ`, `ဇနီး၏ တူမ`, `ခင်ပွန်း၏ တူ`, `ခင်ပွန်း၏ တူမ`, `ဇနီး၏ ဦးလေး`, `ဇနီး၏ အဒေါ်`, `ခင်ပွန်း၏ ဦးလေး`, `ခင်ပွန်း၏ အဒေါ်`, `ဇနီး၏ အဘိုး`, `ဇနီး၏ အဘွား`, `ခင်ပွန်း၏ အဘိုး`, `ခင်ပွန်း၏ အဘွား`
- **ယောင်းမဘက်မှ**: `ယောင်းမမောင်`, `ယောင်းမအစ်ကို`, `ယောင်းမအစ်မ`, `ယောင်းမညီမ`, `ယောင်းမဖခင်`, `ယောင်းမမိခင်`, `ယောင်းမတူ`, `ယောင်းမတူမ`, `ယောင်းမ၏ အစ်ကို`, `ယောင်းမ၏ မောင်`, `ယောင်းမ၏ ညီမ`, `ယောင်းမ၏ အစ်မ`, `ယောင်းမ၏ ဖခင်`, `ယောင်းမ၏ မိခင်`, `ယောင်းမ၏ တူ`, `ယောင်းမ၏ တူမ`
- **မရီးဘက်မှ**: `မရီးမောင်`, `မရီးအစ်ကို`, `မရီးအစ်မ`, `မရီးညီမ`, `မရီးဖခင်`, `မရီးမိခင်`, `မရီးတူ`, `မရီးတူမ`, `မရီး၏ မောင်`, `မရီး၏ အစ်ကို`, `မရီး၏ ညီမ`, `မရီး၏ အစ်မ`, `မရီး၏ ဖခင်`, `မရီး၏ မိခင်`, `မရီး၏ တူ`, `မရီး၏ တူမ`
- **ခယ်မဘက်မှ**: `ခယ်မခင်ပွန်း`, `ခယ်မသား`, `ခယ်မသမီး`, `ခယ်မ၏ သား`, `ခယ်မ၏ သမီး`
- **ခဲအိုဘက်မှ**: `ခဲအိုညီ`, `ခဲအိုအစ်ကို`, `ခဲအိုအစ်မ`, `ခဲအိုညီမ`, `ခဲအိုဖခင်`, `ခဲအိုမိခင်`, `ခဲအို၏ ညီ`, `ခဲအို၏ အစ်ကို`, `ခဲအို၏ ညီမ`, `ခဲအို၏ အစ်မ`, `ခဲအို၏ ဖခင်`, `ခဲအို၏ မိခင်`
- **ယောက်ဖဘက်မှ**: `ယောက်ဖဇနီး`, `ယောက်ဖညီ`, `ယောက်ဖအစ်ကို`, `ယောက်ဖအစ်မ`, `ယောက်ဖညီမ`, `ယောက်ဖဖခင်`, `ယောက်ဖမိခင်`, `ယောက်ဖ၏ ညီ`, `ယောက်ဖ၏ အစ်ကို`, `ယောက်ဖ၏ အစ်မ`, `ယောက်ဖ၏ ညီမ`, `ယောက်ဖ၏ ဖခင်`, `ယောက်ဖ၏ မိခင်`
- **မတ်ဘက်မှ**: `မတ်ဇနီး`, `မတ်သား`, `မတ်သမီး`, `မတ်၏ သား`, `မတ်၏ သမီး`
- **မြေးချွေးမ / မြေးသားမက်ဘက်မှ**: `မြေးချွေးမ၏ အစ်ကို`, `မြေးချွေးမ၏ မောင်`, `မြေးချွေးမ၏ အစ်မ`, `မြေးချွေးမ၏ ညီမ`, `မြေးချွေးမ၏ ဖခင်`, `မြေးချွေးမ၏ မိခင်`, `မြေးသားမက်၏ အစ်ကို`, `မြေးသားမက်၏ ညီ`, `မြေးသားမက်၏ အစ်မ`, `မြေးသားမက်၏ ညီမ`, `မြေးသားမက်၏ ဖခင်`, `မြေးသားမက်၏ မိခင်`

#### ၉။ မအေတူဖအေကွဲ / ဖအေတူမအေကွဲ ဆွေမျိုးများ (Half-Sibling Relatives)
- **ညီအစ်ကိုမောင်နှမများ**: `မအေတူဖအေကွဲ အစ်ကို`, `မအေတူဖအေကွဲ အစ်မ`, `မအေတူဖအေကွဲ ညီ`, `မအေတူဖအေကွဲ မောင်`, `မအေတူဖအေကွဲ ညီမ`, `ဖအေတူမအေကွဲ အစ်ကို`, `ဖအေတူမအေကွဲ အစ်မ`, `ဖအေတူမအေကွဲ ညီ`, `ဖအေတူမအေကွဲ မောင်`, `ဖအေတူမအေကွဲ ညီမ`
- **တူ / တူမများ**: `မအေတူဖအေကွဲ တူ`, `မအေတူဖအေကွဲ တူမ`, `ဖအေတူမအေကွဲ တူ`, `ဖအေတူမအေကွဲ တူမ`
- **အိမ်ထောင်ဖက်များ**: `မအေတူဖအေကွဲ မရီး`, `မအေတူဖအေကွဲ ယောင်းမ`, `မအေတူဖအေကွဲ ခဲအို`, `မအေတူဖအေကွဲ ယောက်ဖ`, `ဖအေတူမအေကွဲ မရီး`, `ဖအေတူမအေကွဲ ယောင်းမ`, `ဖအေတူမအေကွဲ ခဲအို`, `ဖအေတူမအေကွဲ ယောက်ဖ`
- **ဦးလေး / အဒေါ်များ**: `မအေတူဖအေကွဲ ဦးလေး`, `မအေတူဖအေကွဲ ဘကြီး`, `မအေတူဖအေကွဲ ဘထွေး`, `မအေတူဖအေကွဲ ဦးရီး`, `မအေတူဖအေကွဲ အဒေါ်`, `မအေတူဖအေကွဲ ကြီးတော်`, `မအေတူဖအေကွဲ ဒေါ်လေး`, `ဖအေတူမအေကွဲ ဦးလေး`, `ဖအေတူမအေကွဲ ဘကြီး`, `ဖအေတူမအေကွဲ ဘထွေး`, `ဖအေတူမအေကွဲ ဦးရီး`, `ဖအေတူမအေကွဲ အဒေါ်`, `ဖအေတူမအေကွဲ ကြီးတော်`, `ဖအေတူမအေကွဲ ဒေါ်လေး`

#### ၁၀။ အခြား (Other)
`အခြားဆွေမျိုး`, `မှီခို`

---

## 6b. Cross-Row & File-Level Integrity Checks

1. **Household Head (`ဦးစီး`) & Carry-Forward Strictness (Hard Errors)**
   - **Missing `Household No.` on `ဦးစီး`**: A row with `household_relationship === 'ဦးစီး'` and blank `Household No.` does **not** carry forward the previous household number and fails as a critical hard error.
   - **Exactly One `ဦးစီး` per Household**: Grouping by `household_no`, any household with `0` or `>1` `ဦးစီး` fails as a hard error.
   - **Non-Contiguous Duplicate `Household No.`**: If a `household_no` reappears after a different `household_no` block, it fails as a hard error referencing the first row where it appeared.
   - **Sequence Gap Check (Hard Error)**: Missing numbers inside a `prefix-number` sequence (e.g., `၁၀၆` → `၁၀၈`, missing `၁၀၇`) fail as a file-level Hard Error (`အိမ်ထောင်စုနံပါတ် အစဉ်`) listing the skipped household number(s).
2. **Duplicate Detection Within the File (Hard Errors)**
   - **Dedicated Duplicate `Ta'ang Land ID No.` Finder**: Ignores blanks and placeholders (`-`, `—`, `N/A`, `NA`, `မရှိ`), normalizes formatting/spaces/hyphens/Myanmar digits via `getCanonicalTaangLandIdKey()`, flags all conflicting rows with member names and household numbers, groups them in `duplicateTaangLandIds` (UI Finder panel), and exports a dedicated `Duplicate Taang Land ID` sheet in the Error Report.
   - **Dedicated Duplicate `Previous ID No.` Finder**: Ignores blank / `-` / `N/A` / `NA` / `မရှိ`, flags all conflicting rows, groups them in `duplicatePreviousIds` (UI Finder panel), and exports a dedicated `Duplicate Previous ID` sheet in the Error Report.
   - **Dedicated Duplicate Person Finder (`Name` + `Date of birth` + `Father's Name`, with `Mother's Name` Fallback)**:
     - Primary key: `Name + normalized DOB + Father's Name` when all 3 are non-empty — flags all conflicting rows.
     - Fallback key: `Name + normalized DOB + Mother's Name` when 2+ rows match AND at least one row has a blank `Father's Name` — flags conflicting pairs not already caught by the primary check without duplicate messages.
     - Groups all duplicates in `duplicatePersons` (UI Finder panel) and exports a dedicated `Duplicate Person` sheet in the Error Report.
3. **Intra-Household Parent Name & Age / Family Logic Checks (Hard Errors)**
   - **Age Reference Date**: Uses exact calendar age relative to the row's valid `submission_date` when available (falling back to today's date) so older files remain stable when re-checked in a later year.
   - **Extreme Age Check (`အသက် နှင့် မွေးသက္ကရာဇ်`)**: Flags any row with calculated age **`> 120` years** as a Hard Error to catch mistyped birth years (e.g. `၁၉၀၂` vs `၂၀၀၂`); ages `111–120` pass cleanly and populate `fileSummary.elderlyReviewList` (Non-Blocking Review Notice).
   - **Intra-Household Parent Name Spelling Consistency (`မိဘအမည် ကိုက်ညီမှု`)**: Compares each `သား`/`သမီး` row's `fathers_name` / `mothers_name` against the household's male/female `ဦးစီး`/`ဇနီး`/`ခင်ပွန်း` name; flags close spelling typos (matching Myanmar skeleton or Levenshtein `<= 2`, min length `>= 3`) while ignoring completely distinct step-parent names.
   - **Child & Grandchild Age Inversion Logic (`အသက် နှင့် တော်စပ်ပုံ`)**: Never compares `သား`/`သမီး` against `ဇနီး`/`ခင်ပွန်း` (supports remarried households with younger stepmothers/stepfathers). Flags `သား`/`သမီး` **only** when their parent name matches `ဦးစီး` AND `childAge >= headAge` (impossible biological inversion). Flags `မြေး` **only** when `grandchildAge >= headAge` (no 24-year gap restriction).
   - **Parent / Grandparent vs. Head Age Inversion Logic (`အသက် နှင့် တော်စပ်ပုံ`)**: Flags `ဖခင်`/`မိခင်` or `အဘိုး`/`အဘွား` **only** when `<= headAge` (a biological son serving as `ဦးစီး` with older elderly `ဖခင်`/`မိခင်` passes cleanly).
   - **Underage Head or Spouse (`အသက် နှင့် တော်စပ်ပုံ`)**: Flags `ဦးစီး`, `ဇနီး`, or `ခင်ပွန်း` aged `< 15`.
   - **Student Occupation vs. Age (`အသက် နှင့် အလုပ်အကိုင်`)**: Flags `ကျောင်းသား`/`ကျောင်းသူ` aged `< 4` or `> 80` (adult university/religious/vocational students pass cleanly while catching `၁၉၁၂` vs `၂၀၁၂` student birth-year typos).
   - **Young Child with Impossible Occupation (`အသက် နှင့် အလုပ်အကိုင်`)**: Flags age `< 6` (infants/toddlers 0–5) with any non-dependent occupation (outside `မှီခို`, `မရှိ`, `ကလေး`, `မူကြို`, `ကျောင်းသား`, `ကျောင်းသူ`), and age `< 12` **only** with strictly impossible adult-credential/retiree roles (`ပင်စင်စား`, `အငြိမ်းစား`, `ယာဉ်မောင်း`, `ဆရာဝန်`, `သူနာပြု`, `အုပ်ချုပ်ရေးမှူး`, `ဝန်ထမ်း`). Family farming/trade occupations (`တောင်သူ`, `တောင်ယာ`, `လယ်ယာ`, `လက်ဖက်`, `ရောင်းဝယ်`, `ကုန်သည်`) are allowed from age `6+`.
4. **Parent Name Requirement & Non-Blank Occupation (Hard Errors)**
   - **At Least One Parent Name Required (Hard Error)**: Every row must contain at least `Father's Name` **or** `Mother's Name`. Having only one of the two passes cleanly; leaving **both** blank (or `'-'`) triggers a **Hard Error** (`အဖေ / အမေအမည်`) and increments `fileSummary.missingBothParentsCount`.
   - **Non-Blank `Occupation` (Hard Error)**: Leaving `Occupation` blank or `'-'` triggers a **Hard Error** (`အလုပ်အကိုင် (ဗလာ)`) and is counted in `fileSummary.blankOccupationCount` and `exportErrorReport()`.
5. **File-Level Location & Prefix Consistency (Hard Errors)**
   - **Single District & Single Township per File (Hard Error)**: More than 1 unique `district` or `township` triggers a hard error listing conflicting values, counts, and row numbers.
   - **Segment-Level Myanmar Fuzzy Typo Detector**:
     - Splits `ward_village_group` by `,` into `wardSegments`, `groupSegments`, and `villageSegments` (plus `hnPrefixes`), tracking row lists and unique household sets.
     - Normalizes text via `stripLocationSuffix` and `toMyanmarSkeleton` (strips tone marks `း`, `့`, `ံ`, normalizes `ါ→ာ`, `ီ→ိ`, `ူ→ု`, removes spaces/parentheses/hyphens).
     - False-positive guard (`isDistinctLegitimatePair`): skips pairs differing by numbers (e.g. `မိုင်းဘော်(၁)` vs `မိုင်းဘော်(၂)`) or standard locality modifiers (`အထက်`/`အောက်`, `အရှေ့`/`အနောက်`, `တောင်`/`မြောက်`, `ဟောင်း`/`သစ်`, `ကြီး`/`လေး`, `မ`/`ခွဲ`).
     - Close typos on wards/groups, villages, or `Household No.` prefixes flag a **Hard Error** on **every affected row** showing household and row counts for both the typo and dominant spelling. Completely distinct second wards/groups also flag a **Hard Error**; distinct multi-village group files produce no false-positive errors.
   - **Official Ta'ang Land Gazetteer Check (`src/data/taangGazetteer.js`, Hard Error)**:
     - Catches **whole-file consistent spelling typos** (even when 100% of rows contain the same typo, e.g. `ဟိုမန် အုပ်စု` → `ဟိုမန်း အုပ်စု`, `ကောင်းခါ ရွာ` → `ကောင်းခါး ရွာ`, `နမ္မတု မြို့နယ်` → `နမ္မတူ မြို့နယ်`, `မန်တုန် ခရိုင်` → `မန်တုံ ခရိုင်`) via explicit typo aliases and tone-insensitive Myanmar skeleton matching against canonical Districts, Townships, Wards, Groups, and Villages.
     - Zero false positives: legitimate unlisted remote village names that do not collide with any official gazetteer entry pass cleanly.
6. **File Integrity Summary (`fileSummary`)**
   - Returns `uniqueHouseholds`, `headCount`, `smartCardPeopleCount`, `duplicateTaangLandIds`, `duplicateTaangLandIdCount`, `duplicateTaangLandIdRowsCount`, `duplicatePreviousIds`, `duplicatePreviousIdCount`, `duplicatePreviousIdRowsCount`, `duplicatePersons`, `duplicatePersonCount`, `duplicatePersonRowsCount`, `totalPeople`, `maleCount`, `femaleCount`, `blankFathersNameCount`, `blankMothersNameCount`, `missingBothParentsCount`, `blankOccupationCount`, `occupationWarningCount`, `formulaErrorCount`, `uniqueDistricts`, `uniqueTownships`, `uniqueLocations`, `uniqueGroups`, `uniqueWards`, `uniqueVillages`, `uniqueReligions`, `uniqueNationalities`, `uniqueOccupations`, `missingSequenceNumbers`, `mergedCellRanges`, and `hiddenSheets`.

---

## 7. Verified Output & File Naming Standard

**Strict Zero-Warning Policy**: All validation checks (including age/family logic, sequence gaps, gender-name prefix checks, blank occupations, Excel formula errors, hidden sheets, and all 3 layers of occupation spell-checking) are enforced as **Hard Errors (Red)** — `warnings` is always `[]`. A file is eligible for **Verified Export** only when all checks pass with **0 errors**:
1. `errors.length === 0`
2. `sheetNames.length <= 1` (`!hasMultipleSheets`)
3. `!hasHiddenSheets` (`hiddenSheets.length === 0`)
4. `!hasMergedCells` (`mergedCellRanges.length === 0`)
5. `headerAnalysis.missingStandardHeaders.length === 0`
6. `headerAnalysis.duplicateHeaders.length === 0`

### Verified File Naming Convention
```text
<Ward / Village / Group> - <Township> - <District> - <YYYY-MM-DD> - Verified.xlsx
```
- Example: `ကောင်းသာ ရွာ, အေးချမ်းသာယာ အုပ်စု - နမ္မတူ မြို့နယ် - မန်တုံ ခရိုင် - 2026-12-14 - Verified.xlsx`
- **Canonical TPS Headers**: Every recognized header is mapped back to its exact canonical header in `STANDARD_CSV_HEADERS` (e.g., `"House No."` → `"House NO."`, `"Previous Id"` → `"Previous ID No."`) so TPS `CsvUploader.jsx` never drops columns.
- **Complete Export Normalization & Carry-Forward Fill (`createVerifiedWorkbook` via `exceljs`)**:
  - `household_no`: canonicalizes dash/spaces (`ကောင်းခါး - ၁` → `ကောင်းခါး-၁`) and explicitly fills carried-forward values on non-head rows.
  - `date_of_birth` & `submission_date`: zero-pads single-digit day/month (`၁၅.၆.၁၉၇၇` → `၁၅.၀၆.၁၉၇၇`).
  - `previous_id_no`: cleans whitespace/dashes/parens safely via `normalizePreviousIdForExport` (preserving valid English-digit codes like `NTU-127191` / `E/KME-292998`).
  - `taang_land_id_no`: canonicalizes via `normalizeTaangLandId` when populated.
  - `occupation`: applies `normalizeOccupation` auto-fixes.
  - `ward_village_group`, `township`, `district`: applies `normalizeCommaList` to `ward_village_group` and explicitly fills carried-forward values into blank rows.
- **Excel Date Handling**: `excelToJson` converts any `Date` instance using UTC components with a `+12h` rounding buffer when `getUTCHours() >= 12` to prevent off-by-one timezone shifts, outputting Myanmar `dd.mm.yyyy`.
- **Sanitization & Security**: Every exported header and cell across Verified `.xlsx`, Error Report `.xlsx`, and UTF-8 BOM `.csv` strips invisible zero-width and NBSP characters (`[\u200B-\u200D\uFEFF\u00A0]`), collapses repeated spaces, and neutralizes spreadsheet formula injection by prefixing values starting with `=`, `+`, `@`, `\t`, `\r`, or `-` (excluding a lone `'-'`) with `'`.
- Styled `.xlsx` output powered by **`exceljs`** uses `Pyidaungsu` font, systematic column widths, alternating household group shading, true frozen header row (`views: [{ state: 'frozen', ySplit: 1 }]`), center-aligned date/gender/ID/house-no columns, and left-aligned text columns.
