# Taxes

How WealthLab estimates taxes, which rules it uses and how to add a country. The numbers are an
estimate for planning, not a tax return and not advice; the Taxes page says so next to every result.

## Profiles

The plan picks one profile on the Taxes page (`household.taxProfile`):

| Profile   | What happens                                                                                  |
| --------- | --------------------------------------------------------------------------------------------- |
| `none`    | incomes are entered net; no tax is taken (the default for plans made before M3)               |
| `pl`      | Polish rules for the year (`engine/tax/pl/`), per person, with PPK, IKZE and Belka            |
| `generic` | one flat rate (`assumptions.taxRate`) on gross incomes and on interest; for any other country |

## Polish rules (`engine/tax/pl/`)

`rules.ts` holds one `PlRules` object per year with its sources; `plRulesFor(year)` returns the year's
rules or, when they are missing, the nearest earlier year with `exact: false`, and the page shows a
banner. `calculate.ts` settles one person's year (`plPersonTax`):

- **employment**: social contributions 9.76 + 1.5 + 2.45 % up to the yearly cap of 30 average wages
  (pension and disability only), employee costs 3 000 zł per employer (4 500 zł in total), health 9 %
  of income after social contributions, PPK 2 % from the employee and 1.5 % from the employer (the
  employer's part is taxable income);
- **business (JDG)**: social contributions on the declared base (full or preferential, with or without
  the Labour Fund), then the chosen form — tax scale, linear 19 % (health 4.9 %, deductible up to the
  yearly cap) or lump sum on revenue (health by revenue band, half of it deducted from revenue);
- **rental**: lump sum 8.5 % up to 100 000 zł and 12.5 % above;
- **pension**: health 9 % and the scale;
- **scale** 12 % / 32 % above 120 000 zł, reducing amount 3 600 zł, solidarity levy 4 % above
  1 000 000 zł; IKZE contributions are deducted from income on the scale first, then from linear income,
  up to the yearly limit;
- **rounding** as the law says: contributions to the grosz, tax bases and taxes to the full złoty
  (Ordynacja podatkowa art. 63).

Interest on taxable cash, savings and bond accounts pays the Belka tax (19 %) in the projection;
IKE, IKZE and PPK wrappers are exempt while the money stays inside.

### 2026 numbers and sources

Checked on 2026-12-15 against the acts in ISAP, ZUS and podatki.gov.pl; the links live in
`PL_2026.sources` and on the Taxes page.

| Item                                    | 2026                                                  |
| --------------------------------------- | ----------------------------------------------------- |
| social contribution cap (30 × forecast) | 282 600 zł                                            |
| JDG base, full / preferential           | 5 652.00 zł → 1 926.76 zł a month / 1 441.80 → 456.18 |
| minimum health contribution             | 432.54 zł a month                                     |
| linear health deduction cap             | 14 100 zł                                             |
| lump-sum health                         | 498.35 / 830.58 / 1 495.04 zł a month by revenue band |
| IKE / IKZE limits                       | 28 260 zł / 11 304 zł (16 956 zł self-employed)       |

Every number has a worked example in `engine/tax/pl/calculate.test.ts`.

## What it does not do

Joint filing, child relief, other reliefs and deductions, foreign income, capital gains on sales,
inheritance and gift tax, VAT. They can arrive as new inputs to `plPersonTax` with their own tests.

## Adding a country

1. Add the profile id to `TAX_PROFILES` in `engine/model/household.ts`.
2. Create `engine/tax/<country>/rules.ts` (numbers per year, each with a source) and `calculate.ts`
   (one person's year, decimals, the country's rounding).
3. Implement `TaxPlugin` in `engine/tax/plugin.ts`: `incomeTax(income, household)` gets the year's gross
   incomes by flow and returns the total, what is withheld and any deposits into accounts;
   `capitalGainsRate` is the rate on interest. Return it from `taxPluginFor`.
4. Write tests from the tax authority's own examples, then add the labels in both message files and a
   card on the Taxes page.
