# Ghars Al Dhafra · غرس الظفرة

**Plant a tree in Al Dhafra. Grow your coins. Come back.**

Entry for the **Tatweer Hackathon, Edition 2 — Track 2: Community ("From visitors to opportunity")**.

## The problem

- **Place:** Liwa, Al Dhafra. The local stalls at Liwa International Festival (11 Dec 2026 to 2 Jan 2027), and the family farms and home businesses behind them.
- **People:** family farms and home producers in Liwa who sell dates, honey, crafts and food to festival visitors.
- **Problem:** more than 700,000 people visited Liwa International Festival 2026, but a stall sale is a one-time event. Once visitors leave, local sellers can't reach them again, visitors have no reason to return in the quiet months, and little value stays in the region.

## The smallest thing that helps

Ghars links each visitor to a **real tree in Al Dhafra** and turns their festival spending into **coins that can only be spent at local stalls, and only later**.

1. **Plant:** buy an AED 10 token and choose a species (date palm, sidr, samr, ghaf, arak). Each tree has an ID, a grove and a QR code.
2. **Shop:** pay at a registered Al Dhafra stall, using the app or an Emirates ID scan.
3. **Earn:** 10% of the purchase comes back as coins tied to your tree.
4. **Root:** coins are locked for 3 months while the tree establishes.
5. **Unlock at 1x to 3x:** +0.5x tree healthy, +0.5x you came back and scanned it, +0.5x you visited a town outside the Liwa crescent, +0.5x you own two species.
6. **Spend or replant:** coins pay up to 50% of a bill at Al Dhafra stalls only, or buy more tokens.

Plus a **grove passport** (visit every place and get 5 free trees), **awards** for top holders, and a public **impact counter**.

## What this prototype does

| Screen | What you can do |
| --- | --- |
| Home | Join (app, Emirates ID or phone), see your trees and coins |
| Plant | Buy tokens per species; trees fill up and are marked planted when fully funded |
| Tree page | Tree ID, grove, status, holders, QR code; record a return visit; steward status update |
| My coins | Locked and available coins, the multiplier rules, coin history |
| Stall | Record a sale (earn coins); pay with coins (up to 50% of the bill) |
| Passport | Check in at 8 places across Al Dhafra; complete all to get 5 free trees |
| Awards | Ghars Champion, Greenest grove, Most loyal visitor |
| Impact | Trees planted, token sales, local spending, coins issued and spent, return rate |

A **demo bar** moves the date forward by 30 or 90 days, so judges can watch coins unlock.

**Prototype limits:** coins are test coins only, and no real money moves. Data is stored in the browser (localStorage), and payments are simulated. Do not enter real Emirates ID numbers.

## Run it

No install needed. Open `index.html` in any browser, or publish it with GitHub Pages:

1. Push this folder to a public GitHub repository.
2. Open **Settings → Pages**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`.
3. The app goes live at `https://<your-username>.github.io/<repo-name>/`.

## Next steps (build phase)

- **Milestone 3 (15 Dec):** test with 2 or 3 real stalls at Liwa Festival and collect feedback from at least 2 users.
- Move data to a shared backend so stalls and visitors use one ledger.
- Upload steward photos, and add Arabic, Hindi and Urdu.

## Key numbers and sources

- Liwa International Festival 2026: 700,000+ visitors, 274,440 visits to Liwa Village (WAM, Aletihad).
- Al Dhafra: 2,353,855 palms on 7,513 farms (ADAFSA survey).
- Tissue-culture date palm: AED 250, fruits after about 4 years, close to 100% field survival (UAE University DPDRU).
- Municipal nursery tree: about AED 8 (Dubai Municipality Warsan Nursery).
- Emirati sidr honey: AED 449/kg retail (Carrefour UAE).
- Retail loyalty programmes: 20 to 30% of points go unused (industry benchmarks).

The 10% coin rate, the multiplier steps and the token targets are pilot assumptions.

## Licence

MIT. Includes [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase (MIT).
