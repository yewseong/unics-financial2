# UNICSMED profit simulator

Shows the directors of UNICSMED which revenue and cost drivers decide whether the home wound care platform makes a lasting profit before its money runs out. All money is in Malaysian ringgit, at today's prices, before company tax.

## How UNICSMED earns

- **Admin charge:** a share of the booking fee on every visit, for nurses and doctors. It can never be more than the booking fee. On a RM20 booking fee, 50% means RM10 for UNICSMED and RM10 for the nurse, who also keeps the rest of the visit fee.
- **Subscription:** a fixed amount a month from every active nurse and doctor. All of them are freelance; UNICSMED employs none.
- Patients pay only the booking fee online. They pay the rest directly to the nurse or doctor, so card fees and refunds apply only to the booking fee.
- **Dressings:** a margin on dressings bought through UNICSMED.
- **Late cancellations:** half of each forfeited booking fee.

## How growth works

- New patients a month = marketing budget divided by cost per new patient, rounded up. There is no upper limit. Patients beyond what nurses can cover show as visits lost.
- New nurses a month = recruitment budget divided by cost per new nurse, rounded up, plus those brought by partners.
- Each provider's capacity = patients a day x days worked a month.
- Partners earn a fixed amount a month from the subscriptions of the people they referred: for each active subscriber, or one sum for the tier. The amount depends on how many they have: Tier 1 from 5, Tier 2 from 21, Tier 3 from 51. Below 5 they earn nothing. It can never be more than the subscription.

## Accounts and saved scenarios

- Anyone with the link can use the simulator. Signing in is needed only to save scenarios for the team.
- The first person to start the team becomes its owner. Only people whose email the owner adds can see or save shared scenarios. `firestore.rules` enforces this.

## Files

- `src/engine.ts`: the whole calculation
- `src/constants/presets.ts`: the inputs, their limits and the three scenarios
- `src/pages`: the nine pages
- `tests`: run with `npm test`
- `src/team.ts`: sign-in and shared scenarios, using Firebase
