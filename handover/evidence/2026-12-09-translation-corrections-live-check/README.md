# Corrected Foundations and Governance labels, live (#1066, #1033)

Checked on the live reference site, 2026-12-09, after commit `749d02b` deployed. GDS Quality run [48349661517](https://github.com/sovereignsquad/general-design-system/actions/runs/48349661517) and Pages deploy run [48349661604](https://github.com/sovereignsquad/general-design-system/actions/runs/48349661604) passed.

`live-check.cjs` sets the site locale in local storage, loads each page and checks the rendered text:

- the home page navigation in ar, de, es, fr, hu, it and ru shows each corrected label, and the "Report a translation error" link is present;
- `/patterns/public` in hu shows "Irányítási szabályok" (Governance rules);
- `/governance` in de and hu shows the reworded machine-translation notice.

`result.json` is its output. Rerun with `node live-check.cjs [baseUrl] > result.json`; it exits 1 when any check fails.

The hu `/patterns/public` page also contains the English "Governance rules" once, inside the release-notes entry that quotes the English source labels.
