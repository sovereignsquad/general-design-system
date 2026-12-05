# Machine-translation notice: first wording mistranslated (#1057)

Checked on the live reference site, 2026-12-05.

The first source sentence was "This page was translated from English by machine, and no fluent speaker has reviewed it yet. Some wording may be wrong." "Fluent speaker" does not say of which language, and three locales resolved it wrongly:

| Locale | Machine translation of the first wording | Meaning |
| --- | --- | --- |
| de | "…noch kein Sprecher, der fließend Englisch spricht, hat sie überprüft." | no one fluent in English has checked it |
| ar | "…ولم يقم بمراجعتها أي متحدث يجيدها حتى الآن." | no one fluent in it (English) has checked it |
| zh | "此页面是由机器翻译成英文的…" | the page was machine-translated into English |

`before-install-phone-de.png` is the German page with the first wording. It was live on the reference site from `4dc7a66` until `dc40c0b` and is in no npm release.

Commit `dc40c0b` changed the source to "This page was machine-translated from English and has not yet been checked by a fluent speaker of this language. Some wording may be wrong." An intermediate active-voice wording ("Nobody who speaks this language fluently has checked it yet…") still came out wrong in Chinese ("nobody can speak this language fluently"); the passive wording reads correctly in all 11 locales and shipped in 6.15.0. [`../2026-12-05-6.15.0-live-check/result.json`](../2026-12-05-6.15.0-live-check/result.json) confirms the shipped sentence on the live page in every locale.

Site copy should name its referent: machine translation resolves an ambiguous one to the nearest noun.
